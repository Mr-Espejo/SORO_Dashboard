
'use server';

import { getUserProfile, getRecentActivityLogs } from '@/services/firestoreService';
import type { ActivityLogClient } from '@/types/firestore';

interface GetLogsResult {
  success: boolean;
  logs?: ActivityLogClient[];
  error?: string;
}

export async function getRecentActivityLogsAction(callingUserId: string, limit: number = 5): Promise<GetLogsResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const logs = await getRecentActivityLogs(userProfile.clinicId, limit);
        return { success: true, logs };

    } catch (error) {
        console.error("Error en getRecentActivityLogsAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener los logs de actividad.";
        return { success: false, error: errorMessage };
    }
}
