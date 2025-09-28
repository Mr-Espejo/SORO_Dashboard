
const { getConversationState } = require('../services/conversationService');
const { getMessageTemplates, getClinicProfile } = require('../utils/templateHelper');
const { handleIntent } = require('./intentHandler');
const { handleConversationFlow } = require('./flowHandler');
const geminiService = require('../services/geminiService');


async function handleMessage(clinicId, msg) {
    if (msg.fromMe) return;

    const userPhone = msg.from.split('@')[0];
    const userMessage = msg.body;
    
    // 1. Normalización del texto
    const normalizedMessage = userMessage
        .toLowerCase()
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");

    // 2. Obtener estado y contexto
    const conversation = await getConversationState(clinicId, userPhone);
    const currentState = conversation?.state;
    const templates = await getMessageTemplates(clinicId);
    const clinicProfile = await getClinicProfile(clinicId);
    
    // 3. Manejo de flujo de conversación existente PRIMERO
    if (currentState && currentState !== 'idle') {
        return await handleConversationFlow(clinicId, msg, normalizedMessage, conversation, templates, clinicProfile);
    }

    // 4. Manejo de comandos explícitos o numéricos si NO hay flujo activo
    if (['menu', '1', '2', '3', '4', 'agendar cita', 'preguntar otra cosa'].includes(normalizedMessage)) {
        // Los comandos directos se tratan como una nueva intención
        return await handleIntent(clinicId, msg, normalizedMessage, templates, clinicProfile, conversation);
    }
    
    // 5. Detección de intención para nuevos mensajes (si no es comando ni hay flujo)
    const intentResult = await geminiService.routeUserIntent(normalizedMessage);
    const intent = intentResult.intent || 'other';

    return await handleIntent(clinicId, msg, intent, templates, clinicProfile, conversation);
}

module.exports = { handleMessage };
