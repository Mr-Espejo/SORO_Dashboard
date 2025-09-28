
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
        // Incluir el objeto completo de workingHours
        doctors.push({
            id: doc.id,
            name: data.name || 'Doctor sin nombre',
            specialty: data.specialty || 'General',
            workingHours: data.workingHours, // <-- AÑADIDO
        });
    });
    return doctors;
}

/**
 * Verifica si un doctor tiene disponibilidad en un horario específico.
 * Compara el horario deseado con las citas ya existentes para ese doctor.
 */
async function checkAvailability(clinicId, doctorId, desiredDateTime) {
    // Validar que desiredDateTime sea un objeto Date válido
    if (!(desiredDateTime instanceof Date) || isNaN(desiredDateTime)) {
        console.error('(appointmentService) checkAvailability: desiredDateTime no es una fecha válida.', desiredDateTime);
        return false; // No está disponible si la fecha es inválida
    }

    const appointmentsRef = db.collection('appointments');
    const desiredTime = Timestamp.fromDate(desiredDateTime);

    // Creamos un rango de 1 hora para la cita deseada. Esto es un fallback, la duración real se usa en la creación.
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

    