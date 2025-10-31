"use server";

import { z } from 'zod';
import { getUserProfile, getMessageTemplates as getMessageTemplatesService, saveMessageTemplate as saveMessageTemplateService } from '@/services/firestoreService';
import type { MessageTemplate, MessageTemplateType, MessageTemplateClient } from '@/types/firestore';

const MessageTemplateSchema = z.object({
  type: z.enum(['greeting', 'confirmation', 'reminder', 'review', 'waiting_list']),
  content: z.string().min(10, "El contenido debe tener al menos 10 caracteres."),
});

interface ActionResult {
  success: boolean;
  message?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

interface GetTemplatesResult {
    success: boolean;
    templates?: MessageTemplateClient[];
    error?: string;
}

export async function getMessageTemplatesAction(callingUserId: string): Promise<GetTemplatesResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile?.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }
        const templates = await getMessageTemplatesService(userProfile.clinicId);
        return { success: true, templates };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener plantillas.";
        return { success: false, error: errorMessage };
    }
}


export async function saveMessageTemplateAction(
  input: { type: MessageTemplateType; content: string },
  callingUserId: string
): Promise<ActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = MessageTemplateSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos de plantilla inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile?.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const templateData: Omit<MessageTemplate, 'id' | 'createdAt' | 'updatedAt'> = {
        clinicId: userProfile.clinicId,
        type: validation.data.type,
        content: validation.data.content,
        createdBy: callingUserId,
    };

    await saveMessageTemplateService(templateData);
    
    return { success: true, message: "Plantilla guardada exitosamente." };

  } catch (error) {
    console.error("Error en saveMessageTemplateAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al guardar la plantilla.";
    return { success: false, error: errorMessage };
  }
}
