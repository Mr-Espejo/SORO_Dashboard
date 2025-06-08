
'use server';

import { z } from 'zod';
import { getUserProfile, createUserProfile } from '@/services/firestoreService';
import type { AuthUserSyncData, UserProfile, UserProfileClient } from '@/types/firestore';
// Timestamp no es necesario aquí porque las funciones de servicio devuelven objetos con Timestamps,
// y los convertiremos a strings.

const AuthUserSyncDataSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email().nullable(),
  displayName: z.string().nullable(),
  photoURL: z.string().url().nullable(),
});

interface SyncUserProfileResult {
  success: boolean;
  profile?: UserProfileClient | null; // Usar UserProfileClient
  error?: string;
  isNewUser?: boolean;
}

// Helper para convertir UserProfile con Timestamps a UserProfileClient con ISO strings
function toUserProfileClient(profile: UserProfile): UserProfileClient {
  return {
    ...profile,
    createdAt: profile.createdAt.toDate().toISOString(),
    updatedAt: profile.updatedAt.toDate().toISOString(),
  };
}

export async function syncUserProfile(
  userData: AuthUserSyncData
): Promise<SyncUserProfileResult> {
  const validation = AuthUserSyncDataSchema.safeParse(userData);
  if (!validation.success) {
    return { success: false, error: "Datos de usuario inválidos." };
  }

  const { uid, email, displayName, photoURL } = validation.data;

  if (!email) {
    return { success: false, error: "El correo electrónico del usuario es requerido para sincronizar el perfil." };
  }

  try {
    let userProfileDoc = await getUserProfile(uid); // Devuelve UserProfile (con Timestamps) o null
    let isNewUser = false;

    if (!userProfileDoc) {
      const newUserProfileData = {
        email,
        displayName,
        photoURL,
        clinicId: uid, 
        role: 'admin' as UserProfile['role'],
      };
      userProfileDoc = await createUserProfile(uid, newUserProfileData); // Devuelve UserProfile (con Timestamps)
      isNewUser = true;
    }
    
    if (userProfileDoc) {
      const clientProfile = toUserProfileClient(userProfileDoc);
      return { success: true, profile: clientProfile, isNewUser };
    }
    // Este caso teóricamente no debería ocurrir si userProfileDoc se obtiene o crea correctamente.
    // createUserProfile devuelve UserProfile, no UserProfile | null.
    return { success: false, error: "No se pudo obtener o crear el perfil de usuario.", isNewUser: false };

  } catch (error) {
    console.error("Error en syncUserProfile:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al sincronizar el perfil de usuario.";
    return { success: false, error: errorMessage };
  }
}
