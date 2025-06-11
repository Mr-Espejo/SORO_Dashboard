
'use server';

import { z } from 'zod';
import { 
  getUserProfile, 
  getWhatsappSession as getWhatsappSessionService,
  saveWhatsappSession as saveWhatsappSessionService,
  // deleteWhatsappSession as deleteWhatsappSessionService // Not used yet, but good to have
} from '@/services/firestoreService';
import type { WhatsappStatus, ClinicWhatsappSessionClient, ClinicWhatsappSession } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

// Helper to convert ClinicWhatsappSession to ClinicWhatsappSessionClient
function toClinicWhatsappSessionClient(session: ClinicWhatsappSession | null): ClinicWhatsappSessionClient | null {
  if (!session) return null;
  return {
    ...session,
    id: session.id!,
    lastUpdatedAt: session.lastUpdatedAt.toDate().toISOString(),
    lastConnectionAttempt: session.lastConnectionAttempt?.toDate().toISOString() || null,
  };
}


interface GenerateQrResult {
  success: boolean;
  qrData?: string;
  message?: string;
  error?: string;
}

export async function generateWhatsappQrAction(callingUserId: string): Promise<GenerateQrResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    const clinicId = userProfile.clinicId;

    // --- SIMULATION: whatsapp-web.js QR generation ---
    // In a real scenario, you would initialize a whatsapp-web.js client here.
    // client.on('qr', (qr) => { /* save qr to Firestore, return to client */ });
    // client.initialize();
    const fakeQrData = `SIMULATED_QR_FOR_CLINIC_${clinicId}_${Date.now()}`;
    // --- END SIMULATION ---

    await saveWhatsappSessionService(clinicId, { 
      status: 'PENDING_QR_SCAN', 
      qrData: fakeQrData,
      errorMessage: null, // Clear previous errors
      sessionData: null, // Clear old session data
    });

    return { success: true, qrData: fakeQrData, message: "Escanee el código QR con WhatsApp." };
  } catch (error) {
    console.error("Error en generateWhatsappQrAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al generar QR.";
    return { success: false, error: errorMessage };
  }
}

interface SimulateReadyResult {
  success: boolean;
  message?: string;
  error?: string;
}
// This action is purely for prototyping to simulate the 'ready' event from whatsapp-web.js
export async function simulateWhatsappReadyAction(callingUserId: string): Promise<SimulateReadyResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    const clinicId = userProfile.clinicId;

    // --- SIMULATION: whatsapp-web.js 'ready' event ---
    // client.on('ready', () => { /* update status to CONNECTED */ });
    // client.on('authenticated', (session) => { /* save session data */ });
    // --- END SIMULATION ---

    await saveWhatsappSessionService(clinicId, { 
      status: 'CONNECTED', 
      qrData: null, // QR no longer needed
      // sessionData: "SIMULATED_SESSION_JSON_DATA" // In real app, save actual session
      errorMessage: null,
    });
    return { success: true, message: "WhatsApp conectado (simulado)." };
  } catch (error) {
    console.error("Error en simulateWhatsappReadyAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido en simulación.";
    return { success: false, error: errorMessage };
  }
}


interface DisconnectResult {
  success: boolean;
  message?: string;
  error?: string;
}

export async function disconnectWhatsappAction(callingUserId: string): Promise<DisconnectResult> {
   if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    const clinicId = userProfile.clinicId;

    // --- SIMULATION: whatsapp-web.js client.destroy() or logout() ---
    // await client.logout(); // or client.destroy();
    // --- END SIMULATION ---

    await saveWhatsappSessionService(clinicId, { 
        status: 'DISCONNECTED', 
        qrData: null, 
        sessionData: null,
        errorMessage: null,
    });
    return { success: true, message: "WhatsApp desconectado." };
  } catch (error) {
    console.error("Error en disconnectWhatsappAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al desconectar.";
    return { success: false, error: errorMessage };
  }
}

interface GetStatusResult {
  success: boolean;
  status?: WhatsappStatus;
  qrData?: string | null;
  sessionClient?: ClinicWhatsappSessionClient | null; // For more detailed client data if needed
  error?: string;
}

export async function getWhatsappConnectionStatusAction(callingUserId: string): Promise<GetStatusResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado.", status: 'DISCONNECTED' };
  }
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado.", status: 'DISCONNECTED' };
    }
    const clinicId = userProfile.clinicId;

    const session = await getWhatsappSessionService(clinicId);
    
    return { 
      success: true, 
      status: session?.status || 'DISCONNECTED', 
      qrData: session?.qrData,
      sessionClient: toClinicWhatsappSessionClient(session)
    };
  } catch (error) {
    console.error("Error en getWhatsappConnectionStatusAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener estado.";
    return { success: false, error: errorMessage, status: 'ERROR' };
  }
}
