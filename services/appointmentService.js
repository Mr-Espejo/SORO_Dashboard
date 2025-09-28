
const { db, Timestamp } = require('../config/firebase');

/**
 * Obtiene la lista de doctores activos de la colección 'users' para una clínica.
 * Un doctor es un usuario con staffInfo.isDoctor = true.
 */
async function getAvailableDoctors(clinicId) {
    const usersRef = db.collection('users');
    const snapshot = await usersRef
        .where('clinicId', '==', clinicId)
        .where('staffInfo.isDoctor', '==', true)
        .get();

    if (snapshot.empty) {
        console.log(`(appointmentService) No se encontraron doctores para la clínica ${clinicId}`);
        return [];
    }

    const doctors = [];
    snapshot.forEach(doc => {
        const data = doc.data();
        doctors.push({
            id: doc.id,
            name: data.displayName || 'Doctor sin nombre',
            specialty: data.staffInfo.specialty || 'General',
        });
    });
    return doctors;
}

/**
 * Verifica si un doctor tiene disponibilidad en un horario específico.
 * Compara el horario deseado con las citas ya existentes para ese doctor.
 */
async function checkAvailability(clinicId, doctorId, desiredDateTime) {
    const appointmentsRef = db.collection('appointments');
    const desiredTime = Timestamp.fromDate(desiredDateTime);

    // Creamos un rango de 1 hora para la cita deseada
    const oneHourLater = new Date(desiredDateTime.getTime() + 60 * 60 * 1000);

    const snapshot = await appointmentsRef
        .where('clinicId', '==', clinicId)
        .where('staffId', '==', doctorId)
        .where('startDateTime', '<', Timestamp.fromDate(oneHourLater))
        .where('endDateTime', '>', desiredTime)
        .limit(1)
        .get();

    // Si la consulta devuelve algún documento, significa que hay un conflicto.
    // Por lo tanto, no está disponible.
    return snapshot.empty;
}

/**
 * Crea un nuevo documento de cita en Firestore.
 */
async function createAppointment(clinicId, details) {
    const appointmentsRef = db.collection('appointments');
    const now = Timestamp.now();

    const newAppointmentData = {
        clinicId: clinicId,
        patientId: details.patientId,
        patientName: details.patientName,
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
    
    // Formatear fecha para el mensaje de confirmación
    const formattedDateTime = details.startDateTime.toLocaleString('es-CO', {
        dateStyle: 'full',
        timeStyle: 'short',
    });

    return {
        id: docRef.id,
        ...newAppointmentData,
        formattedDateTime: formattedDateTime
    };
}


module.exports = {
    getAvailableDoctors,
    checkAvailability,
    createAppointment
};
