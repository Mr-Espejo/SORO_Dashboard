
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

    // --- Ensure patient data is consistently available ---
    const patientData = conversation.patientData || {};
    const patientId = conversation.patientId || patientData?.patientId;
    const patientName = conversation.patientName || patientData?.patientName;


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
            
            // Check for valid patientId and patientName
            if (!patientId || !patientName) {
                console.error(`(flowHandler) Critical error: Missing patientId or patientName for user ${userPhone}.`);
                responseMessage = responses.general.error;
                await deleteConversationState(clinicId, userPhone);
                break;
            }

            if (chosenService) {
                currentAppointmentData.service = chosenService.name;
                currentAppointmentData.duration = chosenService.duration || 30;

                // Check if the chosen service matches an active treatment
                if (patientData.activeTreatment?.isActive && patientData.activeTreatment.serviceName === chosenService.name) {
                    const treatmentDoctorId = patientData.activeTreatment.attendingDoctorId;
                    const allDoctors = await appointmentService.getAvailableDoctors(clinicId);
                    const treatmentDoctor = allDoctors.find(d => d.id === treatmentDoctorId);

                    if (treatmentDoctor) {
                        // Auto-select the doctor and go to day selection
                        currentAppointmentData.doctor = treatmentDoctor;
                        const nextDays = getNextAvailableDays(treatmentDoctor);
                        if (nextDays.length === 0) {
                            responseMessage = responses.scheduling.noAvailabilityForDoctor(treatmentDoctor.name);
                            await deleteConversationState(clinicId, userPhone);
                        } else {
                            currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                            responseMessage = responses.scheduling.selectDayForTreatment(currentAppointmentData.service, treatmentDoctor.name, nextDays);
                            
                            // Combine all data for the next state, ensuring patient context is preserved
                            const appointmentDetails = { 
                                ...conversation.appointmentData, 
                                ...currentAppointmentData,
                                // Explicitly carry over patient data
                                patientId: patientId,
                                patientName: patientName,
                                patientData: patientData
                            };
                            
                            botMessageEntry = { sender: 'bot', message: responseMessage };
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, patientId, patientName, appointmentDetails);
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, patientId, patientName, appointmentDetails);
                        }
                    } else {
                        // The doctor assigned to the treatment was not found, proceed normally
                        responseMessage = responses.general.error; // Or a more specific error
                        await deleteConversationState(clinicId, userPhone);
                    }
                } else {
                    // Normal flow: filter doctors by specialty
                    const allDoctors = await appointmentService.getAvailableDoctors(clinicId);
                    const doctors = allDoctors.filter(doctor => 
                        doctor.specialties && doctor.specialties.includes(chosenService.name)
                    );

                    const appointmentDetails = { ...conversation.appointmentData, ...currentAppointmentData, patientData };

                    if (doctors.length === 0) {
                        responseMessage = responses.scheduling.noSpecialistDoctors(chosenService.name);
                        await deleteConversationState(clinicId, userPhone);
                    } else if (doctors.length === 1) {
                        appointmentDetails.doctor = doctors[0];
                        const nextDays = getNextAvailableDays(doctors[0]);
                        if (nextDays.length === 0) {
                            responseMessage = responses.scheduling.noAvailabilityForDoctor(doctors[0].name);
                            await deleteConversationState(clinicId, userPhone);
                        } else {
                            appointmentDetails.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                            responseMessage = responses.scheduling.selectDay(appointmentDetails.service, doctors[0].name, nextDays);
                            botMessageEntry = { sender: 'bot', message: responseMessage };
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, patientId, patientName, appointmentDetails);
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, patientId, patientName, appointmentDetails);
                        }
                    } else {
                        appointmentDetails.availableDoctors = doctors;
                        responseMessage = responses.scheduling.selectDoctor(doctors);
                        botMessageEntry = { sender: 'bot', message: responseMessage };
                        await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', messageEntry, patientId, patientName, appointmentDetails);
                        await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', botMessageEntry, patientId, patientName, appointmentDetails);
                    }
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }
        case 'awaiting_doctor_choice': {
            const choice = parseInt(userMessage.trim(), 10) - 1;
            const availableDoctors = conversation.appointmentData.availableDoctors;
            if (availableDoctors && availableDoctors[choice]) {
                currentAppointmentData.doctor = availableDoctors[choice];
                const nextDays = getNextAvailableDays(availableDoctors[choice]);
                if (nextDays.length === 0) {
                    responseMessage = responses.scheduling.noAvailabilityForDoctor(availableDoctors[choice].name);
                    await deleteConversationState(clinicId, userPhone);
                } else {
                    currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                    responseMessage = responses.scheduling.selectDayWithDoctor(currentAppointmentData.doctor.name, nextDays);
                    const appointmentDetails = { ...conversation.appointmentData, ...currentAppointmentData };
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, patientId, patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, patientId, patientName, appointmentDetails);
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
                const appointmentDetails = { ...conversation.appointmentData, ...currentAppointmentData };
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', messageEntry, patientId, patientName, appointmentDetails);
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', botMessageEntry, patientId, patientName, appointmentDetails);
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
        
            const chosenDate = new Date(conversation.appointmentData.chosenDate);
            const duration = conversation.appointmentData.duration || 30;
            const doctorId = conversation.appointmentData.doctor.id;
        
            const firstAvailableSlot = await findNextAvailableSlots(clinicId, doctorId, chosenDate, duration, timeBlock, 1);
        
            const appointmentDetails = { ...conversation.appointmentData, ...currentAppointmentData };

            if (firstAvailableSlot.length > 0) {
                const finalAppointmentTime = firstAvailableSlot[0];
                appointmentDetails.startDateTime = finalAppointmentTime.toISOString();
                appointmentDetails.endDateTime = new Date(finalAppointmentTime.getTime() + duration * 60 * 1000).toISOString();
        
                responseMessage = responses.scheduling.confirmFinalTime(finalAppointmentTime);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', messageEntry, patientId, patientName, appointmentDetails);
                await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', botMessageEntry, patientId, patientName, appointmentDetails);
            } else {
                const alternativeBlock = timeBlock === 'morning' ? 'afternoon' : 'morning';
                responseMessage = responses.scheduling.noAvailabilityForSlotSuggestingAlternative(timeBlock, alternativeBlock);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', messageEntry, patientId, patientName, appointmentDetails);
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', botMessageEntry, patientId, patientName, appointmentDetails);
            }
            break;
        }
        case 'awaiting_final_confirmation': {
            const userConfirms = normalizedMessage === 'si' || normalizedMessage === 'sí';
            const userRejects = normalizedMessage === 'no';

            if (userConfirms) {
                const bookingData = { ...conversation.appointmentData, patientId, patientName };
                responseMessage = await bookAppointment(clinicId, userPhone, bookingData, templates, clinicProfile);
                await deleteConversationState(clinicId, userPhone);
            } else if (userRejects) {
                const { chosenDate, duration, doctor, startDateTime } = conversation.appointmentData;
                const searchDate = new Date(chosenDate);
                const searchFrom = new Date(startDateTime);
                
                const nextSlots = await findNextAvailableSlots(clinicId, doctor.id, searchDate, duration, 'any', 4, searchFrom);

                if (nextSlots.length > 0) {
                    currentAppointmentData.alternativeSlots = nextSlots.map(d => d.toISOString());
                    responseMessage = responses.scheduling.suggestAlternativeTimes(nextSlots);
                    const appointmentDetails = { ...conversation.appointmentData, ...currentAppointmentData };
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_alternative_time_choice', messageEntry, patientId, patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_alternative_time_choice', botMessageEntry, patientId, patientName, appointmentDetails);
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
                
                const bookingData = { ...conversation.appointmentData, ...currentAppointmentData, patientId, patientName };
                responseMessage = await bookAppointment(clinicId, userPhone, bookingData, templates, clinicProfile);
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
            const appointmentDetails = { ...conversation.appointmentData };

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
                await updateConversationState(clinicId, userPhone, 'awaiting_cancellation_choice', messageEntry, patientId, patientName, appointmentDetails);
                await updateConversationState(clinicId, userPhone, 'awaiting_cancellation_choice', botMessageEntry, patientId, patientName, appointmentDetails);
            } else if (choice === '3') { // Reprogramar
                responseMessage = responses.managing.selectAppointmentToReschedule(upcomingAppointments);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_selection', messageEntry, patientId, patientName, appointmentDetails);
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_selection', botMessageEntry, patientId, patientName, appointmentDetails);
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        case 'awaiting_cancellation_choice': {
            const choiceIndex = parseInt(userMessage.trim(), 10) - 1;
            const { upcomingAppointments } = conversation.appointmentData;
            const appointmentDetails = { ...conversation.appointmentData };

            if (upcomingAppointments && upcomingAppointments[choiceIndex]) {
                const appointmentToCancel = upcomingAppointments[choiceIndex];
                await appointmentService.updateAppointmentStatus(appointmentToCancel.id, 'cancelled_patient');
                
                // Send confirmation and then ask to reschedule
                const confirmationMsg = responses.managing.cancellationConfirmed(appointmentToCancel);
                await msg.reply(confirmationMsg);
                
                responseMessage = responses.managing.askToReschedule;
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_choice', messageEntry, patientId, patientName, appointmentDetails);
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_choice', botMessageEntry, patientId, patientName, appointmentDetails);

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
                    const appointmentDetails = { patientId: patientId, patientName: patientName, clinicId: clinicId, patientData: patientData };
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails);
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
                    const appointmentDetails = { patientId: patientId, patientName: patientName, clinicId: clinicId, patientData: patientData };
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        // --- NEW FAQ/TREATMENT FLOW ---
        case 'awaiting_service_follow_up': {
            const wantsToSchedule = normalizedMessage === 'si' || normalizedMessage === 'sí';
            const appointmentDetails = { ...conversation.appointmentData };

            if (wantsToSchedule) {
                // User wants to schedule, start the booking flow
                const services = await getServicesByClinic(clinicId);
                 if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await deleteConversationState(clinicId, userPhone);
                } else {
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails);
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
                        await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, patientId, patientName, appointmentDetails);
                        await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, patientId, patientName, appointmentDetails);
                        await updateChatbotStats(clinicId, { escalations: true });
                    }
                } else {
                    // No knowledge base, escalate immediately
                    responseMessage = responses.general.escalateToAgent;
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, patientId, patientName, appointmentDetails);
                    await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, patientId, patientName, appointmentDetails);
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
    
    

    

    
