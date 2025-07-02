
'use server';

import { getUserProfile } from '@/services/firestoreService';
import { getChatbotStatsForToday } from '@/services/firestoreService';
import type { ChatbotDailyStatsClient } from '@/types/firestore';

interface GetStatsResult {
    success: boolean;
    stats?: ChatbotDailyStatsClient | null;
    error?: string;
}

export async function getTodayChatbotStatsAction(callingUserId: string): Promise<GetStatsResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const stats = await getChatbotStatsForToday(userProfile.clinicId);
        return { success: true, stats: stats };

    } catch (error) {
        console.error("Error en getTodayChatbotStatsAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener estadísticas.";
        return { success: false, error: errorMessage };
    }
}
