

const { db } = require('../config/firebase');
const geminiService = require('../services/geminiService');
const appointmentService = require('../services/appointmentService');
const { getServicesByClinic } = require('../services/firestoreService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const { getConversationState, updateConversationState, deleteConversationState } = require('../services/conversationService');
const responses = require('../utils/responses');
const { getNextAvailableDays, bookAppointment, findNextAvailableSlots } = require('./flowHelpers');

async function handleConversationFlow(clinicId, msg, normalizedMessage, conversation, templates, clinicProfile) {
    let responseMessage = "";
    let currentAppointmentData = conversation.appointmentData || {};
    const state = conversation.state;
    const userMessage = msg.body;
    const userPhone = msg.from.split('@')[0];

    const messageEntry = { sender: 'user', message: userMessage };
    let botMessageEntry = null; // To store the bot's response for history

    switch (state) {
        // --- APPOINTMENT SCHEDULING FLOW ---
        case 'awaiting_service_choice': {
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
                
                const allDoctors = await appointmentService.getAvailableDoctors(clinicId);
                const doctors = allDoctors.filter(doctor => 
                    doctor.specialties && doctor.specialties.includes(chosenService.name)
                );

                if (doctors.length === 0) {
                     responseMessage = responses.scheduling.noSpecialistDoctors(chosenService.name);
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
                        botMessageEntry = { sender: 'bot', message: responseMessage };
                        await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                        await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                    }
                } else {
                    responseMessage = responses.scheduling.selectDoctor(doctors);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }
        case 'awaiting_doctor_choice': {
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
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }
        case 'awaiting_day_choice': {
            const dayChoiceIndex = parseInt(userMessage.trim(), 10) - 1;
            if (conversation.appointmentData.availableDays && conversation.appointmentData.availableDays[dayChoiceIndex]) {
                currentAppointmentData.chosenDate = conversation.appointmentData.availableDays[dayChoiceIndex].date;
                responseMessage = responses.scheduling.selectTimeSlot;
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', botMessageEntry, conversation.patientId, conversation.patientName);
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }
        case 'awaiting_time_slot_choice': {
            const slotChoice = userMessage.trim().toLowerCase();
            let timeBlock;
            if (slotChoice === '1' || slotChoice.includes('mañana')) {
                timeBlock = 'morning';
            } else if (slotChoice === '2' || slotChoice.includes('tarde')) {
                timeBlock = 'afternoon';
            } else {
                responseMessage = responses.general.invalidTimeSlot;
                await msg.reply(responseMessage);
                return;
            }
        
            const chosenDate = new Date(currentAppointmentData.chosenDate);
            const duration = currentAppointmentData.duration || 30;
            const doctorId = currentAppointmentData.doctor.id;
        
            const firstAvailableSlot = await findNextAvailableSlots(clinicId, doctorId, chosenDate, duration, timeBlock, 1);
        
            if (firstAvailableSlot.length > 0) {
                const finalAppointmentTime = firstAvailableSlot[0];
                currentAppointmentData.startDateTime = finalAppointmentTime.toISOString();
                currentAppointmentData.endDateTime = new Date(finalAppointmentTime.getTime() + duration * 60 * 1000).toISOString();
        
                responseMessage = responses.scheduling.confirmFinalTime(finalAppointmentTime);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', botMessageEntry, conversation.patientId, conversation.patientName);
            } else {
                const alternativeBlock = timeBlock === 'morning' ? 'afternoon' : 'morning';
                responseMessage = responses.scheduling.noAvailabilityForSlotSuggestingAlternative(timeBlock, alternativeBlock);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', botMessageEntry, conversation.patientId, conversation.patientName);
            }
            break;
        }
        case 'awaiting_final_confirmation': {
            const userConfirms = normalizedMessage === 'si' || normalizedMessage === 'sí';
            const userRejects = normalizedMessage === 'no';

            if (userConfirms) {
                responseMessage = await bookAppointment(clinicId, userPhone, conversation.appointmentData, templates, clinicProfile);
                await deleteConversationState(clinicId, userPhone);
            } else if (userRejects) {
                const { chosenDate, duration, doctor, startDateTime } = conversation.appointmentData;
                const searchDate = new Date(chosenDate);
                const searchFrom = new Date(startDateTime);
                
                const nextSlots = await findNextAvailableSlots(clinicId, doctor.id, searchDate, duration, 'any', 4, searchFrom);

                if (nextSlots.length > 0) {
                    currentAppointmentData.alternativeSlots = nextSlots.map(d => d.toISOString());
                    responseMessage = responses.scheduling.suggestAlternativeTimes(nextSlots);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_alternative_time_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_alternative_time_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                } else {
                    responseMessage = responses.scheduling.noMoreSlots;
                    await deleteConversationState(clinicId, userPhone);
                }
            } else {
                responseMessage = responses.general.unclearConfirmation;
            }
            break;
        }
        case 'awaiting_alternative_time_choice': {
            const choiceIndex = parseInt(userMessage.trim(), 10) - 1;
            if (conversation.appointmentData.alternativeSlots && conversation.appointmentData.alternativeSlots[choiceIndex]) {
                const chosenSlot = conversation.appointmentData.alternativeSlots[choiceIndex];
                const duration = conversation.appointmentData.duration || 30;

                currentAppointmentData.startDateTime = new Date(chosenSlot).toISOString();
                currentAppointmentData.endDateTime = new Date(new Date(chosenSlot).getTime() + duration * 60 * 1000).toISOString();
                
                responseMessage = await bookAppointment(clinicId, userPhone, currentAppointmentData, templates, clinicProfile);
                await deleteConversationState(clinicId, userPhone);
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        // --- APPOINTMENT MANAGEMENT FLOW ---
        case 'awaiting_management_choice': {
            const choice = userMessage.trim();
            const { upcomingAppointments } = conversation.appointmentData;

            if (choice === '1') { // Consultar
                // Ensure staffName has a fallback value before showing appointments
                const safeAppointments = upcomingAppointments.map(apt => ({
                    ...apt,
                    staffName: apt.staffName || "No asignado"
                }));
                responseMessage = responses.managing.showAppointments(safeAppointments);
                await deleteConversationState(clinicId, userPhone);
            } else if (choice === '2') { // Cancelar
                responseMessage = responses.managing.selectAppointmentToCancel(upcomingAppointments);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_cancellation_choice', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                await updateConversationState(clinicId, userPhone, 'awaiting_cancellation_choice', botMessageEntry, conversation.patientId, conversation.patientName);
            } else if (choice === '3') { // Reprogramar
                responseMessage = responses.managing.selectAppointmentToReschedule(upcomingAppointments);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_selection', messageEntry, conversation.patientId, conversation.patientName, currentAppointmentData);
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_selection', botMessageEntry, conversation.patientId, conversation.patientName);
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        case 'awaiting_cancellation_choice': {
            const choiceIndex = parseInt(userMessage.trim(), 10) - 1;
            const { upcomingAppointments } = conversation.appointmentData;

            if (upcomingAppointments && upcomingAppointments[choiceIndex]) {
                const appointmentToCancel = upcomingAppointments[choiceIndex];
                await appointmentService.updateAppointmentStatus(appointmentToCancel.id, 'cancelled_patient');
                
                // Send confirmation and then ask to reschedule
                const confirmationMsg = responses.managing.cancellationConfirmed(appointmentToCancel);
                await msg.reply(confirmationMsg);
                
                responseMessage = responses.managing.askToReschedule;
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_choice', messageEntry, conversation.patientId, conversation.patientName, {}); // Reset appointmentData
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_choice', botMessageEntry, conversation.patientId, conversation.patientName);

            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        case 'awaiting_reschedule_choice': {
            const wantsToReschedule = normalizedMessage === 'si' || normalizedMessage === 'sí';
            if (wantsToReschedule) {
                // Transition to the start of the scheduling flow
                const services = await getServicesByClinic(clinicId);
                if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await deleteConversationState(clinicId, userPhone);
                } else {
                    const appointmentDetails = { patientId: conversation.patientId, patientName: conversation.patientName, clinicId: clinicId };
                    responseMessage = responses.scheduling.selectService(conversation.patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, conversation.patientId, conversation.patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                }
            } else {
                responseMessage = responses.managing.endFlow;
                await deleteConversationState(clinicId, userPhone);
            }
            break;
        }

        case 'awaiting_reschedule_selection': {
            const choiceIndex = parseInt(userMessage.trim(), 10) - 1;
            const { upcomingAppointments } = conversation.appointmentData;

            if (upcomingAppointments && upcomingAppointments[choiceIndex]) {
                const appointmentToReschedule = upcomingAppointments[choiceIndex];
                await appointmentService.updateAppointmentStatus(appointmentToReschedule.id, 'cancelled_patient');
                
                // Send confirmation and transition to booking flow
                await msg.reply(responses.managing.rescheduleConfirmed(appointmentToReschedule));

                const services = await getServicesByClinic(clinicId);
                if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await deleteConversationState(clinicId, userPhone);
                } else {
                    const appointmentDetails = { patientId: conversation.patientId, patientName: conversation.patientName, clinicId: clinicId };
                    responseMessage = responses.scheduling.selectService(conversation.patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, conversation.patientId, conversation.patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        // --- NEW FAQ/TREATMENT FLOW ---
        case 'awaiting_service_follow_up': {
            const wantsToSchedule = normalizedMessage === 'si' || normalizedMessage === 'sí';
            if (wantsToSchedule) {
                // User wants to schedule, start the booking flow
                const services = await getServicesByClinic(clinicId);
                 if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await deleteConversationState(clinicId, userPhone);
                } else {
                    const appointmentDetails = { patientId: conversation.patientId, patientName: conversation.patientName, clinicId: clinicId };
                    responseMessage = responses.scheduling.selectService(conversation.patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, conversation.patientId, conversation.patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, conversation.patientId, conversation.patientName);
                }
            } else {
                // User asked something else, try to answer with knowledge base
                const kbRef = db.collection('knowledgeBases').doc(clinicId);
                const kbDoc = await kbRef.get();
                const knowledgeBaseContent = kbDoc.exists ? kbDoc.data().content : "";

                if (knowledgeBaseContent) {
                    const faqAnswer = await geminiService.answerFAQ(knowledgeBaseContent, userMessage);
                    // A simple heuristic to check if Gemini found a relevant answer
                    if (!faqAnswer.toLowerCase().includes("no tengo información")) {
                        responseMessage = faqAnswer;
                        await deleteConversationState(clinicId, userPhone); // End flow
                    } else {
                         // Gemini couldn't answer, escalate to agent
                        responseMessage = responses.general.escalateToAgent;
                        botMessageEntry = { sender: 'bot', message: responseMessage };
                        await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, conversation.patientId, conversation.patientName);
                        await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, conversation.patientId, conversation.patientName);
                        await updateChatbotStats(clinicId, { escalations: true });
                    }
                } else {
                    // No knowledge base, escalate immediately
                    responseMessage = responses.general.escalateToAgent;
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, conversation.patientId, conversation.patientName);
                    await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, conversation.patientId, conversation.patientName);
                    await updateChatbotStats(clinicId, { escalations: true });
                }
            }
            break;
        }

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

    