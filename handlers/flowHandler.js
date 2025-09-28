
const geminiService = require('../services/geminiService');
const appointmentService = require('../services/appointmentService');
const { getServicesByClinic } = require('../services/firestoreService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const { getConversationState, updateConversationState, deleteConversationState } = require('../services/conversationService');
const responses = require('../utils/responses');
const { getNextAvailableDays, bookAppointment } = require('./flowHelpers');

async function handleConversationFlow(clinicId, msg, normalizedMessage, conversation, templates, clinicProfile) {
    let responseMessage = "";
    let currentAppointmentData = conversation.appointmentData || {};
    const state = conversation.state;
    const userMessage = msg.body;
    const userPhone = msg.from.split('@')[0];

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
                currentAppointmentData.duration = chosenService.duration || 30;
                
                const doctors = await appointmentService.getAvailableDoctors(clinicId);
                if (doctors.length === 0) {
                     responseMessage = responses.scheduling.noDoctors;
                     await deleteConversationState(clinicId, userPhone);
                } else if (doctors.length === 1) {
                    currentAppointmentData.doctor = doctors[0];
                    const nextDays = getNextAvailableDays(doctors[0]);
                    if (nextDays.length === 0) {
                        responseMessage = responses.scheduling.noAvailabilityForDoctor(doctors[0].name);
                        await deleteConversationState(clinicId, userPhone);
                    } else {
                        currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                        responseMessage = responses.scheduling.selectDay(currentAppointmentData.service, doctors[0].name, nextDays);
                        await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
                    }
                } else {
                    responseMessage = responses.scheduling.selectDoctor(doctors);
                    await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;

        case 'awaiting_doctor_choice':
            const choice = parseInt(userMessage.trim(), 10) - 1;
            const availableDoctors = await appointmentService.getAvailableDoctors(clinicId);
            if (availableDoctors[choice]) {
                currentAppointmentData.doctor = availableDoctors[choice];
                const nextDays = getNextAvailableDays(availableDoctors[choice]);
                if (nextDays.length === 0) {
                    responseMessage = responses.scheduling.noAvailabilityForDoctor(availableDoctors[choice].name);
                    await deleteConversationState(clinicId, userPhone);
                } else {
                    currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                    responseMessage = responses.scheduling.selectDayWithDoctor(currentAppointmentData.doctor.name, nextDays);
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        
        case 'awaiting_day_choice':
            const dayChoiceIndex = parseInt(userMessage.trim(), 10) - 1;
            if (conversation.appointmentData.availableDays && conversation.appointmentData.availableDays[dayChoiceIndex]) {
                currentAppointmentData.chosenDate = conversation.appointmentData.availableDays[dayChoiceIndex].date;
                responseMessage = responses.scheduling.selectTimeSlot;
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            } else {
                responseMessage = responses.general.invalidOption;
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
                responseMessage = responses.general.invalidTimeSlot;
                await msg.reply(responseMessage);
                return;
            }

            const chosenDateObj = new Date(currentAppointmentData.chosenDate);
            chosenDateObj.setHours(chosenHour, 0, 0, 0);

            const durationInMinutes = currentAppointmentData.duration || 30;
            let finalAppointmentTime = null;
            let attempts = 0;
            const maxAttempts = 12;

            while (attempts < maxAttempts) {
                const endDateObj = new Date(chosenDateObj.getTime() + durationInMinutes * 60 * 1000);
                const isAvailable = await appointmentService.checkAvailability(clinicId, currentAppointmentData.doctor.id, chosenDateObj, endDateObj);
                if (isAvailable) {
                    finalAppointmentTime = new Date(chosenDateObj);
                    break;
                }
                chosenDateObj.setMinutes(chosenDateObj.getMinutes() + 15);
                attempts++;
            }

            if (finalAppointmentTime) {
                 // Guardar como ISO strings para consistencia en Firestore
                 currentAppointmentData.startDateTime = finalAppointmentTime.toISOString();
                 currentAppointmentData.endDateTime = new Date(finalAppointmentTime.getTime() + durationInMinutes * 60 * 1000).toISOString();
                 
                 responseMessage = responses.scheduling.confirmFinalTime(finalAppointmentTime);
                 await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', userMessage, conversation.patientId, conversation.patientName, currentAppointmentData);
            } else {
                responseMessage = responses.scheduling.noAvailabilityForSlot(slotChoice.includes('mañana') ? 'mañana' : 'tarde');
                await deleteConversationState(clinicId, userPhone);
            }
            break;
            
        case 'awaiting_final_confirmation':
            if (normalizedMessage === 'si' || normalizedMessage === 'sí') {
                responseMessage = await bookAppointment(clinicId, userPhone, conversation.appointmentData, templates, clinicProfile);
                await deleteConversationState(clinicId, userPhone);
            } else {
                const extractedTime = await geminiService.extractDateTime(userMessage);
                if (extractedTime.dateTime) {
                    const newProposedDate = new Date(extractedTime.dateTime);
                    const durationInMinutes = conversation.appointmentData.duration || 30;
                    const newProposedEndDate = new Date(newProposedDate.getTime() + durationInMinutes * 60 * 1000);
                    
                    const isAvailable = await appointmentService.checkAvailability(clinicId, conversation.appointmentData.doctor.id, newProposedDate, newProposedEndDate);
                    
                    if (isAvailable) {
                        currentAppointmentData.startDateTime = newProposedDate.toISOString();
                        currentAppointmentData.endDateTime = newProposedEndDate.toISOString();
                        responseMessage = await bookAppointment(clinicId, userPhone, currentAppointmentData, templates, clinicProfile);
                        await deleteConversationState(clinicId, userPhone);
                    } else {
                        responseMessage = responses.scheduling.timeNotAvailable;
                    }
                } else {
                    responseMessage = responses.general.unclearConfirmation;
                }
            }
            break;
        default:
             responseMessage = responses.general.error;
             await deleteConversationState(clinicId, userPhone);
             break;
    }

    if (responseMessage) {
        await msg.reply(responseMessage);
    }
}

module.exports = { handleConversationFlow };

    