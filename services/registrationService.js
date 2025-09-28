// services/registrationService.js

const { db, Timestamp } = require('../config/firebase');

/**
 * Handles the registration of a new patient via WhatsApp.
 * It checks if a patient with the given phone number already exists for the clinic.
 * If not, it creates a new patient record.
 * @param {string} clinicId - The ID of the clinic.
 * @param {string} phone - The patient's phone number.
 * @param {string} whatsAppName - The patient's WhatsApp name.
 * @returns {Promise<{patientId: string, isNew: boolean}>} An object containing the patient ID and a flag indicating if they are a new patient.
 */
async function handlePatientRegistration(clinicId, phone, whatsAppName) {
    const patientsRef = db.collection('patients');
    
    // 1. Check if patient already exists
    const q = await patientsRef.where('clinicId', '==', clinicId).where('contact.phone', '==', phone).limit(1).get();
    
    if (!q.empty) {
        const existingPatientId = q.docs[0].id;
        return { patientId: existingPatientId, isNew: false };
    }

    // 2. If patient does not exist, create them
    console.log(`Usuario nuevo: ${whatsAppName} (${phone}). Creando registro de paciente...`);
    
    const now = Timestamp.now(); 
    const newPatientData = {
        clinicId: clinicId,
        firstName: whatsAppName || `Usuario ${phone.slice(-4)}`,
        lastName: "",
        dateOfBirth: Timestamp.fromDate(new Date('1900-01-01')), // Placeholder
        contact: { phone: phone, email: '' },
        orthodonticsInfo: { isActive: false },
        createdAt: now,
        updatedAt: now,
        createdBy: 'chatbot-registration',
    };

    try {
        const docRef = await patientsRef.add(newPatientData);
        console.log(`Nuevo paciente creado con ID: ${docRef.id}`);
        return { patientId: docRef.id, isNew: true };
    } catch (error) {
        console.error("Error al crear el nuevo paciente en Firestore:", error);
        // In case of error, we can't proceed, so we return null patientId.
        // The messageHandler will catch this and inform the user.
        return { patientId: null, isNew: false };
    }
}

module.exports = { handlePatientRegistration };
