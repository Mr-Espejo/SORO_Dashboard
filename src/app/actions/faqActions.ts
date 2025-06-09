
'use server';

import { z } from 'zod';
import { getUserProfile, createFaq as createFaqService } from '@/services/firestoreService';
import type { FAQ } from '@/types/firestore';

const FaqCreateInputSchema = z.object({
  question: z.string().min(1, "La pregunta es requerida."),
  answer: z.string().min(1, "La respuesta es requerida."),
});

export type FaqCreateInput = z.infer<typeof FaqCreateInputSchema>;

interface CreateFaqActionResult {
  success: boolean;
  faqId?: string;
  message?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function createFaqAction(
  input: FaqCreateInput,
  callingUserId: string
): Promise<CreateFaqActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = FaqCreateInputSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos de FAQ inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const faqToCreate: Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'> = {
      question: validation.data.question,
      answer: validation.data.answer,
      clinicId: userProfile.clinicId, // Use clinicId from user's profile
      createdBy: callingUserId,
      isActive: true, // Default to active
      category: "General", // Default category
    };

    const createdFaq = await createFaqService(faqToCreate);
    return { success: true, faqId: createdFaq.id, message: "Pregunta Frecuente guardada exitosamente." };
  } catch (error) {
    console.error("Error en createFaqAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al guardar la FAQ.";
    return { success: false, error: errorMessage };
  }
}
