
const { db, FieldValue } = require('../config/firebase');
const geminiService = require('../services/geminiService');
const appointmentService = require('../services/appointmentService');
const { handlePatientRegistration } = require('../services/registrationService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const { getMessageTemplates, getClinicProfile } = require('../utils/templateHelper');
const { Buttons } = require('whatsapp-web.js');

// Mapas en memoria para gestionar los datos de las citas (esto se puede migrar a Firestore también si se necesita persistencia entre reinicios)
const appointmentData = new Map();

// --- Funciones de Estado de Conversación ---

async function getConversationState(clinicId, userPhone) {
    const convoRef = db.collection('botConversations').doc(userPhone);
    const doc = await convoRef.get();
    if (!doc.exists || doc.data().clinicId !== clinicId) {
        return null;
    }
    return doc.data();
}

async function updateConversationState(clinicId, userPhone, newState, lastMessage = '', patientId = null, patientName = '') {
    const convoRef = db.collection('botConversations').doc(userPhone);
    const data = {
        clinicId,
        state: newState,
        lastMessage,
        lastMessageTimestamp: FieldValue.serverTimestamp(),
    };
    if (patientId) data.patientId = patientId;
    if (patientName) data.patientName = patientName;
    
    await convoRef.set(data, { merge: true });
}

async function deleteConversationState(userPhone) {
    const convoRef = db.collection('botConversations').doc(userPhone);
    await convoRef.delete();
}

async function handleMessage(clinicId, msg) {
    if (msg.fromMe) return;

    const userPhone = msg.from.split('@')[0];
    const userMessage = msg.body;
    const whatsAppName = msg._data.notifyName || '';
    const conversation = await getConversationState(clinicId, userPhone);
    const currentState = conversation?.state;

    // Cargar plantillas y perfil de clínica al inicio de la conversación
    const templates = await getMessageTemplates(clinicId);
    const clinicProfile = await getClinicProfile(clinicId);

    // --- Manejo de Respuestas de Botones ---
    if (userMessage.toLowerCase() === 'ver menú') {
        const buttonBody = '¿Cómo puedo ayudarte?';
        const buttons = new Buttons(buttonBody, [{body: 'Agendar cita'}, {body: 'Preguntar otra cosa'}], 'Menú Principal');
        await msg.reply(buttons);
        return;
    }


    // Flujo #1: Si el usuario está en medio de una conversación de agendamiento
    if (currentState && currentState !== 'idle') {
        return await handleConversationFlow(clinicId, msg, userPhone, currentState, templates, clinicProfile);
    }

    // Flujo #2: Si es un mensaje nuevo, registrar paciente (si es nuevo) y determinar intención
    const registrationResult = await handlePatientRegistration(clinicId, userPhone, whatsAppName);
    const patientId = registrationResult.patientId;

    // 🔴 FIX: Verificación crucial para evitar crash si patientId no se encuentra.
    if (!patientId) {
        console.error(`(messageHandler) CRITICAL: No se pudo obtener o crear un patientId para el teléfono ${userPhone}.`);
        await msg.reply("Lo siento, tuve un problema al procesar tu solicitud. Por favor, intenta de nuevo o contacta directamente a la clínica.");
        return;
    }
    
    const intentResult = await geminiService.routeUserIntent(userMessage);
    const intent = intentResult.intent || 'other';

    let responseMessage = "";
    const statsToIncrement = {};
    let responseWithButtons = null;

    // Actualizar el estado de la conversación con el mensaje del usuario
    await updateConversationState(clinicId, userPhone, 'idle', userMessage, patientId, whatsAppName);


    switch (intent) {
        case 'faq':
            const kbRef = db.collection('knowledgeBases').doc(clinicId);
            const kbDoc = await kbRef.get();
            const knowledgeBaseContent = kbDoc.exists ? kbDoc.data().content : "No se ha proporcionado base de conocimientos.";
            responseMessage = await geminiService.answerFAQ(knowledgeBaseContent, userMessage);
            statsToIncrement.faqsAnswered = true;
            break;
        
        case 'schedule_appointment':
            const patientData = await db.collection('patients').doc(patientId).get();
            if (!patientData.exists) {
                await msg.reply("No pude encontrarte en nuestros registros. Por favor, contacta a la clínica.");
                return;
            }
            const patientEmail = patientData.data().contact?.email;

            appointmentData.set(userPhone, {
                patientId: patientId,
                patientName: `${whatsAppName}`,
                clinicId: clinicId,
            });

            if (!patientEmail) {
                await updateConversationState(clinicId, userPhone, 'awaiting_email', userMessage, patientId, whatsAppName);
                responseMessage = "¡Perfecto! Para agendar tu cita, primero necesito tu correo electrónico, por favor.";
            } else {
                await updateConversationState(clinicId, userPhone, 'awaiting_service', userMessage, patientId, whatsAppName);
                responseMessage = templates.greeting
                  ? templates.greeting.replace('{paciente}', whatsAppName).replace('{clinica}', clinicProfile.name)
                  : `¡Hola, ${whatsAppName}! Qué bueno verte. ¿Qué servicio o tratamiento te gustaría agendar?`;
            }
            break;

        case 'greeting':
            responseMessage = templates.greeting
              ? templates.greeting.replace('{paciente}', whatsAppName).replace('{clinica}', clinicProfile.name)
              : `¡Hola, ${whatsAppName || 'qué tal'}! Soy SORO™, tu asistente virtual. ¿En qué puedo ayudarte hoy?`;
            
            // Adjuntar botón
            responseWithButtons = new Buttons(responseMessage, [{body: 'Ver menú'}], 'Menú de Opciones');
            break;

        case 'other':
        default:
            responseMessage = "No estoy seguro de cómo ayudarte con eso. Intenta reformular tu pregunta o presiona el botón para ver las opciones disponibles.";
            statsToIncrement.escalations = true;
            // Adjuntar botón
            responseWithButtons = new Buttons(responseMessage, [{body: 'Ver menú'}], 'Menú de Opciones');
            break;
    }
    
    if (responseWithButtons) {
        await msg.reply(responseWithButtons);
    } else {
        await msg.reply(responseMessage);
    }

    await updateChatbotStats(clinicId, statsToIncrement);
}


async function handleConversationFlow(clinicId, msg, userPhone, state, templates, clinicProfile) {
    let responseMessage = "";
    let currentAppointmentData = appointmentData.get(userPhone);
    const conversation = await getConversationState(clinicId, userPhone);

    await updateConversationState(clinicId, userPhone, state, msg.body, conversation.patientId, conversation.patientName);


    switch (state) {
        case 'awaiting_email':
            const email = msg.body.trim();
            if (/\S+@\S+\.\S+/.test(email)) {
                await db.collection('patients').doc(currentAppointmentData.patientId).update({ 'contact.email': email });
                responseMessage = "¡Gracias! Tu correo ha sido guardado. Ahora, ¿qué servicio o tratamiento te gustaría agendar?";
                await updateConversationState(clinicId, userPhone, 'awaiting_service', msg.body, conversation.patientId, conversation.patientName);
            } else {
                responseMessage = "Parece que eso no es un correo válido. Por favor, envíame tu correo electrónico.";
            }
            break;

        case 'awaiting_service':
            currentAppointmentData.service = msg.body.trim();
            const doctors = await appointmentService.getAvailableDoctors(clinicId);
            if (doctors.length === 0) {
                 responseMessage = "No hay doctores disponibles para agendar en este momento. Por favor, contacta a la clínica directamente.";
                 await deleteConversationState(userPhone);
                 appointmentData.delete(userPhone);
            } else if (doctors.length === 1) {
                currentAppointmentData.doctor = doctors[0];
                responseMessage = `Perfecto. Tu cita para "${currentAppointmentData.service}" será con ${doctors[0].name}. ¿Qué día y hora te gustaría?`;
                await updateConversationState(clinicId, userPhone, 'awaiting_datetime', msg.body, conversation.patientId, conversation.patientName);
            } else {
                responseMessage = "Claro. ¿Con qué doctor te gustaría agendar tu cita?\n\n" + doctors.map((d, i) => `${i + 1}. ${d.name} (${d.specialty})`).join('\n');
                await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', msg.body, conversation.patientId, conversation.patientName);
            }
            break;

        case 'awaiting_doctor_choice':
            const choice = parseInt(msg.body.trim(), 10) - 1;
            const availableDoctors = await appointmentService.getAvailableDoctors(clinicId);
            if (availableDoctors[choice]) {
                currentAppointmentData.doctor = availableDoctors[choice];
                responseMessage = `¡Excelente elección! Agendaremos con ${currentAppointmentData.doctor.name}. Ahora, ¿para qué día y hora te gustaría tu cita?`;
                await updateConversationState(clinicId, userPhone, 'awaiting_datetime', msg.body, conversation.patientId, conversation.patientName);
            } else {
                responseMessage = "Opción no válida. Por favor, elige un número de la lista.";
            }
            break;

        case 'awaiting_datetime':
            const extractedTime = await geminiService.extractDateTime(msg.body);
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
                appointmentData.delete(userPhone);
            } else {
                responseMessage = `Lo siento, el Dr. ${currentAppointmentData.doctor.name} no está disponible en ese horario. Por favor, elige otra fecha u hora.`;
            }
            break;
    }

    await msg.reply(responseMessage);
}


module.exports = { handleMessage };

    