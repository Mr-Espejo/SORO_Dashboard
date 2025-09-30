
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
    
    // Usamos el ID de paciente consistente de ahora en adelante.
    const currentPatientId = registrationResult.patientId;
    const currentPatientName = registrationResult.patientName || whatsAppName;


    let responseMessage = "";
    const statsToIncrement = {};
    
    // Manejo de Comandos directos y de intención
    switch (resolvedIntent) {
        case 'menu':
            responseMessage = responses.commands.menu(clinicProfile.name);
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;

        case 'preguntar otra cosa':
            responseMessage = responses.commands.askAnything;
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;
        
        case 'agendar cita':
        case 'schedule_appointment':
            const services = await getServicesByClinic(clinicId);
            if (!services || services.length === 0) {
                responseMessage = responses.scheduling.noServices;
                await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
                break;
            }

            const appointmentDetails = {
                patientId: currentPatientId,
                patientName: currentPatientName,
                clinicId: clinicId,
            };

            responseMessage = responses.scheduling.selectService(currentPatientName, services);
            await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', msg.body, currentPatientId, currentPatientName, appointmentDetails);
            break;
            
        case 'ask_treatment': {
            const servicesList = await getServicesByClinic(clinicId);
            if (!servicesList || servicesList.length === 0) {
                responseMessage = responses.scheduling.noServices;
                 await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            } else {
                responseMessage = responses.info.listServicesAndAskToSchedule(servicesList);
                await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', msg.body, currentPatientId, currentPatientName);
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
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;
        
        case 'manage_appointment': {
            const upcomingAppointments = await getUpcomingAppointmentsByPatientId(clinicId, currentPatientId);
            
            if (upcomingAppointments.length === 0) {
                responseMessage = responses.managing.noUpcomingAppointments;
                await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            } else {
                const appointmentData = { 
                    upcomingAppointments: upcomingAppointments.map(apt => ({ 
                        id: apt.id, 
                        startDateTime: apt.startDateTime.toDate().toISOString(), 
                        service: apt.service, 
                        staffName: apt.staffName || "No asignado"
                    })) 
                };
                responseMessage = responses.managing.menu;
                await updateConversationState(clinicId, userPhone, 'awaiting_management_choice', msg.body, currentPatientId, currentPatientName, appointmentData);
            }
            statsToIncrement.escalations = true; // Could be changed later
            break;
        }
        
        case 'greeting':
            responseMessage = responses.general.greeting(templates, currentPatientName, clinicProfile.name);
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;

        case 'other':
        default:
            responseMessage = responses.general.unrecognized;
            statsToIncrement.escalations = true;
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;
    }
    
    await msg.reply(responseMessage);
    if(Object.keys(statsToIncrement).length > 0) {
        await updateChatbotStats(clinicId, statsToIncrement);
    }
}

module.exports = { handleIntent };

    