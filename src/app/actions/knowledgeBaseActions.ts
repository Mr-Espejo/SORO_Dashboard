
'use server';

import { z } from 'zod';
import { getUserProfile, saveKnowledgeBase as saveKnowledgeBaseService } from '@/services/firestoreService';
// import { auth } from '@/lib/firebase'; // Necesario para obtener el usuario actual, pero problemático en SA

// Nota: Obtener auth.currentUser directamente en Server Actions es complejo.
// La estrategia más común es:
// 1. Usar Firebase Admin SDK (si este fuera un backend separado).
// 2. Usar un sistema de sesión (ej. next-auth con un adaptador de Firebase, o cookies de sesión de Firebase).
// 3. Que el cliente pase el user ID token y verificarlo en el servidor.
// Para este ejemplo, asumiremos que `callingUserId` es pasado por el cliente y
// las Reglas de Seguridad de Firestore son la principal línea de defensa para la autorización.

const SaveKnowledgeBaseSchema = z.object({
  content: z.string().min(10, { message: "La base de conocimientos debe tener al menos 10 caracteres." }).max(50000, { message: "La base de conocimientos no puede exceder los 50000 caracteres." }),
});

interface ActionResult {
  success: boolean;
  message?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function saveKnowledgeBaseAction(
  params: { content: string },
  callingUserId: string // UID del usuario que realiza la acción
): Promise<ActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = SaveKnowledgeBaseSchema.safeParse(params);
  if (!validation.success) {
    return { success: false, error: "Datos inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    // Se verifica que el perfil del usuario exista.
    if (!userProfile) {
      return { success: false, error: "Perfil de usuario no encontrado." };
    }

    // Usar callingUserId como clinicId para la base de conocimientos,
    // y también como el userId para lastUpdatedBy.
    await saveKnowledgeBaseService(callingUserId, validation.data.content, callingUserId);
    
    return { success: true, message: "Base de conocimientos guardada exitosamente." };
  } catch (error) {
    console.error("Error en saveKnowledgeBaseAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al guardar la base de conocimientos.";
    return { success: false, error: errorMessage };
  }
}
