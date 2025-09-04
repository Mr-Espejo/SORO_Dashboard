// bot-instance.js

const { Client, LocalAuth } = require('whatsapp-web.js');
const { db, FieldValue } = require('./config/firebase');
const { handleMessage } = require('./handlers/messageHandler');

const clinicId = process.argv[2];
if (!clinicId) {
    console.error("INSTANCIA DE BOT: No se proporcionó ID de clínica. Saliendo.");
    process.exit(1);
}

const client = new Client({
    authStrategy: new LocalAuth({ clientId: clinicId }),
    puppeteer: {
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-accelerated-2d-canvas', '--no-first-run', '--no-zygote', '--single-process', '--disable-gpu'],
    },
    webVersionCache: { type: 'remote', remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html' }
});

client.on('qr', async (qr) => {
    console.log(`INSTANCIA DE BOT (${clinicId}): QR generado.`);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    await sessionRef.set({ qrData: qr, status: 'PENDING_QR_SCAN', lastUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
});

client.on('ready', async () => {
    console.log(`INSTANCIA DE BOT (${clinicId}): Cliente listo.`);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    // CAMBIO CLAVE: Usar set con merge en lugar de update para asegurar que el documento se cree si no existe.
    await sessionRef.set({ status: 'CONNECTED', qrData: null, errorMessage: null, lastUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
});

client.on('message', (msg) => handleMessage(clinicId, msg));

client.on('disconnected', async (reason) => {
    console.log(`INSTANCIA DE BOT (${clinicId}): Cliente desconectado. Razón:`, reason);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    // CAMBIO CLAVE: Usar set con merge aquí también por consistencia y seguridad.
    await sessionRef.set({ status: 'DISCONNECTED', errorMessage: 'Sesión desconectada. Por favor, reconecta.', lastUpdatedAt: FieldValue.serverTimestamp() }, { merge: true });
    process.exit(1);
});

process.on('SIGTERM', async () => {
  console.log(`INSTANCIA DE BOT (${clinicId}): Recibida señal de apagado (SIGTERM).`);
  if (client) {
    await client.destroy();
  }
  process.exit(0);
});

console.log(`INSTANCIA DE BOT: Inicializando para la clínica ${clinicId}...`);
client.initialize().catch(err => {
    const errorMessage = err.message || 'Error desconocido';
    console.error(`INSTANCIA DE BOT (${clinicId}): Error fatal al inicializar.`, errorMessage);
    const sessionRef = db.collection('whatsappSessions').doc(clinicId);
    // Usar set con merge también en el manejo de errores
    sessionRef.set({ status: 'ERROR', errorMessage: `Error fatal al iniciar: ${errorMessage}`, lastUpdatedAt: FieldValue.serverTimestamp() }, { merge: true })
        .finally(() => process.exit(1));
});
