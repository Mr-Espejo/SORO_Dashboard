
'use server';

import { z } from 'zod';
import { getUserProfile, getDoctor as getDoctorService } from '@/services/firestoreService';
import { 
  createDoctor as createDoctorService,
  getDoctorsByClinic as getDoctorsByClinicService,
  updateDoctor as updateDoctorService,
  deleteDoctor as deleteDoctorService,
} from '@/services/firestoreService';
import type { DoctorCreateInput, DoctorClient, ClinicHours } from '@/types/firestore';

const DoctorCreateSchema = z.object({
  name: z.string().min(3, "El nombre es requerido."),
  specialties: z.array(z.string()).min(1, "Debe seleccionar al menos una especialidad."),
  email: z.string().email("El correo no es válido.").optional().or(z.literal('')),
  phone: z.string().optional(),
});


interface CreateDoctorActionResult {
  success: boolean;
  doctorId?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function createDoctorAction(
  input: DoctorCreateInput,
  callingUserId: string
): Promise<CreateDoctorActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = DoctorCreateSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos del doctor inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const doctorToCreate = {
        ...validation.data,
        workingHours: userProfile.clinicHours, // Default to clinic hours
    };

    const createdDoctor = await createDoctorService(userProfile.clinicId, doctorToCreate);
    return { success: true, doctorId: createdDoctor.id };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear el doctor.";
    return { success: false, error: errorMessage };
  }
}

interface GetDoctorsActionResult {
  success: boolean;
  doctors?: DoctorClient[];
  error?: string;
}

export async function getDoctorsAction(callingUserId: string): Promise<GetDoctorsActionResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const doctors = await getDoctorsByClinicService(userProfile.clinicId);
        return { success: true, doctors };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener los doctores.";
        return { success: false, error: errorMessage };
    }
}

interface GetDoctorActionResult {
    success: boolean;
    doctor?: DoctorClient;
    error?: string;
}

export async function getDoctorAction(doctorId: string, callingUserId: string): Promise<GetDoctorActionResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }
        const doctor = await getDoctorService(doctorId, userProfile.clinicId);
        if (!doctor) {
            return { success: false, error: "Doctor no encontrado." };
        }
        return { success: true, doctor };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener el doctor.";
        return { success: false, error: errorMessage };
    }
}

interface UpdateHoursResult {
  success: boolean;
  error?: string;
}

export async function updateDoctorHoursAction(doctorId: string, hours: ClinicHours, callingUserId: string): Promise<UpdateHoursResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }
    
    // Server-side validation of hours object could be added here with Zod.

    await updateDoctorService(doctorId, userProfile.clinicId, { workingHours: hours });
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar los horarios del doctor.";
    return { success: false, error: errorMessage };
  }
}

interface DeleteDoctorResult {
    success: boolean;
    message?: string;
    error?: string;
}

export async function deleteDoctorAction(doctorId: string, callingUserId: string): Promise<DeleteDoctorResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    if (!doctorId) {
        return { success: false, error: "ID de doctor no proporcionado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        await deleteDoctorService(doctorId, userProfile.clinicId);
        
        return { success: true, message: "Doctor eliminado exitosamente." };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al eliminar el doctor.";
        return { success: false, error: errorMessage };
    }
}
    
