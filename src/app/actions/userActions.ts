

'use server';

import { z } from 'zod';
import { 
  getUserProfile, 
  createUserProfile as createUserProfileService,
  getAllUsersByClinic, 
  updateUserProfile as updateUserProfileService,
  createDoctor as createDoctorService,
  createInvitation as createInvitationService,
  getInvitationByEmail as getInvitationByEmailService,
  updateInvitationStatus,
} from '@/services/firestoreService';
import type { AuthUserSyncData, UserProfileClient, UserProfile, ClinicHours, ClinicProfile, UserRole } from '@/types/firestore';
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

const InviteUserSchema = z.object({
  email: z.string().email({ message: 'Correo electrónico inválido.' }),
  role: z.enum(['admin', 'staff', 'patient_manager']),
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
    const existingProfile = await getUserProfile(uid);

    if (existingProfile) {
      return { success: true, profile: existingProfile, isNewUser: false };
    }

    // New user logic
    let newUserProfile: UserProfileClient | null = null;
    const invitation = await getInvitationByEmailService(email);

    if (invitation) {
      // User was invited, join existing clinic
      const newUserProfileData: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'> = {
        email,
        displayName,
        photoURL,
        clinicId: invitation.clinicId,
        role: invitation.role,
      };
      newUserProfile = await createUserProfileService(uid, newUserProfileData);
      await updateInvitationStatus(invitation.id, 'accepted');
    } else {
      // Not invited, create a new clinic for this user (they become admin)
      const newUserProfileData: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'> = {
        email,
        displayName,
        photoURL,
        clinicId: uid, // User's own UID becomes the clinic ID
        role: 'admin' as UserRole,
        clinicProfile: {
          name: displayName ? `${displayName}'s Clinic` : 'Mi Clínica',
          email: email,
          address: '',
          timezone: 'America/Bogota',
        }
      };
      newUserProfile = await createUserProfileService(uid, newUserProfileData);
    }
    
    if (newUserProfile) {
      return { success: true, profile: newUserProfile, isNewUser: true };
    }

    return { success: false, error: "No se pudo obtener o crear el perfil de usuario." };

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

    if (staffInfo.isDoctor && targetUserProfile.displayName) {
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
  const adminId = callingUserId;

  try {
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

export async function updateClinicProfileInfoAction(profileChanges: Partial<ClinicProfile>, callingUserId: string): Promise<UpdateProfileResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    
    const adminId = callingUserId;

    try {
        // 1. Get the current, complete user profile
        const userProfile = await getUserProfile(adminId);
        if (!userProfile) {
            return { success: false, error: "Perfil de usuario no encontrado." };
        }

        // 2. Merge the existing clinicProfile with the new changes
        const existingClinicProfile = userProfile.clinicProfile || {};
        const mergedProfile = { ...existingClinicProfile, ...profileChanges };

        // 3. Validate the complete, merged profile data
        const validation = ClinicProfileUpdateSchema.partial().safeParse(mergedProfile);
        if (!validation.success) {
            return { success: false, error: "Datos del perfil inválidos.", errorDetails: validation.error.issues };
        }

        // 4. Save the complete, merged object back to Firestore
        await updateUserProfileService(adminId, { clinicProfile: mergedProfile });
        
        return { success: true };
        
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el perfil.";
        return { success: false, error: errorMessage };
    }
}


// --- Invitation Actions ---

interface InviteUserResult {
  success: boolean;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function inviteUserAction(
  data: { email: string; role: UserRole },
  callingUserId: string
): Promise<InviteUserResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = InviteUserSchema.safeParse(data);
  if (!validation.success) {
    return { success: false, error: "Datos de invitación inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId || userProfile.role !== 'admin') {
      return { success: false, error: "No tienes permisos para invitar usuarios." };
    }

    await createInvitationService({
      email: validation.data.email,
      role: validation.data.role,
      clinicId: userProfile.clinicId,
      invitedBy: callingUserId,
    });

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear la invitación.";
    return { success: false, error: errorMessage };
  }
}
