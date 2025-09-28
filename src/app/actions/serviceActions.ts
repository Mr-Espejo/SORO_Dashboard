
'use server';

import { z } from 'zod';
import { getUserProfile } from '@/services/firestoreService';
import { 
  createService as createServiceService,
  getServicesByClinic as getServicesByClinicService,
  deleteService as deleteServiceService,
  updateService as updateServiceService,
} from '@/services/firestoreService';
import type { ServiceClient, ServiceCreateInput, ServiceUpdateInput } from '@/types/firestore';

const ServiceCreateSchema = z.object({
  name: z.string().min(3, "El nombre del servicio es requerido (mín. 3 caracteres).").max(100, "El nombre no puede exceder 100 caracteres."),
  description: z.string().max(300, "La descripción no puede exceder 300 caracteres.").optional(),
  duration: z.coerce.number().positive("La duración debe ser un número positivo.").optional(),
});

interface CreateServiceResult {
  success: boolean;
  serviceId?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function createServiceAction(
  input: ServiceCreateInput,
  callingUserId: string
): Promise<CreateServiceResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = ServiceCreateSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos del servicio inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const createdService = await createServiceService(userProfile.clinicId, validation.data);
    return { success: true, serviceId: createdService.id };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear el servicio.";
    return { success: false, error: errorMessage };
  }
}

interface GetServicesResult {
  success: boolean;
  services?: ServiceClient[];
  error?: string;
}

export async function getServicesAction(callingUserId: string): Promise<GetServicesResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const services = await getServicesByClinicService(userProfile.clinicId);
        return { success: true, services };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener los servicios.";
        return { success: false, error: errorMessage };
    }
}

interface DeleteServiceResult {
    success: boolean;
    error?: string;
}

export async function deleteServiceAction(serviceId: string, callingUserId: string): Promise<DeleteServiceResult> {
    if (!callingUserId || !serviceId) {
        return { success: false, error: "Faltan parámetros requeridos." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        await deleteServiceService(serviceId, userProfile.clinicId);
        return { success: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al eliminar el servicio.";
        return { success: false, error: errorMessage };
    }
}


interface UpdateServiceResult {
  success: boolean;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function updateServiceAction(
  serviceId: string,
  input: ServiceUpdateInput,
  callingUserId: string
): Promise<UpdateServiceResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  if (!serviceId) {
    return { success: false, error: "ID de servicio no proporcionado." };
  }

  const validation = ServiceCreateSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos del servicio inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    await updateServiceService(serviceId, userProfile.clinicId, validation.data);
    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el servicio.";
    return { success: false, error: errorMessage };
  }
}

    