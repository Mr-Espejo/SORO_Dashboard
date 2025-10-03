
const { db } = require('../config/firebase');
const geminiService = require('../services/geminiService');
const { getServicesByClinic } = require('../services/firestoreService');
const { getUpcomingAppointmentsByPatientId } = require('../services/appointmentService');
const { handlePatientRegistration } = require('../services/registrationService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const { updateConversationState } = require('../services/conversationService');
const responses = require('../utils/responses');

// --- Intent Router ---

async function handleIntent(clinicId, msg, intent, templates, clinicProfile, conversation) {
    const userPhone = msg.from.split('@')[0];
    const userMessage = msg.body;
    const whatsAppName = msg._data.notifyName || '';

    // Mapeo de respuestas numéricas a intenciones
    const numericIntentMap = {
        '1': 'agendar cita',
        '2': 'ask_treatment',
        '3': 'manage_appointment',
        '4': 'preguntar otra cosa',
    };

    let resolvedIntent = intent;
    if (numericIntentMap[intent]) {
        resolvedIntent = numericIntentMap[intent];
    }

    const registrationResult = await handlePatientRegistration(clinicId, userPhone, whatsAppName);
    
    // Si no se puede registrar al paciente (error crítico), no continuamos.
    if (!registrationResult.patientId) {
        console.error(`(intentHandler) CRITICAL: No se pudo obtener o crear un patientId para el teléfono ${userPhone}.`);
        await msg.reply(responses.general.error);
        return;
    }
    
    const currentPatientId = registrationResult.patientId;
    const currentPatientName = registrationResult.patientName || whatsAppName;
    const patientData = registrationResult.patientData || {}; // Get full patient data
    
    let responseMessage = "";
    const statsToIncrement = {};
    const messageEntry = { sender: 'user', message: userMessage };
    let botMessageEntry = null;

    // This object will be passed to updateConversationState to ensure patient context is maintained
    const conversationContext = {
        patientId: currentPatientId,
        patientName: currentPatientName,
        clinicId: clinicId,
        patientData: patientData,
    };
    
    switch (resolvedIntent) {
        case 'menu':
            responseMessage = responses.commands.menu(clinicProfile.name);
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, conversationContext);
            break;

        case 'preguntar otra cosa':
            responseMessage = responses.commands.askAnything;
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, conversationContext);
            break;
        
        case 'agendar cita':
        case 'schedule_appointment':
            const services = await getServicesByClinic(clinicId);
            if (!services || services.length === 0) {
                responseMessage = responses.scheduling.noServices;
                await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
                break;
            }

            responseMessage = responses.scheduling.selectService(currentPatientName, services);
            botMessageEntry = { sender: 'bot', message: responseMessage };
            // Pass the full context to the next state
            await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, currentPatientId, currentPatientName, conversationContext);
            await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, currentPatientId, currentPatientName, conversationContext);
            break;
            
        case 'ask_treatment': {
            const servicesList = await getServicesByClinic(clinicId);
            if (!servicesList || servicesList.length === 0) {
                responseMessage = responses.scheduling.noServices;
                await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            } else {
                responseMessage = responses.info.listServicesAndAskToSchedule(servicesList);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', messageEntry, currentPatientId, currentPatientName, conversationContext);
                await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', botMessageEntry, currentPatientId, currentPatientName, conversationContext);
            }
            statsToIncrement.faqsAnswered = true;
            break;
        }

        case 'faq':
        case 'ask_info':
            const kbRef = db.collection('knowledgeBases').doc(clinicId);
            const kbDoc = await kbRef.get();
            const knowledgeBaseContent = kbDoc.exists ? kbDoc.data().content : "No se ha proporcionado base de conocimientos.";
            responseMessage = await geminiService.answerFAQ(knowledgeBaseContent, msg.body);
            statsToIncrement.faqsAnswered = true;
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, conversationContext);
            break;
        
        case 'manage_appointment': {
            const upcomingAppointments = await getUpcomingAppointmentsByPatientId(clinicId, currentPatientId);
            
            if (upcomingAppointments.length === 0) {
                responseMessage = responses.managing.noUpcomingAppointments;
                await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            } else {
                // Add full patient context to the appointment data for the next steps
                const appointmentData = { 
                    ...conversationContext, // Include the full context
                    upcomingAppointments: upcomingAppointments.map(apt => ({ 
                        id: apt.id, 
                        startDateTime: apt.startDateTime.toDate().toISOString(), 
                        service: apt.service, 
                        staffName: apt.staffName || "No asignado"
                    })),
                };
                responseMessage = responses.managing.menu;
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_management_choice', messageEntry, currentPatientId, currentPatientName, appointmentData);
                await updateConversationState(clinicId, userPhone, 'awaiting_management_choice', botMessageEntry, currentPatientId, currentPatientName, appointmentData);
            }
            statsToIncrement.escalations = true; // Could be changed later
            break;
        }
        
        case 'greeting':
            responseMessage = responses.general.greeting(templates, currentPatientName, clinicProfile.name);
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, conversationContext);
            break;

        case 'other':
        default:
            responseMessage = responses.general.unrecognized;
            statsToIncrement.escalations = true;
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, conversationContext);
            break;
    }
    
    await msg.reply(responseMessage);
    if(Object.keys(statsToIncrement).length > 0) {
        await updateChatbotStats(clinicId, statsToIncrement);
    }
}

module.exports = { handleIntent };

    

    