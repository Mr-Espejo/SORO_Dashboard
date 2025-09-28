
const { db } = require('../config/firebase');

/**
 * Fetches all services for a given clinic from Firestore.
 * @param {string} clinicId - The ID of the clinic.
 * @returns {Promise<Array<{id: string, name: string}>>} A list of services.
 */
async function getServicesByClinic(clinicId) {
    const servicesRef = db.collection('services');
    const snapshot = await servicesRef.where('clinicId', '==', clinicId).orderBy('name', 'asc').get();

    if (snapshot.empty) {
        console.log(`(firestoreService) No se encontraron servicios para la clínica ${clinicId}`);
        return [];
    }

    const services = [];
    snapshot.forEach(doc => {
        services.push({
            id: doc.id,
            name: doc.data().name,
            ...doc.data(),
        });
    });

    return services;
}

module.exports = {
    getServicesByClinic,
};

    