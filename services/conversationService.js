
const { db, FieldValue, Timestamp } = require('../config/firebase');

const CONVERSATION_TTL_HOURS = 1; // Time-to-live for a conversation state in hours

/**
 * Gets the current conversation state for a user. If it's expired, it resets the state to 'idle'
 * but keeps the history, instead of deleting the document.
 * @param {string} clinicId - The clinic ID.
 * @param {string} userPhone - The user's phone number.
 * @returns {Promise<Object|null>} The conversation state or a new initial state.
 */
async function getConversationState(clinicId, userPhone) {
    const docId = `${clinicId}_${userPhone}`;
    const conversationRef = db.collection('botConversations').doc(docId);
    
    try {
        const doc = await conversationRef.get();
        if (!doc.exists) {
            return null; // No conversation has ever existed for this user.
        }

        const conversation = doc.data();
        const lastUpdate = conversation.lastMessageTimestamp.toDate();
        const now = new Date();
        const hoursDiff = (now - lastUpdate) / (1000 * 60 * 60);
        
        // If TTL is exceeded, don't delete. Reset the state to 'idle' for a new flow to start.
        // The history is preserved.
        if (hoursDiff > CONVERSATION_TTL_HOURS) {
            console.log(`(conversationService) Conversation for ${userPhone} expired. Resetting state to idle.`);
            const updatedConversation = { 
                ...conversation, 
                state: 'idle', 
                appointmentData: {} // Clear any pending appointment data
            };
            // We don't need to write it back here, the next `updateConversationState` will handle it.
            return updatedConversation;
        }

        return conversation;

    } catch (error) {
        console.error(`Error getting conversation state for ${userPhone}:`, error);
        return null;
    }
}

/**
 * Updates or creates a conversation state. This function now handles the accumulation
 * of history across multiple interactions.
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
    
    // Base data that is always updated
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
    
    // Conditionally merge appointment and patient data to avoid overwriting.
    // If the new state is 'idle', we clear the appointmentData.
    if (state === 'idle') {
        conversationData.appointmentData = {};
    } else if (Object.keys(appointmentData).length > 0) {
        conversationData.appointmentData = appointmentData;
    }
    
    if (Object.keys(patientData).length > 0) {
        conversationData.patientData = patientData;
    }

    try {
        // Using set with merge:true will create the document if it doesn't exist,
        // or update it if it does. `arrayUnion` ensures history is appended.
        await conversationRef.set(conversationData, { merge: true });
    } catch (error) {
        console.error(`Error updating conversation state for ${userPhone}:`, error);
    }
}

/**
 * Deletes a conversation state. This function is kept for potential future administrative
 * purposes but is no longer called in the main conversation flow.
 * @param {string} clinicId - The clinic ID.
 * @param {string} userPhone - The user's phone number.
 */
async function deleteConversationState(clinicId, userPhone) {
    const docId = `${clinicId}_${userPhone}`;
    const conversationRef = db.collection('botConversations').doc(docId);
    try {
        console.warn(`(conversationService) [Admin Action] Deleting conversation history for ${userPhone}.`);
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
