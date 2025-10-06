
const { db, Timestamp } = require('../config/firebase');
const { getClinicProfile, getMessageTemplates } = require('../utils/templateHelper');

const tasksLastRun = new Map();
const TASK_COOLDOWN_HOURS = 23; // Evita que la tarea se ejecute más de una vez al día.

/**
 * Función principal que se ejecuta periódicamente para gestionar tareas programadas.
 * @param {string} clinicId
 */
async function runScheduledTasks(clinicId) {
    console.log(`(cronTasks) Verificando si se deben ejecutar tareas para la clínica ${clinicId}...`);

    const now = new Date();
    const lastRun = tasksLastRun.get(clinicId);

    // --- TEMPORALMENTE DESHABILITADO PARA PRUEBAS ---
    
    if (lastRun && (now - lastRun) < TASK_COOLDOWN_HOURS * 60 * 60 * 1000) {
        console.log(`(cronTasks) Las tareas para la clínica ${clinicId} ya se ejecutaron hoy. Omitiendo.`);
        return;
    }
    
    if (now.getHours() !== 9) {
        console.log(`(cronTasks) No es la hora de ejecución para la clínica ${clinicId} (solo a las 9 AM).`);
        return;
    }
    

    console.log(`(cronTasks) Es hora de ejecutar las tareas para ${clinicId}.`);
    
    try {
        const clinicProfile = await getClinicProfile(clinicId);
        const templates = await getMessageTemplates(clinicId);

        if (!clinicProfile || !templates) {
            console.error(`(cronTasks) No se pudo obtener el perfil o las plantillas para la clínica ${clinicId}.`);
            return;
        }

        await processAppointmentReminders(clinicId, clinicProfile, templates);
        await processReviewRequests(clinicId, clinicProfile, templates);

        tasksLastRun.set(clinicId, now);
        console.log(`(cronTasks) Tareas para ${clinicId} completadas.`);

    } catch (error) {
        console.error(`(cronTasks) Error ejecutando tareas programadas para ${clinicId}:`, error);
    }
}

/**
 * Procesa los recordatorios de citas para el día siguiente.
 * @param {string} clinicId
 * @param {object} clinicProfile
 * @param {object} templates
 */
async function processAppointmentReminders(clinicId, clinicProfile, templates) {
    if (!clinicProfile.automations?.remindersEnabled || !templates.reminder) {
        console.log(`(cronTasks) Recordatorios deshabilitados para ${clinicId}.`);
        return;
    }

    const today = new Date();
    const tomorrowStart = new Date(today);
    tomorrowStart.setDate(today.getDate() + 1);
    tomorrowStart.setHours(0, 0, 0, 0);

    const tomorrowEnd = new Date(tomorrowStart);
    tomorrowEnd.setHours(23, 59, 59, 999);

    const appointmentsRef = db.collection('appointments');
    const snapshot = await appointmentsRef
        .where('clinicId', '==', clinicId)
        .where('startDateTime', '>=', Timestamp.fromDate(tomorrowStart))
        .where('startDateTime', '<=', Timestamp.fromDate(tomorrowEnd))
        .where('status', 'in', ['scheduled', 'confirmed'])
        .get();

    if (snapshot.empty) {
        console.log(`(cronTasks) No hay citas para recordar mañana en la clínica ${clinicId}.`);
        return;
    }
    
    console.log(`(cronTasks) Se encontraron ${snapshot.size} citas para recordar en ${clinicId}.`);

    const batch = db.batch();
    const outgoingMessagesRef = db.collection('outgoingMessages');
    
    // Usamos un for...of para poder usar await dentro del bucle
    for (const doc of snapshot.docs) {
        const appointment = doc.data();
        let patientPhone = appointment.patientPhone;

        // Si no hay teléfono en la cita, búscalo en el perfil del paciente.
        if (!patientPhone && appointment.patientId) {
            const patientRef = db.collection('patients').doc(appointment.patientId);
            const patientDoc = await patientRef.get();
            if (patientDoc.exists && patientDoc.data().clinicId === clinicId) {
                patientPhone = patientDoc.data().contact?.phone;
            }
        }
        
        if (!patientPhone) {
            console.warn(`(cronTasks) [WARN] Cita ID ${doc.id} no tiene número de teléfono. Omitiendo recordatorio.`);
            continue; // Saltar esta cita y continuar con la siguiente
        }

        const appointmentDate = appointment.startDateTime.toDate();
        const messageContent = templates.reminder
            .replace('{paciente}', appointment.patientName)
            .replace('{servicio}', appointment.service)
            .replace('{clinica}', clinicProfile.name)
            .replace('{doctor}', appointment.staffName)
            .replace('{fecha}', appointmentDate.toLocaleDateString('es-CO', { dateStyle: 'full' }))
            .replace('{hora}', appointmentDate.toLocaleTimeString('es-CO', { timeStyle: 'short' }));
        
        const newMessageRef = outgoingMessagesRef.doc();
        batch.set(newMessageRef, {
            clinicId,
            patientId: appointment.patientId,
            patientName: appointment.patientName,
            patientPhone: patientPhone,
            message: messageContent,
            type: 'reminder',
            status: 'pending',
            createdAt: Timestamp.now(),
            appointmentId: doc.id,
        });
    }

    await batch.commit();
}

/**
 * Procesa las solicitudes de reseña para citas del día anterior.
 * @param {string} clinicId
 * @param {object} clinicProfile
 * @param {object} templates
 */
async function processReviewRequests(clinicId, clinicProfile, templates) {
    if (!clinicProfile.automations?.reviewsEnabled || !templates.review || !clinicProfile.automations.googleReviewLink) {
        console.log(`(cronTasks) Solicitudes de reseña deshabilitadas para ${clinicId}.`);
        return;
    }

    const today = new Date();
    const yesterdayStart = new Date(today);
    yesterdayStart.setDate(today.getDate() - 1);
    yesterdayStart.setHours(0, 0, 0, 0);

    const yesterdayEnd = new Date(yesterdayStart);
    yesterdayEnd.setHours(23, 59, 59, 999);

    const appointmentsRef = db.collection('appointments');
    const snapshot = await appointmentsRef
        .where('clinicId', '==', clinicId)
        .where('startDateTime', '>=', Timestamp.fromDate(yesterdayStart))
        .where('startDateTime', '<=', Timestamp.fromDate(yesterdayEnd))
        .where('status', '==', 'completed')
        .get();

    if (snapshot.empty) {
        console.log(`(cronTasks) No hay citas completadas ayer para solicitar reseña en ${clinicId}.`);
        return;
    }
    
    console.log(`(cronTasks) Se encontraron ${snapshot.size} citas para solicitar reseña en ${clinicId}.`);

    const batch = db.batch();
    const outgoingMessagesRef = db.collection('outgoingMessages');

    for (const doc of snapshot.docs) {
        const appointment = doc.data();
        let patientPhone = appointment.patientPhone;

        // Si no hay teléfono en la cita, búscalo en el perfil del paciente.
        if (!patientPhone && appointment.patientId) {
            const patientRef = db.collection('patients').doc(appointment.patientId);
            const patientDoc = await patientRef.get();
            if (patientDoc.exists && patientDoc.data().clinicId === clinicId) {
                patientPhone = patientDoc.data().contact?.phone;
            }
        }

        if (!patientPhone) {
            console.warn(`(cronTasks) [WARN] Cita ID ${doc.id} no tiene número de teléfono. Omitiendo solicitud de reseña.`);
            continue; // Saltar esta cita
        }

        const messageContent = templates.review
            .replace('{paciente}', appointment.patientName)
            .replace('{clinica}', clinicProfile.name)
            .replace('{enlace_reseña}', clinicProfile.automations.googleReviewLink);

        const newMessageRef = outgoingMessagesRef.doc();
        batch.set(newMessageRef, {
            clinicId,
            patientPhone: patientPhone,
            message: messageContent,
            type: 'review_request',
            status: 'pending',
            createdAt: Timestamp.now(),
            appointmentId: doc.id,
        });
    }

    await batch.commit();
}

module.exports = { runScheduledTasks };
