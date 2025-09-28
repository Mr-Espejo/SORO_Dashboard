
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


module.exports = {
    getNextAvailableDays,
    bookAppointment
};

    