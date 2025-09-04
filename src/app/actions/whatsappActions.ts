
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

    // Antes de iniciar, reseteamos cualquier estado antiguo para evitar conflictos.
    await resetWhatsappSessionService(clinicId);
    
    // Ahora enviamos el comando de inicio.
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

    // Reset the session in Firestore to show disconnected state on the frontend
    await resetWhatsappSessionService(clinicId);
    
    return { success: true, message: "Comando de desconexión enviado. La sesión ha sido terminada." };
  } catch (error)
 {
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

export async function getWhatsappConnectionStatusAction(callingUserId:string): Promise<GetStatusResult> {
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
    
    if (!session) {
      return {
        success: true,
        status: 'DISCONNECTED',
        qrData: null,
        sessionClient: null,
      };
    }
    
    // Si el estado es de error, pero no hay un mensaje de error explícito, usamos uno genérico.
    if(session.status === 'ERROR' && !session.errorMessage){
         return {
            success: true,
            status: 'ERROR',
            qrData: null,
            sessionClient: {...session, errorMessage: "La sesión del bot encontró un error desconocido. Intenta forzar el reseteo." }
         }
    }
    
    return { 
      success: true, 
      status: session.status || 'DISCONNECTED', 
      qrData: session.qrData || null,
      sessionClient: session
    };
  } catch (error) {
    console.error("Error en getWhatsappConnectionStatusAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener estado.";
    return { success: false, error: errorMessage, status: 'ERROR' };
  }
}

interface ResetSessionResult {
  success: boolean;
  message?: string;
  error?: string;
}

export async function resetWhatsappSessionAction(callingUserId: string): Promise<ResetSessionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    const clinicId = userProfile.clinicId;

    await sendCommandToWhatsappManager(clinicId, 'STOP');
    await resetWhatsappSessionService(clinicId);

    return { success: true, message: "La sesión ha sido reseteada exitosamente." };
  } catch (error) {
    console.error("Error en resetWhatsappSessionAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al resetear la sesión.";
    return { success: false, error: errorMessage };
  }
}
