
// bot-instance.js
const { Client, LocalAuth } = require('whatsapp-web.js');
const { db, FieldValue } = require('./config/firebase');
const { handleMessage } = require('./handlers/messageHandler');
const { updateConversationState } = require('./services/conversationService');
const { runScheduledTasks } = require('./services/cronTasks');
const fs = require('fs');
const path = require('path');
const responses = require('./utils/responses');

// --- ⚙️ CONFIGURACIÓN DE PRODUCCIÓN Y ESTADO ---
const ADMIN_PHONE_NUMBER = '573213758209'; // Número para notificar errores críticos
const MAX_RECONNECT_ATTEMPTS = 5;
const RECONNECT_DELAY_SECONDS = 10;
let reconnectAttempts = 0;
let botStatus = 'DISCONNECTED';
let client;

const clinicId = process.argv[2];
if (!clinicId) {
    console.error("❌ INSTANCIA DE BOT: No se proporcionó ID de clínica. Saliendo.");
    process.exit(1);
}

const SESSION_DIR = path.join(__dirname, '.wwebjs_auth', `session-${clinicId}`);

// ---  функції de Soporte ---

/**
 * Notifica a un administrador sobre un error crítico.
 * @param {string} message - El mensaje de error a enviar.
 */
async function notifyAdmin(message) {
    console.log(`📢 Notificando al admin: ${message}`);
    if (client && (await client.getState()) === 'CONNECTED') {
        const adminChatId = `${ADMIN_PHONE_NUMBER}@c.us`;
        try {
            await client.sendMessage(adminChatId, `🚨 *Alerta Crítica - Bot ${clinicId}* 🚨\n\n${message}`);
        } catch (err) {
            console.error(`⚠️ Error al enviar notificación al admin:`, err);
        }
    } else {
        console.warn('⚠️ No se pudo notificar al admin porque el cliente no está conectado.');
    }
}

/**
 * Limpia la caché de sesión local para forzar una nueva generación de QR.
 */
function clearLocalCache() {
    try {
        if (fs.existsSync(SESSION_DIR)) {
            fs.rmSync(SESSION_DIR, { recursive: true, force: true });
            console.log(`🧹 Cache local borrada para clínica ${clinicId}.`);
            return true;
        }
        return false;
    } catch (err) {
        console.error(`⚠️ Error al borrar cache de ${clinicId}:`, err);
        return false;
    }
}

/**
 * Actualiza el estado del bot en Firestore.
 * @param {string} status - El nuevo estado (e.g., 'CONNECTED', 'ERROR').
 * @param {object} additionalData - Datos adicionales para fusionar.
 */
async function updateBotStatus(status, additionalData = {}) {
    botStatus = status;
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    const payload = {
        status,
        lastUpdatedAt: FieldValue.serverTimestamp(),
        ...additionalData,
    };
    await sessionRef.set(payload, { merge: true });
}

// --- 🎧 LISTENERS DE FIRESTORE ---

/**
 * Escucha en tiempo real respuestas manuales pendientes.
 */
function listenForManualReplies() {
    const q = db.collection('manualReplies').where('clinicId', '==', clinicId).where('status', '==', 'pending');
    return q.onSnapshot(snapshot => {
        snapshot.docChanges().forEach(async change => {
            if (change.type === 'added') {
                const replyData = change.doc.data();
                const replyId = change.doc.id;
                console.log(`💬 Nuevo reply manual detectado para ${replyData.userPhone}.`);
                
                const userChatId = `${replyData.userPhone}@c.us`;
                try {
                    await client.sendMessage(userChatId, replyData.message);
                    await db.collection('manualReplies').doc(replyId).update({ status: 'sent' });
                    
                    const agentMessageEntry = { sender: 'agent', message: replyData.message };
                    await updateConversationState(clinicId, replyData.userPhone, 'agent_chat', agentMessageEntry, replyData.patientId, replyData.patientName, {}, replyData.patientData);
                    console.log(`✅ Mensaje manual enviado y bot pausado para ${replyData.userPhone}.`);
                } catch (err) {
                    console.error(`❌ Error al enviar mensaje manual a ${replyData.userPhone}.`, err);
                    await db.collection('manualReplies').doc(replyId).update({ status: 'failed' });
                }
            }
        });
    }, err => console.error(`❌ Error crítico escuchando replies manuales:`, err));
}

/**
 * Escucha en tiempo real mensajes programados (recordatorios, reseñas).
 */
function listenForScheduledMessages() {
    const q = db.collection('outgoingMessages').where('clinicId', '==', clinicId).where('status', '==', 'pending');
    return q.onSnapshot(snapshot => {
        snapshot.docChanges().forEach(async change => {
            if (change.type === 'added') {
                const msgData = change.doc.data();
                const msgId = change.doc.id;
                console.log(`🗓️ Nuevo mensaje programado detectado (ID: ${msgId}, Tipo: ${msgData.type}).`);

                const userChatId = `${msgData.patientPhone}@c.us`;
                let finalMessage = msgData.message;
                
                if (msgData.type === 'reminder') {
                    finalMessage += responses.managing.reminderConfirmationPrompt();
                }
                
                try {
                    await client.sendMessage(userChatId, finalMessage);
                    await db.collection('outgoingMessages').doc(msgId).update({ status: 'sent' });
                    
                    if (msgData.type === 'reminder') {
                        const messageEntry = { sender: 'bot', message: finalMessage };
                        await updateConversationState(clinicId, msgData.patientPhone, 'awaiting_reminder_confirmation', messageEntry, msgData.patientId, msgData.patientName, { appointmentId: msgData.appointmentId });
                        console.log(`✅ Recordatorio enviado. Bot en espera de confirmación para ${msgData.patientPhone}.`);
                    } else if (msgData.type === 'waiting_list') {
                        const messageEntry = { sender: 'bot', message: finalMessage };
                        await updateConversationState(clinicId, msgData.patientPhone, 'awaiting_service_choice', messageEntry, msgData.patientId, msgData.patientName, {});
                        console.log(`✅ Notificación de lista de espera enviada a ${msgData.patientPhone}. Estado de conversación establecido a 'awaiting_service_choice'.`);
                    }

                } catch (err) {
                    console.error(`❌ Error al enviar mensaje programado a ${msgData.patientPhone}:`, err);
                    await db.collection('outgoingMessages').doc(msgId).update({ status: 'failed' });
                }
            }
        });
    }, err => console.error(`❌ Error crítico escuchando mensajes programados:`, err));
}


// --- 🚀 LÓGICA PRINCIPAL DEL BOT ---

/**
 * Inicializa y configura el cliente de WhatsApp.
 */
function initClient() {
    console.log(`🚀 Inicializando bot para la clínica ${clinicId}...`);
    
    client = new Client({
        authStrategy: new LocalAuth({ clientId: clinicId }),
        puppeteer: {
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
        },
        webVersionCache: {
            type: 'remote',
            remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
        }
    });

    client.on('qr', async (qr) => {
        console.log('큐알 QR Code generado. Escanea para conectar.');
        await updateBotStatus('PENDING_QR_SCAN', { qrData: qr });
    });

    client.on('ready', async () => {
        console.log('✅ ¡Cliente listo y conectado!');
        await updateBotStatus('CONNECTED', { qrData: null, errorMessage: null });
        reconnectAttempts = 0; // Resetear contador en conexión exitosa
        
        listenForManualReplies();
        listenForScheduledMessages();
        
        console.log('⏰ Iniciando programador de tareas (cada 30 min).');
        runScheduledTasks(clinicId);
        setInterval(() => runScheduledTasks(clinicId), 30 * 60 * 1000);
    });

    client.on('message', (msg) => handleMessage(clinicId, msg));

    client.on('disconnected', async (reason) => {
        const message = `🔌 Cliente desconectado. Razón: ${reason}.`;
        console.warn(message);
        await updateBotStatus('DISCONNECTED', { errorMessage: `Sesión desconectada: ${reason}.` });
        await notifyAdmin(message);

        if (reason === 'LOGOUT' || reason === 'AUTHENTICATION_FAILED') {
            console.log('🔴 Sesión inválida. Limpiando caché para obtener nuevo QR.');
            clearLocalCache();
        }
        
        handleReconnect();
    });

    client.on('auth_failure', async (msg) => {
        const message = `❌ Fallo de autenticación: ${msg}.`;
        console.error(message);
        await updateBotStatus('ERROR', { errorMessage: message });
        await notifyAdmin(message);
        clearLocalCache();
        handleReconnect();
    });

    client.initialize().catch(err => {
        const errorMessage = `🚨 Error fatal al inicializar: ${err.message}.`;
        console.error(errorMessage);
        notifyAdmin(errorMessage);
        updateBotStatus('ERROR', { errorMessage });
        clearLocalCache();
        handleReconnect();
    });
}

/**
 * Maneja la lógica de reconexión con reintentos limitados.
 */
function handleReconnect() {
    if (reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
        const message = `💔 Se alcanzó el límite de ${MAX_RECONNECT_ATTEMPTS} reintentos. El bot no se reiniciará automáticamente.`;
        console.error(message);
        notifyAdmin(message);
        process.exit(1); // Salir para que PM2 no lo reinicie si está configurado para ello
    }

    reconnectAttempts++;
    console.log(`⏳ Intentando reconectar en ${RECONNECT_DELAY_SECONDS} segundos... (Intento ${reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS})`);
    
    setTimeout(() => {
        console.log('🔄 Re-inicializando cliente...');
        if (client) {
            client.destroy().then(initClient).catch(err => console.error('Error destruyendo cliente antes de reiniciar:', err));
        } else {
            initClient();
        }
    }, RECONNECT_DELAY_SECONDS * 1000);
}

// --- 🛡️ MANEJO DE ERRORES GLOBALES ---

process.on('uncaughtException', async (err, origin) => {
    const message = `💥 Excepción no capturada: ${err.message}\nOrigen: ${origin}`;
    console.error(message, err.stack);
    await notifyAdmin(message);
    // Considera si reiniciar o no. Por seguridad, no reiniciamos en errores desconocidos.
    // process.exit(1);
});

process.on('unhandledRejection', async (reason, promise) => {
    const message = `🚫 Promesa no manejada: ${reason instanceof Error ? reason.message : reason}`;
    console.error(message, promise);
    await notifyAdmin(message);
});

process.on('SIGTERM', async () => {
    console.log('SIGTERM recibido. Apagado limpio...');
    if (client) await client.destroy();
    process.exit(0);
});


// --- 🏁 INICIO ---
initClient();
