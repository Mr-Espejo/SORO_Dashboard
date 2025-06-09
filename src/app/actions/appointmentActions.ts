
'use server';

import { z } from 'zod';
import { getUserProfile } from '@/services/firestoreService';
import { 
  createAppointment as createAppointmentService,
  getAppointmentsByDateRange as getAppointmentsByDateRangeService,
  getUpcomingAppointments as getUpcomingAppointmentsService
} from '@/services/firestoreService';
import type { Appointment, AppointmentCreateInput, AppointmentClient } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

// Zod Schema para la creación de citas (validación de entrada de la Server Action)
const AppointmentCreateInputSchema = z.object({
  patientId: z.string().min(1, "El ID del paciente es requerido."),
  patientName: z.string().min(1, "El nombre del paciente es requerido."),
  service: z.string().min(1, "El servicio es requerido."),
  startDateTime: z.string().refine(val => !isNaN(Date.parse(val)), "Fecha/hora de inicio inválida."),
  endDateTime: z.string().refine(val => !isNaN(Date.parse(val)), "Fecha/hora de fin inválida."),
  notes: z.string().optional(),
}).refine(data => new Date(data.endDateTime) > new Date(data.startDateTime), {
  message: "La fecha/hora de fin debe ser posterior a la fecha/hora de inicio.",
  path: ["endDateTime"],
});

interface CreateAppointmentActionResult {
  success: boolean;
  appointmentId?: string;
  message?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

// Helper para convertir Appointment a AppointmentClient (serializar Timestamps)
function toAppointmentClient(appointment: Appointment): AppointmentClient {
  if (!appointment.id) {
    throw new Error("Appointment ID is missing for client conversion");
  }
  return {
    ...appointment,
    id: appointment.id,
    startDateTime: appointment.startDateTime.toDate().toISOString(),
    endDateTime: appointment.endDateTime.toDate().toISOString(),
    createdAt: appointment.createdAt.toDate().toISOString(),
    updatedAt: appointment.updatedAt.toDate().toISOString(),
  };
}


export async function createAppointmentAction(
  input: AppointmentCreateInput,
  callingUserId: string
): Promise<CreateAppointmentActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = AppointmentCreateInputSchema.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos de la cita inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const { startDateTime, endDateTime, ...restOfInput } = validation.data;

    const appointmentToCreate: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'status'> = {
      ...restOfInput,
      startDateTime: Timestamp.fromDate(new Date(startDateTime)),
      endDateTime: Timestamp.fromDate(new Date(endDateTime)),
      clinicId: userProfile.clinicId,
      createdBy: callingUserId,
    };

    const createdAppointment = await createAppointmentService(appointmentToCreate);
    return { success: true, appointmentId: createdAppointment.id, message: "Cita creada exitosamente." };
  } catch (error) {
    console.error("Error en createAppointmentAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear la cita.";
    return { success: false, error: errorMessage };
  }
}

interface GetAppointmentsByDayResult {
  success: boolean;
  appointments?: AppointmentClient[];
  error?: string;
}

export async function getAppointmentsByDayAction(
  dateString: string, // YYYY-MM-DD
  callingUserId: string
): Promise<GetAppointmentsByDayResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  if (!dateString || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return { success: false, error: "Formato de fecha inválido. Use YYYY-MM-DD." };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const targetDate = new Date(dateString + 'T00:00:00'); // Ensure parsing in local timezone initially, then UTC
    const startDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
    const endDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);

    const appointmentsDocs = await getAppointmentsByDateRangeService(userProfile.clinicId, startDate, endDate);
    const clientAppointments = appointmentsDocs.map(doc => toAppointmentClient(doc as Appointment));
    
    return { success: true, appointments: clientAppointments };
  } catch (error) {
    console.error("Error en getAppointmentsByDayAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener las citas.";
    return { success: false, error: errorMessage };
  }
}

interface GetUpcomingAppointmentsCountResult {
    success: boolean;
    count?: number;
    error?: string;
}

export async function getUpcomingAppointmentsCountAction(callingUserId: string): Promise<GetUpcomingAppointmentsCountResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
        return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const upcomingAppointments = await getUpcomingAppointmentsService(userProfile.clinicId);
        return { success: true, count: upcomingAppointments.length };
    } catch (error) {
        console.error("Error en getUpcomingAppointmentsCountAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al contar las citas próximas.";
        return { success: false, error: errorMessage };
    }
}
