
'use server';

import { 
  getUserProfile, 
  getWhatsappSession as getWhatsappSessionService,
  sendCommandToWhatsappManager,
  resetWhatsappSession as resetWhatsappSessionService,
} from '@/services/firestoreService';
import type { WhatsappStatus, ClinicWhatsappSessionClient } from '@/types/firestore';

interface StartConnectionResult {
  success: boolean;
  message?: string;
  error?: string;
}

export async function startWhatsappConnectionAction(callingUserId: string): Promise<StartConnectionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    const clinicId = userProfile.clinicId;

    await sendCommandToWhatsappManager(clinicId, 'START');

    return { success: true, message: "Comando de inicio enviado al gestor de bots. El código QR aparecerá en breve si es necesario." };
  } catch (error) {
    console.error("Error en startWhatsappConnectionAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al enviar el comando de inicio.";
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

    // Send STOP command to kill any existing process
    await sendCommandToWhatsappManager(clinicId, 'STOP');

    // Reset the session in Firestore to trigger the loading state on the frontend
    await resetWhatsappSessionService(clinicId);
    
    // Immediately send a START command to get a new QR code
    await sendCommandToWhatsappManager(clinicId, 'START');
    
    return { success: true, message: "Comando de reinicio enviado. El código QR aparecerá en breve." };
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
  sessionClient?: ClinicWhatsappSessionClient | null;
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
      qrData: session?.qrData || null,
      sessionClient: session
    };
  } catch (error) {
    console.error("Error en getWhatsappConnectionStatusAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener estado.";
    return { success: false, error: errorMessage, status: 'ERROR' };
  }
}
