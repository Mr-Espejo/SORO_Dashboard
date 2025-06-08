
'use server';

import { z } from 'zod';
import { getUserProfile, createUserProfile } from '@/services/firestoreService';
import type { AuthUserSyncData, UserProfile } from '@/types/firestore';

const AuthUserSyncDataSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email().nullable(),
  displayName: z.string().nullable(),
  photoURL: z.string().url().nullable(),
});

interface SyncUserProfileResult {
  success: boolean;
  profile?: UserProfile | null;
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
    // Email es necesario para crear el perfil en nuestro modelo actual
    return { success: false, error: "El correo electrónico del usuario es requerido para sincronizar el perfil." };
  }

  try {
    let userProfile = await getUserProfile(uid);
    let isNewUser = false;

    if (!userProfile) {
      // Perfil no existe, crearlo.
      // Para un nuevo usuario, su clinicId es su propio uid, y el rol es admin.
      const newUserProfileData = {
        email,
        displayName,
        photoURL,
        clinicId: uid, // El UID del usuario es el ID de su clínica.
        role: 'admin' as UserProfile['role'],
      };
      userProfile = await createUserProfile(uid, newUserProfileData);
      isNewUser = true;
    } else {
      // Opcional: Lógica para actualizar el perfil si displayName o photoURL han cambiado.
      // Por ahora, solo verificamos la existencia.
      // Ejemplo de actualización:
      // if (userProfile.displayName !== displayName || userProfile.photoURL !== photoURL) {
      //   await updateUserProfile(uid, { displayName, photoURL });
      //   userProfile = { ...userProfile, displayName, photoURL, updatedAt: Timestamp.now() }; // Actualizar localmente para el retorno
      // }
    }
    
    return { success: true, profile: userProfile, isNewUser };
  } catch (error) {
    console.error("Error en syncUserProfile:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al sincronizar el perfil de usuario.";
    return { success: false, error: errorMessage };
  }
}
