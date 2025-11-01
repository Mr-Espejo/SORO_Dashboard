
const { db } = require('../config/firebase');
const geminiService = require('../services/geminiService');
const appointmentService = require('../services/appointmentService');
const { getServicesByClinic } = require('../services/firestoreService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const { getConversationState, updateConversationState } = require('../services/conversationService');
const responses = require('../utils/responses');
const { getNextAvailableDays, bookAppointment, findNextAvailableSlots } = require('./flowHelpers');

async function handleConversationFlow(clinicId, msg, normalizedMessage, conversation, templates, clinicProfile) {
    let responseMessage = "";
    let currentAppointmentData = conversation.appointmentData || {};
    const state = conversation.state;
    const userMessage = msg.body;
    const userPhone = msg.from.split('@')[0];

    const messageEntry = { sender: 'user', message: userMessage };
    let botMessageEntry = null;

    // --- REFORZADO: Asegurar que patientData, patientId y patientName siempre estén disponibles ---
    const patientData = conversation.patientData || {};
    const patientId = conversation.patientId || patientData.id;
    const patientName = conversation.patientName || patientData.firstName;


    switch (state) {
        case 'awaiting_waiting_list_response': {
            if (normalizedMessage === '1') {
                const services = await getServicesByClinic(clinicId);
                if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                } else {
                    const appointmentDetails = { };
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                }
            } else {
                responseMessage = responses.general.unrecognized;
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
            }
            break;
        }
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

            if (!patientId || !patientName) {
                console.error(`(flowHandler) Critical error: Missing patientId or patientName for user ${userPhone}.`);
                responseMessage = responses.general.error;
                await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                break;
            }

            if (chosenService) {
                currentAppointmentData.service = chosenService.name;
                currentAppointmentData.duration = chosenService.duration || 30;

                const hasActiveTreatment = patientData.activeTreatment?.isActive;
                const treatmentServiceName = patientData.activeTreatment?.serviceName;
                
                const isMatchingTreatment = hasActiveTreatment && treatmentServiceName === chosenService.name;

                if (isMatchingTreatment) {
                    const treatmentDoctorId = patientData.activeTreatment.attendingDoctorId;
                    const allDoctors = await appointmentService.getAvailableDoctors(clinicId);
                    const treatmentDoctor = allDoctors.find(d => d.id === treatmentDoctorId);

                    if (treatmentDoctor) {
                        currentAppointmentData.doctor = treatmentDoctor;
                        const nextDays = getNextAvailableDays(treatmentDoctor);

                        if (nextDays.length === 0) {
                            responseMessage = responses.scheduling.noAvailabilityForDoctor(treatmentDoctor.name);
                            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                        } else {
                            currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                            responseMessage = responses.scheduling.selectDayForTreatment(currentAppointmentData.service, treatmentDoctor.name, nextDays);
                            
                            const appointmentDetails = { ...currentAppointmentData };
                            
                            botMessageEntry = { sender: 'bot', message: responseMessage };
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                        }
                    } else {
                        responseMessage = `Tu especialista asignado para el tratamiento de *${chosenService.name}* no se encuentra disponible. Por favor, contacta a la clínica.`;
                        await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                    }
                } else {
                    const allDoctors = await appointmentService.getAvailableDoctors(clinicId);
                    const doctors = allDoctors.filter(doctor => 
                        doctor.specialties && doctor.specialties.includes(chosenService.name)
                    );

                    const appointmentDetails = { ...currentAppointmentData };

                    if (doctors.length === 0) {
                        responseMessage = responses.scheduling.noSpecialistDoctors(chosenService.name);
                        await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                    } else if (doctors.length === 1) {
                        appointmentDetails.doctor = doctors[0];
                        const nextDays = getNextAvailableDays(doctors[0]);
                        if (nextDays.length === 0) {
                            responseMessage = responses.scheduling.noAvailabilityForDoctor(doctors[0].name);
                            await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                        } else {
                            appointmentDetails.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                            responseMessage = responses.scheduling.selectDay(appointmentDetails.service, doctors[0].name, nextDays);
                            botMessageEntry = { sender: 'bot', message: responseMessage };
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                            await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                        }
                    } else {
                        appointmentDetails.availableDoctors = doctors;
                        responseMessage = responses.scheduling.selectDoctor(doctors);
                        botMessageEntry = { sender: 'bot', message: responseMessage };
                        await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                        await updateConversationState(clinicId, userPhone, 'awaiting_doctor_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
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
                    await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                } else {
                    currentAppointmentData.availableDays = nextDays.map(d => ({ label: d.label, date: d.date.toISOString() }));
                    responseMessage = responses.scheduling.selectDayWithDoctor(currentAppointmentData.doctor.name, nextDays);
                    const appointmentDetails = { ...conversation.appointmentData, ...currentAppointmentData };
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_day_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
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
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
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
                await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', messageEntry, patientId, patientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_final_confirmation', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
            } else {
                const alternativeBlock = timeBlock === 'morning' ? 'afternoon' : 'morning';
                responseMessage = responses.scheduling.noAvailabilityForSlotSuggestingAlternative(timeBlock, alternativeBlock);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_time_slot_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
            }
            break;
        }
        case 'awaiting_final_confirmation': {
            const userConfirms = normalizedMessage === 'si' || normalizedMessage === 'sí';
            const userRejects = normalizedMessage === 'no';

            if (userConfirms) {
                const bookingData = { ...conversation.appointmentData, patientId, patientName };
                responseMessage = await bookAppointment(clinicId, userPhone, bookingData, templates, clinicProfile);
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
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
                    await updateConversationState(clinicId, userPhone, 'awaiting_alternative_time_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_alternative_time_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                } else {
                    responseMessage = responses.scheduling.noMoreSlots;
                    await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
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
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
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
                const safeAppointments = upcomingAppointments.map(apt => ({
                    ...apt,
                    staffName: apt.staffName || "No asignado"
                }));
                responseMessage = responses.managing.showAppointments(safeAppointments);
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
            } else if (choice === '2') { // Cancelar
                responseMessage = responses.managing.selectAppointmentToCancel(upcomingAppointments);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_cancellation_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_cancellation_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
            } else if (choice === '3') { // Reprogramar
                responseMessage = responses.managing.selectAppointmentToReschedule(upcomingAppointments);
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_selection', messageEntry, patientId, patientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_selection', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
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
                
                const confirmationMsg = responses.managing.cancellationConfirmed(appointmentToCancel);
                await msg.reply(confirmationMsg);
                
                responseMessage = responses.managing.askToReschedule;
                botMessageEntry = { sender: 'bot', message: responseMessage };
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                await updateConversationState(clinicId, userPhone, 'awaiting_reschedule_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);

            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        case 'awaiting_reschedule_choice': {
            const wantsToReschedule = normalizedMessage === 'si' || normalizedMessage === 'sí';
            if (wantsToReschedule) {
                const services = await getServicesByClinic(clinicId);
                if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                } else {
                    const appointmentDetails = { };
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                }
            } else {
                responseMessage = responses.managing.endFlow;
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
            }
            break;
        }

        case 'awaiting_reschedule_selection': {
            const choiceIndex = parseInt(userMessage.trim(), 10) - 1;
            const { upcomingAppointments } = conversation.appointmentData;

            if (upcomingAppointments && upcomingAppointments[choiceIndex]) {
                const appointmentToReschedule = upcomingAppointments[choiceIndex];
                await appointmentService.updateAppointmentStatus(appointmentToReschedule.id, 'cancelled_patient');
                
                await msg.reply(responses.managing.rescheduleConfirmed(appointmentToReschedule));

                const services = await getServicesByClinic(clinicId);
                if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                } else {
                    const appointmentDetails = { };
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                }
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        case 'awaiting_service_follow_up': {
            const wantsToSchedule = normalizedMessage === 'si' || normalizedMessage === 'sí';
            const appointmentDetails = { ...conversation.appointmentData };

            if (wantsToSchedule) {
                const services = await getServicesByClinic(clinicId);
                 if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                } else {
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                }
            } else {
                const kbRef = db.collection('knowledgeBases').doc(clinicId);
                const kbDoc = await kbRef.get();
                const knowledgeBaseContent = kbDoc.exists ? kbDoc.data().content : "";

                if (knowledgeBaseContent) {
                    const faqAnswer = await geminiService.answerFAQ(knowledgeBaseContent, userMessage);
                    if (!faqAnswer.toLowerCase().includes("no tengo información")) {
                        responseMessage = faqAnswer;
                        await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
                    } else {
                        responseMessage = responses.general.escalateToAgent;
                        botMessageEntry = { sender: 'bot', message: responseMessage };
                        await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, patientId, patientName, appointmentDetails, patientData);
                        await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                        await updateChatbotStats(clinicId, { escalations: true });
                    }
                } else {
                    responseMessage = responses.general.escalateToAgent;
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_agent', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_agent', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateChatbotStats(clinicId, { escalations: true });
                }
            }
            break;
        }

        case 'awaiting_reminder_confirmation': {
            const choice = userMessage.trim();
            const { appointmentId } = conversation.appointmentData;
            
            if (choice === '1') {
                await appointmentService.updateAppointmentStatus(appointmentId, 'confirmed');
                responseMessage = responses.managing.reminderConfirmed;
                await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
            } else if (choice === '2') {
                await appointmentService.updateAppointmentStatus(appointmentId, 'cancelled_patient');
                await msg.reply(responses.managing.reminderStartReschedule);
                
                // Iniciar flujo de agendamiento
                const services = await getServicesByClinic(clinicId);
                if (!services || services.length === 0) {
                    responseMessage = responses.scheduling.noServices;
                    await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                } else {
                    const appointmentDetails = {};
                    responseMessage = responses.scheduling.selectService(patientName, services);
                    botMessageEntry = { sender: 'bot', message: responseMessage };
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', messageEntry, patientId, patientName, appointmentDetails, patientData);
                    await updateConversationState(clinicId, userPhone, 'awaiting_service_choice', botMessageEntry, patientId, patientName, appointmentDetails, patientData);
                }
            } else if (choice === '3') {
                 responseMessage = responses.commands.menu(clinicProfile.name);
                 await updateConversationState(clinicId, userPhone, 'idle', messageEntry, patientId, patientName, {}, patientData);
                 botMessageEntry = { sender: 'bot', message: responseMessage };
                 await updateConversationState(clinicId, userPhone, 'idle', botMessageEntry, patientId, patientName, {}, patientData);
            } else {
                responseMessage = responses.general.invalidOption;
            }
            break;
        }

        default:
             responseMessage = responses.general.error;
             await updateConversationState(clinicId, userPhone, 'idle', { sender: 'bot', message: responseMessage }, patientId, patientName, {}, patientData);
             break;
    }

    if (responseMessage) {
        await msg.reply(responseMessage);
    }
}

module.exports = { handleConversationFlow };
