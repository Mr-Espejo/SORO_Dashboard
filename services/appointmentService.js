
const { db, Timestamp } = require('../config/firebase');

/**
 * Obtiene la lista de doctores activos de la colección 'doctors' para una clínica.
 */
async function getAvailableDoctors(clinicId) {
    const doctorsRef = db.collection('doctors');
    const snapshot = await doctorsRef
        .where('clinicId', '==', clinicId)
        .get();

    if (snapshot.empty) {
        console.log(`(appointmentService) No se encontraron doctores para la clínica ${clinicId}`);
        return [];
    }

    const doctors = [];
    snapshot.forEach(doc => {
        const data = doc.data();
        // Incluir el objeto completo de workingHours y specialties
        doctors.push({
            id: doc.id,
            name: data.name || 'Doctor sin nombre',
            specialties: data.specialties || [],
            workingHours: data.workingHours,
        });
    });
    return doctors;
}

/**
 * Verifica si un doctor tiene disponibilidad en un horario específico.
 * Compara el horario deseado con las citas ya existentes para ese doctor.
 * @param {string} clinicId - El ID de la clínica.
 * @param {string} doctorId - El ID del doctor.
 * @param {Date} desiredStartDateTime - El inicio del horario deseado.
 * @param {Date} desiredEndDateTime - El fin del horario deseado.
 */
async function checkAvailability(clinicId, doctorId, desiredStartDateTime, desiredEndDateTime) {
    // Validar que las fechas sean válidas
    if (!(desiredStartDateTime instanceof Date) || isNaN(desiredStartDateTime) || !(desiredEndDateTime instanceof Date) || isNaN(desiredEndDateTime)) {
        console.error('(appointmentService) checkAvailability: una o ambas fechas no son válidas.', { start: desiredStartDateTime, end: desiredEndDateTime });
        return false;
    }

    const appointmentsRef = db.collection('appointments');
    
    const snapshot = await appointmentsRef
        .where('clinicId', '==', clinicId)
        .where('staffId', '==', doctorId)
        .get();
        
    const conflictingAppointments = snapshot.docs.filter(doc => {
        const docData = doc.data();
        const existingStart = docData.startDateTime.toDate();
        const existingEnd = docData.endDateTime.toDate();

        return desiredStartDateTime < existingEnd && desiredEndDateTime > existingStart;
    });

    return conflictingAppointments.length === 0;
}

/**
 * Crea un nuevo documento de cita en Firestore.
 */
async function createAppointment(clinicId, details) {
    // Robust validation to ensure dates are valid Date objects.
    if (!(details.startDateTime instanceof Date) || isNaN(details.startDateTime.getTime()) || !(details.endDateTime instanceof Date) || isNaN(details.endDateTime.getTime())) {
        console.error('(appointmentService) createAppointment: Fechas inválidas recibidas.', details);
        throw new Error("No se pudo crear la cita debido a fechas inválidas.");
    }
    
    const appointmentsRef = db.collection('appointments');
    const now = Timestamp.now();

    const newAppointmentData = {
        clinicId: clinicId,
        patientId: details.patientId,
        patientName: details.patientName,
        patientPhone: details.patientPhone, // Guardar el teléfono para búsquedas
        staffId: details.staffId,
        staffName: details.staffName,
        service: details.service,
        startDateTime: Timestamp.fromDate(details.startDateTime),
        endDateTime: Timestamp.fromDate(details.endDateTime),
        status: 'scheduled',
        notes: 'Agendado por SORO™ Bot',
        createdBy: 'chatbot-booking',
        createdAt: now,
        updatedAt: now,
    };

    const docRef = await appointmentsRef.add(newAppointmentData);
    
    return {
        id: docRef.id,
        ...newAppointmentData,
    };
}


/**
 * Retrieves upcoming appointments for a specific patient based on their Patient ID.
 * @param {string} clinicId - The ID of the clinic.
 * @param {string} patientId - The patient's Firestore document ID.
 */
async function getUpcomingAppointmentsByPatientId(clinicId, patientId) {
    const appointmentsRef = db.collection('appointments');
    const now = new Date();
    
    const snapshot = await appointmentsRef
        .where('clinicId', '==', clinicId)
        .where('patientId', '==', patientId)
        .get();
        
    if (snapshot.empty) {
        return [];
    }
    
    const allAppointments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    // Filter for appointments that are in the future and are not in a final state.
    const inactiveStatuses = ['cancelled_patient', 'cancelled_clinic', 'completed', 'no_show'];
    const upcoming = allAppointments.filter(apt => {
        const isUpcoming = apt.startDateTime.toDate() >= now;
        const isActive = !inactiveStatuses.includes(apt.status);
        return isUpcoming && isActive;
    });
    
    // Sort by date
    upcoming.sort((a, b) => a.startDateTime.toDate() - b.startDateTime.toDate());
    
    return upcoming;
}

/**
 * Updates the status of a specific appointment.
 * @param {string} appointmentId - The ID of the appointment to update.
 * @param {string} status - The new status.
 */
async function updateAppointmentStatus(appointmentId, status) {
    const appointmentRef = db.collection('appointments').doc(appointmentId);
    await appointmentRef.update({
        status: status,
        updatedAt: Timestamp.now()
    });
}


module.exports = {
    getAvailableDoctors,
    checkAvailability,
    createAppointment,
    getUpcomingAppointmentsByPatientId,
    updateAppointmentStatus,
};

    