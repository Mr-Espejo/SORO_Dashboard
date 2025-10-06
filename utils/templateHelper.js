const { db } = require('../config/firebase');

const messageTemplatesCache = new Map();
const clinicProfileCache = new Map();

/**
 * Fetches all message templates for a given clinic from Firestore.
 * Caches the result in memory to reduce Firestore reads.
 * @param {string} clinicId - The ID of the clinic.
 * @returns {Promise<{[key: string]: string}>} An object mapping template types to their content.
 */
async function getMessageTemplates(clinicId) {
    if (messageTemplatesCache.has(clinicId)) {
        return messageTemplatesCache.get(clinicId);
    }

    const templates = {};
    try {
        const templatesRef = db.collection('messageTemplates');
        const snapshot = await templatesRef.where('clinicId', '==', clinicId).get();
        
        if (!snapshot.empty) {
            snapshot.forEach(doc => {
                const data = doc.data();
                templates[data.type] = data.content;
            });
        }
        
        messageTemplatesCache.set(clinicId, templates);
        // Set a timeout to clear the cache, e.g., every 5 minutes
        setTimeout(() => messageTemplatesCache.delete(clinicId), 5 * 60 * 1000);

        return templates;
    } catch (error) {
        console.error("Error fetching message templates:", error);
        return {}; // Return empty object on error
    }
}

/**
 * Fetches the clinic profile information.
 * The clinic profile is stored within the admin user's document.
 * The clinicId is assumed to be the admin's UID.
 * Caches the result in memory.
 * @param {string} clinicId - The ID of the clinic (which is the admin's UID).
 * @returns {Promise<object>} The full clinic profile object including automations.
 */
async function getClinicProfile(clinicId) {
    if (clinicProfileCache.has(clinicId)) {
        return clinicProfileCache.get(clinicId);
    }

    try {
        const userRef = db.collection('users').doc(clinicId);
        const doc = await userRef.get();
        if (doc.exists) {
            const profileData = doc.data();
            const fullProfile = {
              name: profileData.clinicProfile?.name || 'Tu Clínica',
              email: profileData.clinicProfile?.email || '',
              automations: profileData.clinicProfile?.automations || { remindersEnabled: false, reviewsEnabled: false, googleReviewLink: '' }
            };
            clinicProfileCache.set(clinicId, fullProfile);
             // Set a timeout to clear the cache, e.g., every 5 minutes
            setTimeout(() => clinicProfileCache.delete(clinicId), 5 * 60 * 1000);
            return fullProfile;
        }
        return { name: 'Tu Clínica', email: '', automations: {} };
    } catch (error) {
        console.error("Error fetching clinic profile:", error);
        return { name: 'Tu Clínica', email: '', automations: {} };
    }
}


module.exports = {
    getMessageTemplates,
    getClinicProfile,
};
