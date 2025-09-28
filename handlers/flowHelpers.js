
const appointmentService = require('../services/appointmentService');
const { updateChatbotStats } = require('../utils/statsUpdater');
const responses = require('../utils/responses');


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
