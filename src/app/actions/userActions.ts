
'use server';

import { z } from 'zod';
import { 
  getUserProfile, 
  createUserProfile, 
  getAllUsersByClinic, 
  updateUserProfile as updateUserProfileService,
  findInvitationByEmail,
  createInvitation,
  deleteInvitation,
  getPendingInvitationsByClinic,
} from '@/services/firestoreService';
import type { AuthUserSyncData, UserProfileClient, UserProfile, UserRole, UserInvitationClient } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

const AuthUserSyncDataSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email().nullable(),
  displayName: z.string().nullable(),
  photoURL: z.string().url().nullable(),
});

const StaffUpdateInputSchema = z.object({
  isDoctor: z.boolean(),
  specialty: z.string().optional(),
});

const InviteUserSchema = z.object({
    email: z.string().email({ message: "El correo electrónico no es válido." }),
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
    let userProfile = await getUserProfile(uid);
    let isNewUser = false;

    if (!userProfile) {
      isNewUser = true;
      const invitation = await findInvitationByEmail(email);
      const clinicId = invitation ? invitation.clinicId : uid; // Use inviter's clinicId or new one
      const role = invitation ? invitation.role : 'admin';

      const newUserProfileData = {
        email,
        displayName,
        photoURL,
        clinicId, 
        role,
      };
      userProfile = await createUserProfile(uid, newUserProfileData);

      if (invitation) {
        await deleteInvitation(invitation.id);
      }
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
  data: { isDoctor: boolean; specialty?: string },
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
      specialty: validation.data.specialty || '',
    };
    
    await updateUserProfileService(targetUserId, { staffInfo });
    
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el personal.";
    return { success: false, error: errorMessage };
  }
}

interface InviteUserResult {
    success: boolean;
    error?: string;
}
export async function inviteUserAction(email: string, role: UserRole, callingUserId: string): Promise<InviteUserResult> {
    if(!callingUserId) {
        return { success: false, error: 'Usuario no autenticado.'};
    }

    const validation = InviteUserSchema.safeParse({ email, role });
    if (!validation.success) {
        return { success: false, error: validation.error.errors.map(e => e.message).join(', ') };
    }

    try {
        const adminProfile = await getUserProfile(callingUserId);
        if (!adminProfile || adminProfile.role !== 'admin') {
            return { success: false, error: 'Solo los administradores pueden invitar usuarios.' };
        }
        
        const existingInvitation = await findInvitationByEmail(email);
        if (existingInvitation && existingInvitation.clinicId === adminProfile.clinicId) {
            return { success: false, error: 'Ya existe una invitación pendiente para este correo.'};
        }
        
        // You might want to check if a user with this email already exists in any clinic
        // For now, we keep it simple.

        await createInvitation({
            email,
            role,
            clinicId: adminProfile.clinicId,
            invitedBy: callingUserId,
            status: 'pending',
            createdAt: Timestamp.now()
        });
        
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear la invitación.";
        return { success: false, error: errorMessage };
    }
}


interface GetPendingInvitesResult {
    success: boolean;
    invitations?: UserInvitationClient[];
    error?: string;
}

export async function getPendingInvitesAction(callingUserId: string): Promise<GetPendingInvitesResult> {
    if(!callingUserId) {
        return { success: false, error: 'Usuario no autenticado.'};
    }
    
    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile) {
            return { success: false, error: 'Perfil de usuario no encontrado.' };
        }
        
        const invitations = await getPendingInvitationsByClinic(userProfile.clinicId);
        return { success: true, invitations };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener invitaciones.";
        return { success: false, error: errorMessage };
    }
}
