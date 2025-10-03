
const { db, FieldValue, Timestamp } = require('../config/firebase');

const CONVERSATION_TTL_HOURS = 1; // Time-to-live for a conversation state in hours

/**
 * Gets the current conversation state for a user.
 * @param {string} clinicId - The clinic ID.
 * @param {string} userPhone - The user's phone number.
 * @returns {Promise<Object|null>} The conversation state or null if not found/expired.
 */
async function getConversationState(clinicId, userPhone) {
    const docId = `${clinicId}_${userPhone}`;
    const conversationRef = db.collection('botConversations').doc(docId);
    
    try {
        const doc = await conversationRef.get();
        if (!doc.exists) {
            return null;
        }

        const conversation = doc.data();
        const lastUpdate = conversation.lastMessageTimestamp.toDate();
        const now = new Date();
        const hoursDiff = (now - lastUpdate) / (1000 * 60 * 60);
        
        if (hoursDiff > CONVERSATION_TTL_HOURS) {
            await deleteConversationState(clinicId, userPhone);
            return null;
        }

        return conversation;

    } catch (error) {
        console.error(`Error getting conversation state for ${userPhone}:`, error);
        return null;
    }
}

/**
 * Updates or creates a conversation state.
 * @param {string} clinicId - The clinic ID.
 * @param {string} userPhone - The user's phone number.
 * @param {string} state - The new state of the conversation.
 * @param {Object} messageEntry - The new message object to add to history.
 * @param {string} patientId - The patient's Firestore ID.
 * @param {string} patientName - The patient's name.
 * @param {Object} [appointmentData={}] - Optional data related to the appointment flow.
 * @param {Object} [patientData={}] - Full patient data object.
 */
async function updateConversationState(clinicId, userPhone, state, messageEntry, patientId, patientName, appointmentData = {}, patientData = {}) {
    const docId = `${clinicId}_${userPhone}`;
    const conversationRef = db.collection('botConversations').doc(docId);
    
    const now = Timestamp.now();
    const historyEntry = { ...messageEntry, timestamp: now };
    
    const conversationData = {
        clinicId,
        patientId,
        patientName,
        userPhone,
        state,
        lastMessage: messageEntry.message,
        history: FieldValue.arrayUnion(historyEntry),
        lastMessageTimestamp: now,
    };
    
    // Only include appointmentData if it's not empty, to avoid overwriting with {}
    if (Object.keys(appointmentData).length > 0) {
        conversationData.appointmentData = appointmentData;
    }
    
    // Always merge patientData to keep it updated
    if (Object.keys(patientData).length > 0) {
        conversationData.patientData = patientData;
    }


    try {
        await conversationRef.set(conversationData, { merge: true });
    } catch (error) {
        console.error(`Error updating conversation state for ${userPhone}:`, error);
    }
}

/**
 * Deletes a conversation state.
 * @param {string} clinicId - The clinic ID.
 * @param {string} userPhone - The user's phone number.
 */
async function deleteConversationState(clinicId, userPhone) {
    const docId = `${clinicId}_${userPhone}`;
    const conversationRef = db.collection('botConversations').doc(docId);
    try {
        await conversationRef.delete();
    } catch (error) {
        console.error(`Error deleting conversation state for ${userPhone}:`, error);
    }
}

module.exports = {
    getConversationState,
    updateConversationState,
    deleteConversationState,
};
