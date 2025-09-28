

const { db, FieldValue } = require('../config/firebase');
const geminiService = require('../services/geminiService');
const appointmentService = require('../services/appointmentService');
const { getServicesByClinic } = require('../services/firestoreService');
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
    const userMessage = msg.body;
    
    // Normalización del texto: minúsculas, sin espacios extra, y sin tildes.
    const normalizedMessage = userMessage
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    const conversation = await getConversationState(clinicId, userPhone);
    const currentState = conversation?.state;
    
    const templates = await getMessageTemplates(clinicId);
    const clinicProfile = await getClinicProfile(clinicId);
    
    // --- Manejo de comandos explícitos PRIMERO ---
    if (normalizedMessage === 'menu') {
        const menuText = `Hola, soy SORO™, tu asistente virtual en ${clinicProfile.name || 'la clínica'}. ¿Cómo puedo ayudarte?\n\nPuedes escribir:\n- *"Agendar cita"*\n- *"Preguntar otra cosa"*`;
        await msg.reply(menuText);
        return;
    }

    if (normalizedMessage === 'agendar cita') {
        // Directamente iniciamos el flujo de agendamiento
        return handleIntent(clinicId, msg, 'schedule_appointment', userPhone, whatsAppName, templates, clinicProfile, conversation);
    }
    
    if (normalizedMessage === 'preguntar otra cosa') {
        await updateConversationState(clinicId, userPhone, 'idle', userMessage, conversation?.patientId, conversation?.patientName, {});
        await msg.reply("Claro, ¿cuál es tu pregunta? Intentaré responder con la información que tengo.");
        return;
    }

    // --- Manejo de flujo de conversación existente ---
    if (currentState && currentState !== 'idle') {
        return await handleConversationFlow(clinicId, msg, userPhone, conversation, templates, clinicProfile);
    }

    // --- Detección de intención para nuevos mensajes (si no es un comando explícito) ---
    // Usamos el mensaje normalizado para la detección de intención
    const intentResult = await geminiService.routeUserIntent(normalizedMessage);
    const intent = intentResult.intent || 'other';

    return handleIntent(clinicId, msg, intent, userPhone, whatsAppName, templates, clinicProfile, conversation);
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

    switch (intent) {
        case 'faq':
            const kbRef = db.collection('knowledgeBases').doc(clinicId);
            const kbDoc = await kbRef.get();
            const knowledgeBaseContent = kbDoc.exists ? kbDoc.data().content : "No se ha proporcionado base de conocimientos.";
            responseMessage = await geminiService.answerFAQ(knowledgeBaseContent, msg.body);
            statsToIncrement.faqsAnswered = true;
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;
        
        case 'schedule_appointment':
            const services = await getServicesByClinic(clinicId);
            if (!services || services.length === 0) {
                responseMessage = "Lo siento, no hay servicios disponibles para agendar en este momento. Por favor, contacta directamente a la clínica.";
                await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
                break;
            }

            const appointmentDetails = {
                patientId: currentPatientId,
                patientName: currentPatientName,
                clinicId: clinicId,
            };

            const serviceListText = services.map((s, i) => `*${i + 1}.* ${s.name}`).join('\n');
            responseMessage = `¡Hola, ${currentPatientName}! Qué bueno verte. ¿Cuál de los siguientes servicios te gustaría agendar?\n\n${serviceListText}\n\nPor favor, responde con el *número* o el *nombre* del servicio.`;
            
            await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', msg.body, currentPatientId, currentPatientName, appointmentDetails);
            break;

        case 'greeting':
            responseMessage = templates.greeting
              ? templates.greeting.replace('{paciente}', currentPatientName).replace('{clinica}', clinicProfile.name)
              : `¡Hola, ${currentPatientName || 'qué tal'}! Soy SORO™, tu asistente virtual. ¿En qué puedo ayudarte hoy?`;
            responseMessage += "\n\nPuedes escribir *'menu'* para ver las opciones.";
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;

        case 'other':
        default:
            responseMessage = "No estoy seguro de cómo ayudarte con eso. Intenta reformular tu pregunta o escribe *'menu'* para ver las opciones disponibles.";
            statsToIncrement.escalations = true;
            await updateConversationState(clinicId, userPhone, 'idle', msg.body, currentPatientId, currentPatientName);
            break;
    }
    
    await msg.reply(responseMessage);
    if(Object.keys(statsToIncrement).length > 0) {
        await updateChatbotStats(clinicId, statsToIncrement);
    }
}

// Helper para obtener los próximos días disponibles del doctor
function getNextAvailableDays(doctor) {
    if (!doctor.workingHours) return [];
    
    const availableDays = [];
    const today = new Date();
    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayNamesSpanish = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

    for (let i = 0; i < 7 && availableDays.length < 3; i++) {
        const nextDay = new Date(today);
        nextDay.setDate(today.getDate() + i);
        const dayIndex = nextDay.getDay();
        const dayKey = dayNames[dayIndex];
        
        if (doctor.workingHours[dayKey] && doctor.workingHours[dayKey].active) {
            let dayLabel = dayNamesSpanish[dayIndex];
            if (i === 0) dayLabel = 'Hoy';
            if (i === 1) dayLabel = 'Mañana';
            availableDays.push({ label: `${dayLabel} (${dayNamesSpanish[dayIndex]})`, date: nextDay });
        }
    }
    return availableDays;
}


async function handleConversationFlow(clinicId, msg, userPhone, conversation, templates, clinicProfile) {
    let responseMessage = "";
    let currentAppointmentData = conversation.appointmentData || {};
    const state = conversation.state;
    const userMessage = msg.body;

    switch (state) {
        case 'awaiting_service_choice':
            const services = await getServicesByClinic(clinicId);
            const choiceIndex = parseInt(userMessage.trim(), 10) - 1;
            let chosenService = null;

            if (services[choiceIndex]) {
                chosenService = services[choiceIndex];
            } else {
                const lowerUserMessage = userMessage.toLowerCase().trim();
                const foundService = services.find(s => s.name.toLowerCase() === lowerUserMessage);
                if (foundService) {
                    chosenService = foundService;
                }
            }

            if (chosenService) {
                currentAppointmentData.service = chosenService.name;
                currentAppointmentData.duration = chosenService.duration || 30; // Leer duración, default a 30.
                const doctors = await appointmentService.getAvailableDoctors(clinicId);
                if (doctors.length === 0) {
                     responseMessage = "Lo siento, no hay doctores disponibles para agendar en este momento. Por favor, contacta a la clínica directamente.";
                     await deleteConversationState(userPhone);
                } else if (doctors.length === 1) {
                    currentAppointmentData.doctor = doctors[0];
                    const nextDays = getNextAvailableDays(doctors[0]);
                    if (nextDays.length === 0) {
                        responseMessage = `El Dr. *${doctors[0].name}* no tiene días disponibles próximamente. Por favor, contacta a la clínica.`;
                        await deleteConversationState(userPhone);
                    } else {
                        currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() })); // Store as ISO string
                        const daysListText = nextDays.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
                        responseMessage = `Perfecto. Tu cita para *"${currentAppointmentData.service}"* será con *${doctors[0].name}*.\n\n¿Cuál de los siguientes días prefieres?\n\n${daysListText}`;
                        await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
                    }
                } else {
                    const doctorListText = doctors.map((d, i) => `*${i + 1}.* ${d.name} (${d.specialty})`).join('\n');
                    responseMessage = `Claro. ¿Con qué doctor te gustaría agendar tu cita?\n\n${doctorListText}`;
                    await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
                }
            } else {
                responseMessage = "Opción no válida. Por favor, elige un *número* de la lista o escribe el *nombre exacto* del servicio.";
            }
            break;

        case 'awaiting_doctor_choice':
            const choice = parseInt(userMessage.trim(), 10) - 1;
            const availableDoctors = await appointmentService.getAvailableDoctors(clinicId);
            if (availableDoctors[choice]) {
                currentAppointmentData.doctor = availableDoctors[choice];
                const nextDays = getNextAvailableDays(availableDoctors[choice]);
                if (nextDays.length === 0) {
                    responseMessage = `El Dr. *${availableDoctors[choice].name}* no tiene días disponibles próximamente. Por favor, contacta a la clínica.`;
                    await deleteConversationState(userPhone);
                } else {
                    currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() })); // Store as ISO string
                    const daysListText = nextDays.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
                    responseMessage = `¡Excelente elección! Agendaremos con *${currentAppointmentData.doctor.name}*.\n\n¿Cuál de los siguientes días prefieres?\n\n${daysListText}`;
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
                }
            } else {
                responseMessage = "Opción no válida. Por favor, elige un *número* de la lista.";
            }
            break;
        
        case 'awaiting_day_choice':
            const dayChoiceIndex = parseInt(userMessage.trim(), 10) - 1;
            if (conversation.appointmentData.availableDays && conversation.appointmentData.availableDays[dayChoiceIndex]) {
                // Restore date object from ISO string
                currentAppointmentData.chosenDate = conversation.appointmentData.availableDays[dayChoiceIndex].date;
                responseMessage = "¿En qué horario prefieres tu cita?\n\n*1.* Mañana (9am - 12pm)\n*2.* Tarde (2pm - 6pm)";
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            } else {
                responseMessage = "Opción no válida. Por favor, elige un *número* de la lista de días.";
            }
            break;
        
        case 'awaiting_time_slot_choice':
            const slotChoice = userMessage.trim().toLowerCase();
            let chosenHour;
            if (slotChoice === '1' || slotChoice.includes('mañana')) {
                chosenHour = 9; // 9 AM
            } else if (slotChoice === '2' || slotChoice.includes('tarde')) {
                chosenHour = 14; // 2 PM
            } else {
                responseMessage = "Opción no válida. Por favor, elige '1' para la mañana o '2' para la tarde.";
                await msg.reply(responseMessage);
                return;
            }

            const chosenDateObj = new Date(currentAppointmentData.chosenDate);
            chosenDateObj.setHours(chosenHour, 0, 0, 0);

            // Intentar agendar en el horario elegido o el próximo disponible
            let finalAppointmentTime = null;
            let attempts = 0;
            const maxAttempts = 12; // Buscar en las próximas 3 horas (12 * 15 min)

            while (attempts < maxAttempts) {
                const isAvailable = await appointmentService.checkAvailability(clinicId, currentAppointmentData.doctor.id, chosenDateObj);
                if (isAvailable) {
                    finalAppointmentTime = new Date(chosenDateObj);
                    break;
                }
                chosenDateObj.setMinutes(chosenDateObj.getMinutes() + 15); // Intentar 15 minutos después
                attempts++;
            }

            if (finalAppointmentTime) {
                 currentAppointmentData.startDateTime = finalAppointmentTime;
                 
                 let durationInMinutes = 30; // Default
                 if (currentAppointmentData.service && currentAppointmentData.service.toLowerCase().includes('ortodoncia')) {
                     durationInMinutes = 15;
                 } else if (currentAppointmentData.duration) {
                     durationInMinutes = currentAppointmentData.duration;
                 }
                 
                 currentAppointmentData.endDateTime = new Date(finalAppointmentTime.getTime() + durationInMinutes * 60 * 1000);
                 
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
                responseMessage = `Lo siento, no encontré un horario disponible cercano en la ${slotChoice === '1' ? 'mañana' : 'tarde'}. Por favor, contacta a la clínica directamente para más opciones.`;
                await deleteConversationState(userPhone);
            }
            break;


        case 'awaiting_datetime':
            // Este caso se mantiene como fallback por si algo falla en el nuevo flujo
            const extractedTime = await geminiService.extractDateTime(userMessage);
            if (!extractedTime.dateTime) {
                responseMessage = "No entendí la fecha y hora. Por favor, sé más específico (ej. 'mañana a las 3pm' o 'el 25 de diciembre a las 10:00').";
                break;
            }

            const isAvailable = await appointmentService.checkAvailability(clinicId, currentAppointmentData.doctor.id, new Date(extractedTime.dateTime));
            if (isAvailable) {
                currentAppointmentData.startDateTime = new Date(extractedTime.dateTime);
                const durationInMinutes = currentAppointmentData.duration || 60; // Usar duración, fallback a 60
                currentAppointmentData.endDateTime = new Date(currentAppointmentData.startDateTime.getTime() + durationInMinutes * 60 * 1000); 
                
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

    
    