
'use server';

import { z } from 'zod';
import { 
    getUserProfile, 
    getPendingConversations as getPendingConversationsService,
    createManualReply,
    getConversationHistory as getConversationHistoryService,
} from '@/services/firestoreService';
import type { BotConversationClient } from '@/types/firestore';

interface GetConversationsResult {
  success: boolean;
  conversations?: BotConversationClient[];
  error?: string;
}

export async function getPendingConversationsAction(callingUserId: string): Promise<GetConversationsResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const conversations = await getPendingConversationsService(userProfile.clinicId);
        return { success: true, conversations };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener las conversaciones.";
        return { success: false, error: errorMessage };
    }
}

const ManualReplySchema = z.object({
  userPhone: z.string().min(5, "El teléfono del usuario es requerido."),
  message: z.string().min(1, "El mensaje no puede estar vacío."),
  patientId: z.string(), // Añadir patientId
  patientName: z.string(), // Añadir patientName
});

interface SendReplyResult {
    success: boolean;
    replyId?: string;
    error?: string;
    errorDetails?: z.ZodIssue[];
}

export async function sendManualReplyAction(
    input: { userPhone: string; message: string; patientId: string; patientName: string; },
    callingUserId: string
): Promise<SendReplyResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    
    const validation = ManualReplySchema.safeParse(input);
    if (!validation.success) {
        return { success: false, error: "Datos de respuesta inválidos.", errorDetails: validation.error.issues };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const replyId = await createManualReply({
            clinicId: userProfile.clinicId,
            userPhone: validation.data.userPhone,
            message: validation.data.message,
            sentBy: callingUserId,
            // Pasamos los datos del paciente para que el bot-instance los use
            patientId: validation.data.patientId,
            patientName: validation.data.patientName,
        });

        return { success: true, replyId };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al enviar la respuesta.";
        return { success: false, error: errorMessage };
    }
}


interface GetHistoryResult {
  success: boolean;
  history?: BotConversationClient['history'];
  error?: string;
}

export async function getConversationHistoryAction(patientPhone: string, callingUserId: string): Promise<GetHistoryResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
     if (!patientPhone) {
        return { success: false, error: "Número de teléfono del paciente no proporcionado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const conversation = await getConversationHistoryService(userProfile.clinicId, patientPhone);
        
        if (conversation) {
            return { success: true, history: conversation.history };
        } else {
            return { success: true, history: [] }; // No history found, but not an error
        }

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener el historial de conversación.";
        return { success: false, error: errorMessage };
    }
}
