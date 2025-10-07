

'use server';

import { z } from 'zod';
import { 
  getUserProfile, 
  createUserProfile, 
  getAllUsersByClinic, 
  updateUserProfile as updateUserProfileService,
  createDoctor as createDoctorService, // Importar la función para crear doctores
} from '@/services/firestoreService';
import type { AuthUserSyncData, UserProfileClient, UserProfile, ClinicHours, ClinicProfile } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

const AuthUserSyncDataSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email().nullable(),
  displayName: z.string().nullable(),
  photoURL: z.string().url().nullable(),
});

const StaffUpdateInputSchema = z.object({
  isDoctor: z.boolean(),
  specialties: z.array(z.string()).optional(),
});

const AutomationsConfigSchema = z.object({
  remindersEnabled: z.boolean(),
  reviewsEnabled: z.boolean(),
  googleReviewLink: z.string().url("Debe ser un enlace URL válido.").optional().or(z.literal('')),
});


const ClinicProfileUpdateSchema = z.object({
    name: z.string().min(3, "El nombre de la clínica debe tener al menos 3 caracteres."),
    email: z.string().email("El correo electrónico de contacto no es válido."),
    address: z.string().optional(),
    timezone: z.string().optional(),
    automations: AutomationsConfigSchema.optional(),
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
      // For a new user, their clinicId is their own UID, and they are the admin.
      const clinicId = uid; 
      const role = 'admin';

      const newUserProfileData = {
        email,
        displayName,
        photoURL,
        clinicId, 
        role,
        // Initialize clinicProfile for a new user
        clinicProfile: {
          name: displayName ? `${displayName}'s Clinic` : 'Mi Clínica',
          email: email,
          address: '',
          timezone: 'America/Bogota', // Default timezone
        }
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

interface GetStaffResult {
  success: boolean;
  staff?: UserProfileClient[];
  error?: string;
}

export async function getStaffAction(callingUserId: string): Promise<GetStaffResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    const staff = await getAllUsersByClinic(userProfile.clinicId);
    return { success: true, staff };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener el personal.";
    return { success: false, error: errorMessage };
  }
}

interface UpdateStaffInfoResult {
  success: boolean;
  error?: string;
}

export async function updateStaffInfoAction(
  targetUserId: string,
  data: { isDoctor: boolean; specialties?: string[] },
  callingUserId: string
): Promise<UpdateStaffInfoResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = StaffUpdateInputSchema.safeParse(data);
  if (!validation.success) {
    return { success: false, error: "Datos para actualizar inválidos." };
  }

  try {
    const callingUserProfile = await getUserProfile(callingUserId);
    const targetUserProfile = await getUserProfile(targetUserId);

    if (!callingUserProfile || !targetUserProfile) {
      return { success: false, error: "No se pudo encontrar el perfil de uno de los usuarios." };
    }
    if (callingUserProfile.clinicId !== targetUserProfile.clinicId) {
      return { success: false, error: "No tienes permiso para modificar a este usuario." };
    }
    if(callingUserProfile.role !== 'admin'){
        return { success: false, error: "Solo los administradores pueden modificar la información del personal." };
    }

    const staffInfo: UserProfile['staffInfo'] = {
      isDoctor: validation.data.isDoctor,
      specialties: validation.data.specialties || [],
    };
    
    await updateUserProfileService(targetUserId, { staffInfo });

    // This part is now redundant if the bot reads from `users` collection,
    // but we keep it for potential compatibility with other systems
    // that might look at the `doctors` collection directly.
    if (staffInfo.isDoctor && targetUserProfile.displayName) {
        // This is a simplified logic. Ideally, you would check if a doctor
        // with this 'userId' or 'email' already exists in the 'doctors' collection to avoid duplicates.
        // For now, we assume createDoctorService handles this or we create a new entry.
        await createDoctorService(callingUserProfile.clinicId, {
            name: targetUserProfile.displayName,
            specialties: staffInfo.specialties || ['Especialidad no definida'],
            email: targetUserProfile.email,
        });
    }
    
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el personal.";
    return { success: false, error: errorMessage };
  }
}

// --- Clinic Hours & Profile Actions ---

interface UpdateHoursResult {
  success: boolean;
  error?: string;
}

export async function updateClinicHoursAction(hours: ClinicHours, callingUserId: string): Promise<UpdateHoursResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  // In a real app, the clinicId would be obtained from the `callingUserId` profile for security.
  // Here, since the admin is the clinic owner, their UID is the document ID to update.
  const adminId = callingUserId;

  try {
    // Validating 'hours' data with Zod would be good practice here.
    await updateUserProfileService(adminId, { clinicHours: hours });
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar los horarios.";
    return { success: false, error: errorMessage };
  }
}

interface UpdateProfileResult {
  success: boolean;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function updateClinicProfileInfoAction(profile: Partial<ClinicProfile>, callingUserId: string): Promise<UpdateProfileResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    const validation = ClinicProfileUpdateSchema.partial().safeParse(profile);
    if (!validation.success) {
        return { success: false, error: "Datos del perfil inválidos.", errorDetails: validation.error.issues };
    }
    
    const adminId = callingUserId;
    try {
        await updateUserProfileService(adminId, { clinicProfile: validation.data });
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el perfil.";
        return { success: false, error: errorMessage };
    }
}
