

const { getConversationState, deleteConversationState, updateConversationState } = require('../services/conversationService');
const { getMessageTemplates, getClinicProfile } = require('../utils/templateHelper');
const { handleIntent } = require('./intentHandler');
const { handleConversationFlow } = require('./flowHandler');
const geminiService = require('../services/geminiService');


async function handleMessage(clinicId, msg) {
    // Ignorar mensajes de grupos y de sí mismo.
    if (msg.from.endsWith('@g.us') || msg.fromMe) {
        return;
    }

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
    
    // 3. **PRIORIDAD MÁXIMA**: Comando de reinicio universal 'menu'
    if (normalizedMessage === 'menu') {
        // Al recibir 'menu', siempre reiniciamos el flujo y mostramos el menú principal.
        // El `intentHandler` se encarga de setear el estado a 'idle'.
        return await handleIntent(clinicId, msg, 'menu', templates, clinicProfile, conversation);
    }
    
    // 4. **NUEVA PRIORIDAD**: Si el chat está en modo 'agente', solo registrar mensaje.
    if (currentState === 'agent_chat') {
        console.log(`(messageHandler) Mensaje de ${userPhone} en modo agente, registrando en historial.`);
        const userMessageEntry = { sender: 'user', message: userMessage };
        await updateConversationState(clinicId, userPhone, 'agent_chat', userMessageEntry, conversation.patientId, conversation.patientName, {}, conversation.patientData);
        return; // El bot no responde.
    }
    
    // 5. Si no es 'menu', manejar flujo de conversación existente
    if (currentState && currentState !== 'idle') {
        return await handleConversationFlow(clinicId, msg, normalizedMessage, conversation, templates, clinicProfile);
    }

    // 6. Manejo de otros comandos explícitos o numéricos si NO hay flujo activo
    if (['1', '2', '3', '4'].includes(normalizedMessage)) {
        return await handleIntent(clinicId, msg, normalizedMessage, templates, clinicProfile, conversation);
    }
    
    // 7. Detección de intención para nuevos mensajes (si no es comando ni hay flujo)
    // Pasamos el historial de la conversación para dar más contexto al modelo de IA
    const chatHistory = conversation?.history?.slice(-3) || [];
    const intentResult = await geminiService.routeUserIntent(normalizedMessage, chatHistory);
    
    console.log(`(messageHandler) Intención detectada para '${normalizedMessage}':`, intentResult);
    
    // Pasamos el objeto de resultado completo al intentHandler
    return await handleIntent(clinicId, msg, intentResult, templates, clinicProfile, conversation);
}

module.exports = { handleMessage };
