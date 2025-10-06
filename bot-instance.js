

// bot-instance.js

const { Client, LocalAuth } = require('whatsapp-web.js');
const { db, FieldValue } = require('./config/firebase');
const { handleMessage } = require('./handlers/messageHandler');
const { updateConversationState } = require('./services/conversationService');
const { runScheduledTasks } = require('./services/cronTasks'); // Importar el nuevo servicio
const fs = require('fs');
const path = require('path');
const responses = require('./utils/responses');

const clinicId = process.argv[2];
if (!clinicId) {
    console.error("INSTANCIA DE BOT: No se proporcionó ID de clínica. Saliendo.");
    process.exit(1);
}

// 📌 Ruta local donde whatsapp-web.js guarda la sesión de esta clínica
const SESSION_DIR = path.join(__dirname, '.wwebjs_auth', `session-${clinicId}`);

const client = new Client({
    authStrategy: new LocalAuth({ clientId: clinicId }),
    puppeteer: {
        headless: true,
        args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--no-first-run',
            '--no-zygote',
            '--single-process',
            '--disable-gpu'
        ],
    }
});


/**
 * Escucha en tiempo real los documentos en la colección 'manualReplies'
 * que están pendientes de ser enviados para una clínica específica.
 */
function listenForManualReplies() {
    const q = db.collection('manualReplies')
        .where('clinicId', '==', clinicId)
        .where('status', '==', 'pending');

    return q.onSnapshot(snapshot => {
        snapshot.docChanges().forEach(change => {
            if (change.type === 'added') {
                const replyData = change.doc.data();
                const replyId = change.doc.id;
                console.log(`INSTANCIA DE BOT (${clinicId}): Nuevo reply manual detectado (ID: ${replyId}).`);
                
                const userPhone = replyData.userPhone;
                const userChatId = `${userPhone}@c.us`;
                
                client.sendMessage(userChatId, replyData.message)
                    .then(async () => {
                        console.log(`INSTANCIA DE BOT (${clinicId}): Mensaje manual enviado a ${userPhone}.`);
                        await db.collection('manualReplies').doc(replyId).update({ status: 'sent' });

                        const agentMessageEntry = { sender: 'agent', message: replyData.message };
                        await updateConversationState(clinicId, userPhone, 'agent_chat', agentMessageEntry, replyData.patientId, replyData.patientName, {}, conversation.patientData);
                        console.log(`INSTANCIA DE BOT (${clinicId}): Bot en pausa para ${userPhone} (estado: agent_chat).`);
                    })
                    .catch(err => {
                        console.error(`INSTANCIA DE BOT (${clinicId}): Error al enviar mensaje manual a ${userPhone}.`, err);
                        db.collection('manualReplies').doc(replyId).update({ status: 'failed' });
                    });
            }
        });
    }, err => {
        console.error(`INSTANCIA DE BOT (${clinicId}): Error crítico escuchando replies manuales.`, err);
    });
}

/**
 * Escucha en tiempo real los mensajes salientes programados (recordatorios, reseñas).
 */
function listenForScheduledMessages() {
    const q = db.collection('outgoingMessages')
        .where('clinicId', '==', clinicId)
        .where('status', '==', 'pending');

    return q.onSnapshot(snapshot => {
        snapshot.docChanges().forEach(change => {
            if (change.type === 'added') {
                const msgData = change.doc.data();
                const msgId = change.doc.id;
                console.log(`INSTANCIA DE BOT (${clinicId}): Nuevo mensaje programado detectado (ID: ${msgId}, Tipo: ${msgData.type}).`);

                const userPhone = msgData.patientPhone;
                const userChatId = `${userPhone}@c.us`;

                let finalMessage = msgData.message;
                 // Si es un recordatorio, añade el menú de confirmación.
                 if (msgData.type === 'reminder') {
                    finalMessage += responses.managing.reminderConfirmationPrompt();
                }


                client.sendMessage(userChatId, finalMessage)
                    .then(async () => {
                        console.log(`INSTANCIA DE BOT (${clinicId}): Mensaje programado (${msgData.type}) enviado a ${userPhone}.`);
                        await db.collection('outgoingMessages').doc(msgId).update({ status: 'sent' });
                        
                        // Si era un recordatorio, ahora esperamos la confirmación del usuario.
                        if (msgData.type === 'reminder') {
                            const messageEntry = { sender: 'bot', message: finalMessage };
                            const appointmentData = { appointmentId: msgData.appointmentId };
                            await updateConversationState(clinicId, userPhone, 'awaiting_reminder_confirmation', messageEntry, msgData.patientId, msgData.patientName, appointmentData);
                            console.log(`INSTANCIA DE BOT (${clinicId}): Bot en espera de confirmación de cita para ${userPhone}.`);
                        }
                    })
                    .catch(err => {
                        console.error(`INSTANCIA DE BOT (${clinicId}): Error al enviar mensaje programado a ${userPhone}.`, err);
                        db.collection('outgoingMessages').doc(msgId).update({ status: 'failed' });
                    });
            }
        });
    }, err => {
        console.error(`INSTANCIA DE BOT (${clinicId}): Error crítico escuchando mensajes programados.`, err);
    });
}


// 🔹 Función para limpiar la caché local
function clearLocalCache() {
    try {
        if (fs.existsSync(SESSION_DIR)) {
            fs.rmSync(SESSION_DIR, { recursive: true, force: true });
            console.log(`🧹 Cache local borrada para clínica ${clinicId}`);
        }
    } catch (err) {
        console.error(`⚠️ Error al borrar cache de ${clinicId}:`, err);
    }
}

client.on('qr', async (qr) => {
    console.log(`INSTANCIA DE BOT (${clinicId}): QR generado.`);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    await sessionRef.set({
        qrData: qr,
        status: 'PENDING_QR_SCAN',
        lastUpdatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
});

client.on('ready', async () => {
    console.log(`INSTANCIA DE BOT (${clinicId}): Cliente listo.`);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    await sessionRef.set({
        status: 'CONNECTED',
        qrData: null,
        errorMessage: null,
        lastUpdatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
    
    // Iniciar el listener para respuestas manuales.
    listenForManualReplies();

    // Iniciar el listener para mensajes programados.
    listenForScheduledMessages();
    
    // Iniciar el programador de tareas para recordatorios y reseñas.
    console.log(`INSTANCIA DE BOT (${clinicId}): Iniciando programador de tareas (cada 30 min).`);
    runScheduledTasks(clinicId); // Run on start
    setInterval(() => {
        runScheduledTasks(clinicId);
    }, 30 * 60 * 1000); // Ejecutar cada 30 minutos
    
});

client.on('message', (msg) => handleMessage(clinicId, msg));

client.on('disconnected', async (reason) => {
    console.log(`INSTANCIA DE BOT (${clinicId}): Cliente desconectado. Razón: ${reason}`);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    await sessionRef.set({
        status: 'DISCONNECTED',
        errorMessage: `Sesión desconectada: ${reason}. Por favor, reconecta.`,
        lastUpdatedAt: FieldValue.serverTimestamp()
    }, { merge: true });

    // 🔹 Limpiar caché si la sesión fue invalidada
    if (reason === 'LOGOUT' || reason === 'AUTHENTICATION_FAILED') {
        clearLocalCache();
    }

    process.exit(1);
});

// 🔹 Manejo de SIGTERM para apagado limpio
process.on('SIGTERM', async () => {
    console.log(`INSTANCIA DE BOT (${clinicId}): Recibida señal de apagado (SIGTERM).`);
    try {
        const sessionRef = db.collection('whatsappSessions').doc(clinicId);
        await sessionRef.set({
            status: 'DISCONNECTED',
            errorMessage: 'Apagado solicitado por el orquestador.',
            lastUpdatedAt: FieldValue.serverTimestamp()
        }, { merge: true });

        if (client) {
            await client.destroy();
        }
    } catch (err) {
        console.error(`⚠️ Error al cerrar bot de ${clinicId}:`, err);
    } finally {
        process.exit(0);
    }
});

console.log(`INSTANCIA DE BOT: Inicializando para la clínica ${clinicId}...`);

client.initialize().catch(err => {
    const errorMessage = err.message || 'Error desconocido';
    console.error(`INSTANCIA DE BOT (${clinicId}): Error fatal al inicializar.`, errorMessage);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);

    sessionRef.set({
        status: 'ERROR',
        errorMessage: `Error fatal al iniciar: ${errorMessage}`,
        lastUpdatedAt: FieldValue.serverTimestamp()
    }, { merge: true }).finally(() => {
        // 🔹 Si falla al inicializar → limpiar cache para evitar loops infinitos
        clearLocalCache();
        process.exit(1);
    });
});
