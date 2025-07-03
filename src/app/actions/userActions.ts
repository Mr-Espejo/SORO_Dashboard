
'use server';

import { z } from 'zod';
import { getUserProfile, createUserProfile } from '@/services/firestoreService';
import type { AuthUserSyncData, UserProfileClient } from '@/types/firestore';

const AuthUserSyncDataSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email().nullable(),
  displayName: z.string().nullable(),
  photoURL: z.string().url().nullable(),
});

interface SyncUserProfileResult {
  success: boolean;
  profile?: UserProfileClient | null;
  error?: string;
  isNewUser?: boolean;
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
    let userProfile = await getUserProfile(uid);
    let isNewUser = false;

    if (!userProfile) {
      isNewUser = true;
      const newUserProfileData = {
        email,
        displayName,
        photoURL,
        clinicId: uid, 
        role: 'admin' as const,
      };
      userProfile = await createUserProfile(uid, newUserProfileData);
    }
    
    if (userProfile) {
      return { success: true, profile: userProfile, isNewUser };
    }

    return { success: false, error: "No se pudo obtener o crear el perfil de usuario.", isNewUser: false };

  } catch (error) {
    console.error("Error en syncUserProfile:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al sincronizar el perfil de usuario.";
    return { success: false, error: errorMessage };
  }
}
