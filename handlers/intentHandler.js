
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
        '1': 'schedule_appointment',
        '2': 'ask_treatment',
        '3': 'manage_appointment',
        '4': 'other', // "Preguntar otra cosa" ahora se trata como una consulta general
    };

    let resolvedIntent = numericIntentMap[intent] || intent;
    
    const registrationResult = await handlePatientRegistration(clinicId, userPhone, whatsAppName);
    
    if (!registrationResult.patientId) {
        console.error(`(intentHandler) CRITICAL: No se pudo obtener o crear un patientId para el teléfono ${userPhone}.`);
        await msg.reply(responses.general.error);
        return;
    }
    
    const currentPatientId = registrationResult.patientId;
    const currentPatientName = registrationResult.patientName || whatsAppName;
    const patientData = registrationResult.patientData || {}; 
    
    let responseMessage = "";
    const statsToIncrement = {};
    const messageEntry = { sender: 'user', message: userMessage };
    let botMessageEntry = null;

    const appointmentDetails = {};
    
    // --- Lógica de Escalación basada en Confianza ---
    // Si la intención es el resultado de la IA (un objeto), aplicamos el umbral.
    if (typeof resolvedIntent === 'object' && resolvedIntent.confidence < 0.75) {
        console.log(`(intentHandler) Confianza baja (${resolvedIntent.confidence}) para '${resolvedIntent.intent}'. Escalando a agente.`);
        responseMessage = responses.general.escalateToAgent;
        botMessageEntry = { sender: 'bot', message: responseMessage };
        await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, currentPatientId, currentPatientName, {}, patientData);
        await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, currentPatientId, currentPatientName, {}, patientData);
        statsToIncrement.escalations = true;
        
        await msg.reply(responseMessage);
        if(Object.keys(statsToIncrement).length > 0) {
            await updateChatbotStats(clinicId, statsToIncrement);
        }
        return;
    }
    
    // Extraer la intención del string si es un objeto
    const finalIntent = typeof resolvedIntent === 'object' ? resolvedIntent.intent : resolvedIntent;

    switch (finalIntent) {
        case 'menu':
            responseMessage = responses.commands.menu(clinicProfile.name);
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, {}, patientData);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, {}, patientData);
            break;

        case 'schedule_appointment':
            const services = await getServicesByClinic(clinicId);
            if (!services || services.length === 0) {
                responseMessage = responses.scheduling.noServices;
                await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, {}, patientData);
                break;
            }

            responseMessage = responses.scheduling.selectService(currentPatientName, services);
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, currentPatientId, currentPatientName, appointmentDetails, patientData);
            await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, currentPatientId, currentPatientName, appointmentDetails, patientData);
            break;
            
        case 'ask_treatment': {
            const servicesList = await getServicesByClinic(clinicId);
            if (!servicesList || servicesList.length === 0) {
                responseMessage = responses.scheduling.noServices;
                await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, {}, patientData);
            } else {
                responseMessage = responses.info.listServicesAndAskToSchedule(servicesList);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', messageEntry, currentPatientId, currentPatientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', botMessageEntry, currentPatientId, currentPatientName, appointmentDetails, patientData);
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
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, {}, patientData);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, {}, patientData);
            break;
        
        case 'manage_appointment': {
            const upcomingAppointments = await getUpcomingAppointmentsByPatientId(clinicId, currentPatientId);
            
            if (upcomingAppointments.length === 0) {
                responseMessage = responses.managing.noUpcomingAppointments;
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, currentPatientId, currentPatientName, {}, patientData);
            } else {
                const managementAppointmentData = { 
                    upcomingAppointments: upcomingAppointments.map(apt => ({ 
                        id: apt.id, 
                        startDateTime: apt.startDateTime.toDate().toISOString(), 
                        service: apt.service, 
                        staffName: apt.staffName || "No asignado"
                    })),
                };
                responseMessage = responses.managing.menu;
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_management_choice', messageEntry, currentPatientId, currentPatientName, managementAppointmentData, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_management_choice', botMessageEntry, currentPatientId, currentPatientName, managementAppointmentData, patientData);
            }
            break;
        }
        
        case 'greeting':
            responseMessage = responses.general.greeting(templates, currentPatientName, clinicProfile.name);
            botMessageEntry = { sender: 'bot', message: responseMessage };
            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, currentPatientId, currentPatientName, {}, patientData);
            await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, currentPatientId, currentPatientName, {}, patientData);
            break;

        case 'other':
        default: // Si la intención es 'other' o no se reconoce
            responseMessage = responses.commands.askAnything;
            statsToIncrement.faqsAnswered = true; // Contamos esto como una pregunta
            botMessageEntry = { sender: 'bot', message: responseMessage };
            // Cambiamos el estado para que el próximo mensaje sea tratado como una pregunta abierta
            await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', messageEntry, currentPatientId, currentPatientName, {}, patientData);
            await updateConversationState(clinicId, userPhone, 'awaiting_service_follow_up', botMessageEntry, currentPatientId, currentPatientName, {}, patientData);
            break;
    }
    
    await msg.reply(responseMessage);
    if(Object.keys(statsToIncrement).length > 0) {
        await updateChatbotStats(clinicId, statsToIncrement);
    }
}

module.exports = { handleIntent };
