
const { db, FieldValue } = require('../config/firebase');
const geminiService = require('../services/geminiService');
const appointmentService = require('../services/appointmentService');
const { handlePatientRegistration } = require('../services/registrationService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const { getMessageTemplates, getClinicProfile } = require('../utils/templateHelper');

// --- Funciones de Estado de Conversación ---

async function getConversationState(clinicId, userPhone) {
    const convoRef = db.collection('botConversations').doc(userPhone);
    const doc = await convoRef.get();
    if (!doc.exists || doc.data().clinicId !== clinicId) {
        return null;
    }
    return doc.data();
}

async function updateConversationState(clinicId, userPhone, newState, lastMessage = '', patientId = null, patientName = '', appointmentData = {}) {
    const convoRef = db.collection('botConversations').doc(userPhone);
    
    const dataToSet = {
        clinicId,
        state: newState,
        lastMessage,
        lastMessageTimestamp: FieldValue.serverTimestamp(),
        appointmentData: appointmentData,
    };
    if (patientId) dataToSet.patientId = patientId;
    if (patientName) dataToSet.patientName = patientName;
    
    await convoRef.set(dataToSet, { merge: true });
}


async function deleteConversationState(userPhone) {
    const convoRef = db.collection('botConversations').doc(userPhone);
    await convoRef.delete();
}

async function handleMessage(clinicId, msg) {
    if (msg.fromMe) return;

    const userPhone = msg.from.split('@')[0];
    const whatsAppName = msg._data.notifyName || '';
    const conversation = await getConversationState(clinicId, userPhone);
    const currentState = conversation?.state;
    const isInteractiveReply = msg.type === 'interactive' && msg.interactiveReply;
    const userMessage = isInteractiveReply ? msg.interactiveReply.title : msg.body;

    const templates = await getMessageTemplates(clinicId);
    const clinicProfile = await getClinicProfile(clinicId);

    // --- Manejo de menú ---
    if (userMessage.toLowerCase().trim() === 'menu') {
        const menuPayload = {
            type: "interactive",
            interactive: {
                type: "button",
                body: { text: `Hola, soy SORO™, tu asistente virtual en ${clinicProfile.name || 'la clínica'}. ¿Cómo puedo ayudarte?` },
                footer: { text: "Elige una opción" },
                action: {
                    buttons: [
                        { type: "reply", reply: { id: "schedule_appointment_btn", title: "Agendar cita" } },
                        { type: "reply", reply: { id: "faq_btn", title: "Preguntar otra cosa" } }
                    ]
                }
            }
        };
        await msg.reply(menuPayload);
        return;
    }

    if (userMessage.toLowerCase().trim() === 'agendar cita' || (isInteractiveReply && msg.interactiveReply.id === 'schedule_appointment_btn')) {
        return handleIntent(clinicId, msg, 'schedule_appointment', userPhone, whatsAppName, templates, clinicProfile, conversation);
    }
    
    if (userMessage.toLowerCase().trim() === 'preguntar otra cosa' || (isInteractiveReply && msg.interactiveReply.id === 'faq_btn')) {
        await updateConversationState(clinicId, userPhone, 'idle', userMessage, conversation?.patientId, conversation?.patientName, {});
        await msg.reply("Claro, ¿cuál es tu pregunta? Intentaré responder con la información que tengo.");
        return;
    }

    if (currentState && currentState !== 'idle') {
        return await handleConversationFlow(clinicId, msg, userPhone, conversation, templates, clinicProfile);
    }

    const intentResult = await geminiService.routeUserIntent(userMessage);
    const intent = intentResult.intent || 'other';

    await handleIntent(clinicId, msg, intent, userPhone, whatsAppName, templates, clinicProfile, conversation);
}

async function handleIntent(clinicId, msg, intent, userPhone, whatsAppName, templates, clinicProfile, conversation) {
    const registrationResult = await handlePatientRegistration(clinicId, userPhone, whatsAppName);
    const patientId = registrationResult.patientId;

    if (!patientId) {
        console.error(`(messageHandler) CRITICAL: No se pudo obtener o crear un patientId para el teléfono ${userPhone}.`);
        await msg.reply("Lo siento, tuve un problema al procesar tu solicitud. Por favor, intenta de nuevo o contacta directamente a la clínica.");
        return;
    }

    let responseMessage = "";
    const statsToIncrement = {};
    
    const currentPatientId = conversation?.patientId || patientId;
    const currentPatientName = conversation?.patientName || whatsAppName;

    await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
    
    switch (intent) {
        case 'faq':
            const kbRef = db.collection('knowledgeBases').doc(clinicId);
            const kbDoc = await kbRef.get();
            const knowledgeBaseContent = kbDoc.exists ? kbDoc.data().content : "No se ha proporcionado base de conocimientos.";
            responseMessage = await geminiService.answerFAQ(knowledgeBaseContent, msg.body);
            statsToIncrement.faqsAnswered = true;
            break;
        
        case 'schedule_appointment':
            const patientData = await db.collection('patients').doc(currentPatientId).get();
            if (!patientData.exists) {
                await msg.reply("No pude encontrarte en nuestros registros. Por favor, contacta a la clínica.");
                return;
            }
            const patientEmail = patientData.data().contact?.email;

            const appointmentDetails = {
                patientId: currentPatientId,
                patientName: currentPatientName,
                clinicId: clinicId,
            };

            if (!patientEmail) {
                await updateConversationState(clinicId, userPhone, 'awaiting_email', msg.body, currentPatientId, currentPatientName, appointmentDetails);
                responseMessage = "¡Perfecto! Para agendar tu cita, primero necesito tu correo electrónico, por favor.";
            } else {
                await updateConversationState(clinicId, userPhone, 'awaiting_service', msg.body, currentPatientId, currentPatientName, appointmentDetails);
                responseMessage = templates.greeting
                  ? templates.greeting.replace('{paciente}', currentPatientName).replace('{clinica}', clinicProfile.name)
                  : `¡Hola, ${currentPatientName}! Qué bueno verte. ¿Qué servicio o tratamiento te gustaría agendar?`;
            }
            break;

        case 'greeting':
            responseMessage = templates.greeting
              ? templates.greeting.replace('{paciente}', currentPatientName).replace('{clinica}', clinicProfile.name)
              : `¡Hola, ${currentPatientName || 'qué tal'}! Soy SORO™, tu asistente virtual. ¿En qué puedo ayudarte hoy?`;
            responseMessage += "\n\nPuedes escribir 'menu' para ver las opciones.";
            break;

        case 'other':
        default:
            responseMessage = "No estoy seguro de cómo ayudarte con eso. Intenta reformular tu pregunta o escribe 'menu' para ver las opciones disponibles.";
            statsToIncrement.escalations = true;
            break;
    }
    
    await msg.reply(responseMessage);
    await updateChatbotStats(clinicId, statsToIncrement);
}


async function handleConversationFlow(clinicId, msg, userPhone, conversation, templates, clinicProfile) {
    let responseMessage = "";
    let currentAppointmentData = conversation.appointmentData || {};
    const state = conversation.state;
    const userMessage = msg.body;

    switch (state) {
        case 'awaiting_email':
            const email = userMessage.trim();
            if (/\S+@\S+\.\S+/.test(email)) {
                if(currentAppointmentData.patientId) {
                    await db.collection('patients').doc(currentAppointmentData.patientId).update({ 'contact.email': email });
                }
                responseMessage = "¡Gracias! Tu correo ha sido guardado. Ahora, ¿qué servicio o tratamiento te gustaría agendar?";
                await updateConversationState(clinicId, userPhone, 'awaiting_service', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            } else {
                responseMessage = "Parece que eso no es un correo válido. Por favor, envíame tu correo electrónico.";
            }
            break;

        case 'awaiting_service':
            currentAppointmentData.service = userMessage.trim();
            const doctors = await appointmentService.getAvailableDoctors(clinicId);
            if (doctors.length === 0) {
                 responseMessage = "No hay doctores disponibles para agendar en este momento. Por favor, contacta a la clínica directamente.";
                 await deleteConversationState(userPhone);
            } else if (doctors.length === 1) {
                currentAppointmentData.doctor = doctors[0];
                responseMessage = `Perfecto. Tu cita para "${currentAppointmentData.service}" será con ${doctors[0].name}. ¿Qué día y hora te gustaría?`;
                await updateConversationState(clinicId, userPhone, 'awaiting_datetime', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            } else {
                responseMessage = "Claro. ¿Con qué doctor te gustaría agendar tu cita?\n\n" + doctors.map((d, i) => `${i + 1}. ${d.name} (${d.specialty})`).join('\n');
                await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            }
            break;

        case 'awaiting_doctor_choice':
            const choice = parseInt(userMessage.trim(), 10) - 1;
            const availableDoctors = await appointmentService.getAvailableDoctors(clinicId);
            if (availableDoctors[choice]) {
                currentAppointmentData.doctor = availableDoctors[choice];
                responseMessage = `¡Excelente elección! Agendaremos con ${currentAppointmentData.doctor.name}. Ahora, ¿para qué día y hora te gustaría tu cita?`;
                await updateConversationState(clinicId, userPhone, 'awaiting_datetime', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            } else {
                responseMessage = "Opción no válida. Por favor, elige un número de la lista.";
            }
            break;

        case 'awaiting_datetime':
            const extractedTime = await geminiService.extractDateTime(userMessage);
            if (!extractedTime.dateTime) {
                responseMessage = "No entendí la fecha y hora. Por favor, sé más específico (ej. 'mañana a las 3pm' o 'el 25 de diciembre a las 10:00').";
                break;
            }

            const isAvailable = await appointmentService.checkAvailability(clinicId, currentAppointmentData.doctor.id, new Date(extractedTime.dateTime));
            if (isAvailable) {
                currentAppointmentData.startDateTime = new Date(extractedTime.dateTime);
                currentAppointmentData.endDateTime = new Date(currentAppointmentData.startDateTime.getTime() + 60 * 60 * 1000); 
                
                const appointmentDetails = {
                    patientId: currentAppointmentData.patientId,
                    patientName: currentAppointmentData.patientName,
                    staffId: currentAppointmentData.doctor.id,
                    staffName: currentAppointmentData.doctor.name,
                    service: currentAppointmentData.service,
                    startDateTime: currentAppointmentData.startDateTime,
                    endDateTime: currentAppointmentData.endDateTime
                };

                const createdAppointment = await appointmentService.createAppointment(clinicId, appointmentDetails);
                
                if (templates.confirmation) {
                    responseMessage = templates.confirmation
                        .replace('{paciente}', currentAppointmentData.patientName)
                        .replace('{servicio}', currentAppointmentData.service)
                        .replace('{clinica}', clinicProfile.name)
                        .replace('{doctor}', currentAppointmentData.doctor.name)
                        .replace('{fecha}', new Date(createdAppointment.startDateTime.toDate()).toLocaleDateString('es-CO', { dateStyle: 'full' }))
                        .replace('{hora}', new Date(createdAppointment.startDateTime.toDate()).toLocaleTimeString('es-CO', { timeStyle: 'short' }));
                } else {
                    responseMessage = `¡Listo! Tu cita ha sido agendada con ${currentAppointmentData.doctor.name} el ${createdAppointment.formattedDateTime}. ¡Te esperamos!`;
                }

                await updateChatbotStats(clinicId, { appointmentsScheduled: true });

                await deleteConversationState(userPhone);
            } else {
                responseMessage = `Lo siento, el Dr. ${currentAppointmentData.doctor.name} no está disponible en ese horario. Por favor, elige otra fecha u hora.`;
            }
            break;
    }

    await msg.reply(responseMessage);
}


module.exports = { handleMessage };
