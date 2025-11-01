
const appointmentService = require('../services/appointmentService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const responses = require('../utils/responses');
const { db } = require('../config/firebase');


/**
 * Calculates the week of the month for a given date.
 * Handles the 5th week and last week of the month correctly.
 * @param {Date} date The date to check.
 * @returns {number} The week number (1-5). Returns 5 for the last week if it's the 5th or more.
 */
function getWeekOfMonth(date) {
    const d = new Date(date);
    const firstDayOfMonth = new Date(d.getFullYear(), d.getMonth(), 1).getDay();
    const dayOfMonth = d.getDate();
    return Math.ceil((dayOfMonth + firstDayOfMonth) / 7);
}

/**
 * Gets the next available working days for a doctor, considering weekly and monthly recurrence.
 * @param {object} doctor - The doctor object with their workingHours.
 * @returns {Array<{label: string, date: Date}>} A list of available days.
 */
function getNextAvailableDays(doctor) {
    if (!doctor.workingHours) return [];
    
    const availableDays = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0); // Start check from today

    const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayNamesSpanish = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

    // Search up to 60 days in the future to find up to 5 available days
    for (let i = 0; i < 60 && availableDays.length < 5; i++) {
        const nextDay = new Date(today);
        nextDay.setDate(today.getDate() + i);
        
        const dayIndex = nextDay.getDay();
        const dayKey = dayNames[dayIndex];
        const daySettings = doctor.workingHours[dayKey];

        if (daySettings && daySettings.active && daySettings.slots && daySettings.slots.length > 0) {
            const recurrence = daySettings.recurrence;
            let isValidDay = false;

            if (!recurrence || recurrence.type === 'weekly') {
                isValidDay = true;
            } else if (recurrence.type === 'monthly' && recurrence.weeksOfMonth && recurrence.weeksOfMonth.length > 0) {
                const weekOfMonth = getWeekOfMonth(nextDay);
                
                // Check for the "last week" case
                const lastDayOfMonth = new Date(nextDay.getFullYear(), nextDay.getMonth() + 1, 0);
                const isLastWeekOfMonth = nextDay.getDate() > lastDayOfMonth.getDate() - 7;
                
                if (recurrence.weeksOfMonth.includes(weekOfMonth) || (recurrence.weeksOfMonth.includes(-1) && isLastWeekOfMonth)) {
                    isValidDay = true;
                }
            }

            if (isValidDay) {
                let dayLabel = dayNamesSpanish[dayIndex];
                if (i === 0) dayLabel = 'Hoy';
                else if (i === 1) dayLabel = 'Mañana';
                else dayLabel = nextDay.toLocaleDateString('es-CO', { weekday: 'long' });

                availableDays.push({ 
                    label: `${dayLabel} (${nextDay.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })})`, 
                    date: nextDay 
                });
            }
        }
    }
    return availableDays;
}


async function bookAppointment(clinicId, userPhone, appointmentData, templates, clinicProfile) {
    // Ensure that startDateTime and endDateTime are Date objects before passing them
    const startDateTime = new Date(appointmentData.startDateTime);
    const endDateTime = new Date(appointmentData.endDateTime);

    const appointmentDetails = {
        patientId: appointmentData.patientId,
        patientName: appointmentData.patientName,
        patientPhone: userPhone,
        staffId: appointmentData.doctor.id,
        staffName: appointmentData.doctor.name,
        service: appointmentData.service,
        startDateTime: startDateTime,
        endDateTime: endDateTime,
    };

    const createdAppointment = await appointmentService.createAppointment(clinicId, appointmentDetails);
    
    // After successful booking, update the patient's waiting status to false
    const patientRef = db.collection('patients').doc(appointmentData.patientId);
    await patientRef.update({ isWaiting: false });
    
    const responseMessage = responses.scheduling.confirmation(
        templates,
        appointmentData.patientName,
        appointmentData.service,
        clinicProfile.name,
        appointmentData.doctor.name,
        createdAppointment.startDateTime.toDate()
    );

    await updateChatbotStats(clinicId, { appointmentsScheduled: true });
    return responseMessage;
}


async function findNextAvailableSlots(clinicId, doctorId, date, duration, timeBlock, limit = 1, startAfter = null) {
    const availableSlots = [];
    const baseDate = new Date(date);
    
    let searchStartHour = 9; // 9 AM
    let searchEndHour = 18;  // 6 PM (appointment can start at 17:59 at the latest)

    if (timeBlock === 'morning') {
        searchEndHour = 12;
    } else if (timeBlock === 'afternoon') {
        searchStartHour = 14;
    }

    const currentSlot = startAfter ? new Date(startAfter) : new Date(baseDate);
    if (!startAfter) {
         currentSlot.setHours(searchStartHour, 0, 0, 0);
    } else {
        // Start searching 15 mins after the previously proposed slot
        currentSlot.setMinutes(currentSlot.getMinutes() + 15);
    }

    while (availableSlots.length < limit) {
        const currentHour = currentSlot.getHours();
        if (currentHour >= searchEndHour) {
            break; // End of search window
        }

        const endSlot = new Date(currentSlot.getTime() + duration * 60 * 1000);

        // Check if the proposed slot is within the valid range for the time block
        if (timeBlock === 'morning' && endSlot.getHours() >= 12 && endSlot.getMinutes() > 0) {
            currentSlot.setMinutes(currentSlot.getMinutes() + 15);
            continue;
        }
        if (timeBlock === 'afternoon' && endSlot.getHours() >= 18 && endSlot.getMinutes() > 0) {
            break;
        }

        const isAvailable = await appointmentService.checkAvailability(clinicId, doctorId, currentSlot, endSlot);
        if (isAvailable) {
            availableSlots.push(new Date(currentSlot));
        }

        currentSlot.setMinutes(currentSlot.getMinutes() + 15);
    }
    return availableSlots;
}



module.exports = {
    getNextAvailableDays,
    bookAppointment,
    findNextAvailableSlots,
};
