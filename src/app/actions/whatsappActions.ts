
'use server';

import { 
  getUserProfile, 
  getWhatsappSession as getWhatsappSessionService,
  sendCommandToWhatsappManager
} from '@/services/firestoreService';
import type { WhatsappStatus, ClinicWhatsappSessionClient, ClinicWhatsappSession } from '@/types/firestore';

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

    // Send a 'START' command to the backend manager via Firestore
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

    // Send a 'STOP' command to the backend manager
    await sendCommandToWhatsappManager(clinicId, 'STOP');
    
    // As a backup, you could also directly update the status here, but it's better to let the manager do it.
    // For a faster UI response, we can assume the command will be processed.
    
    return { success: true, message: "Comando de detención enviado." };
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
