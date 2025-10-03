
// services/registrationService.js

const { db, Timestamp } = require('../config/firebase');

/**
 * Handles the registration of a new patient via WhatsApp.
 * It checks if a patient with the given phone number already exists for the clinic.
 * If not, it creates a new patient record.
 * @param {string} clinicId - The ID of the clinic.
 * @param {string} phone - The patient's phone number.
 * @param {string} whatsAppName - The patient's WhatsApp name.
 * @returns {Promise<{patientId: string | null, patientName: string | null, patientData: object | null, isNew: boolean}>} An object containing the patient ID, name, full data, and a flag indicating if they are a new patient.
 */
async function handlePatientRegistration(clinicId, phone, whatsAppName) {
    const patientsRef = db.collection('patients');
    
    // 1. Check if patient already exists for the specific clinic
    const q = await patientsRef
        .where('clinicId', '==', clinicId)
        .where('contact.phone', '==', phone)
        .limit(1)
        .get();
    
    if (!q.empty) {
        const existingPatientDoc = q.docs[0];
        const existingPatientData = existingPatientDoc.data();
        const patientName = existingPatientData.firstName || whatsAppName;
        return { patientId: existingPatientDoc.id, patientName, patientData: existingPatientData, isNew: false };
    }

    // 2. If patient does not exist, create them
    console.log(`Usuario nuevo: ${whatsAppName} (${phone}). Creando registro de paciente para la clínica ${clinicId}...`);
    
    const now = Timestamp.now(); 
    const newPatientData = {
        clinicId: clinicId,
        firstName: whatsAppName || `Usuario ${phone.slice(-4)}`,
        lastName: "",
        dateOfBirth: Timestamp.fromDate(new Date('1900-01-01')), // Placeholder
        contact: { phone: phone, email: '' },
        address: {},
        medicalHistorySummary: "",
        activeTreatment: {
            isActive: false,
            serviceId: null,
            serviceName: null,
            attendingDoctorId: null,
            attendingDoctorName: null,
        },
        createdAt: now,
        updatedAt: now,
        createdBy: 'chatbot-registration',
    };

    try {
        const docRef = await patientsRef.add(newPatientData);
        console.log(`Nuevo paciente creado con ID: ${docRef.id} para la clínica ${clinicId}`);
        return { patientId: docRef.id, patientName: newPatientData.firstName, patientData: newPatientData, isNew: true };
    } catch (error) {
        console.error("Error al crear el nuevo paciente en Firestore:", error);
        return { patientId: null, patientName: null, patientData: null, isNew: false };
    }
}

module.exports = { handlePatientRegistration };

    