
'use server';

import { z } from 'zod';
import { getUserProfile } from '@/services/firestoreService';
import { 
  createDoctor as createDoctorService,
  getDoctorsByClinic as getDoctorsByClinicService,
} from '@/services/firestoreService';
import type { DoctorCreateInput, DoctorClient } from '@/types/firestore';

const DoctorCreateSchema = z.object({
  name: z.string().min(3, "El nombre es requerido."),
  specialty: z.string().min(3, "La especialidad es requerida."),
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

    const createdDoctor = await createDoctorService(userProfile.clinicId, validation.data);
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
