

'use server';

import { z } from 'zod';
import { getUserProfile } from '@/services/firestoreService';
import { 
  createAppointment as createAppointmentService,
  deleteAppointment as deleteAppointmentService,
  getAppointmentsByDateRange as getAppointmentsByDateRangeService,
  getUpcomingAppointments as getUpcomingAppointmentsService,
  getAppointmentsByPatient as getAppointmentsByPatientService,
  updateAppointment as updateAppointmentService,
  createActivityLog,
  isSlotAvailable as isSlotAvailableService,
  getPatient as getPatientService,
  updatePastAppointmentsToCompleted,
  updatePatient as updatePatientService, 
  getOutgoingMessagesForAppointments,
} from '@/services/firestoreService';
import type { AppointmentCreateInput, AppointmentClient, AppointmentStatus, ReminderStatus } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';
import { addMonths, getDay, setDate, differenceInDays } from 'date-fns';
import { startOfDay, endOfDay } from 'date-fns-tz';


const AppointmentCreateInputSchema = z.object({
  patientId: z.string().min(1, "El ID del paciente es requerido."),
  patientName: z.string().min(1, "El nombre del paciente es requerido."),
  service: z.string().min(1, "El servicio es requerido."),
  startDateTime: z.string().refine(val => !isNaN(Date.parse(val)), "Fecha/hora de inicio inválida."),
  endDateTime: z.string().refine(val => !isNaN(Date.parse(val)), "Fecha/hora de fin inválida."),
  notes: z.string().optional(),
  staffId: z.string().optional(),
  staffName: z.string().optional(),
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

function findClosestDayOfWeek(targetDate: Date, targetDayOfWeek: number): Date {
    const month = targetDate.getMonth();
    const year = targetDate.getFullYear();
    let closestDate = targetDate;
    let minDiff = Infinity;

    for (let i = -4; i <= 4; i++) {
        const testDate = new Date(targetDate.getTime());
        testDate.setDate(testDate.getDate() + i);

        if (testDate.getMonth() === month && testDate.getFullYear() === year) {
            if (getDay(testDate) === targetDayOfWeek) {
                const diff = Math.abs(differenceInDays(testDate, targetDate));
                if (diff < minDiff) {
                    minDiff = diff;
                    closestDate = testDate;
                }
            }
        }
    }
    return closestDate;
}

export async function createAppointmentAction(
  input: AppointmentCreateInput & { repeatMonthly?: boolean },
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
    
    let { staffId, staffName, repeatMonthly } = input;
    const { startDateTime, endDateTime, ...restOfInput } = validation.data;
    const initialStartDate = new Date(startDateTime);
    const initialEndDate = new Date(endDateTime);

    if (repeatMonthly) {
        // First, ensure a doctor is assigned for recurring appointments
        if (!staffId) {
            return { success: false, error: "El doctor es requerido para citas recurrentes." };
        }
        
        const appointmentPromises = [];
        const originalDayOfWeek = getDay(initialStartDate);
        const duration = initialEndDate.getTime() - initialStartDate.getTime();

        for (let i = 0; i < 12; i++) {
            const baseDateForMonth = addMonths(initialStartDate, i);
            const targetDate = findClosestDayOfWeek(baseDateForMonth, originalDayOfWeek);
            
            const monthStartDate = new Date(targetDate);
            monthStartDate.setHours(initialStartDate.getHours(), initialStartDate.getMinutes(), initialStartDate.getSeconds());
            const monthEndDate = new Date(monthStartDate.getTime() + duration);

            const slotIsAvailable = await isSlotAvailableService(userProfile.clinicId, staffId, monthStartDate, monthEndDate);
            if (!slotIsAvailable) {
                return { success: false, error: `El doctor no está disponible para la fecha ${monthStartDate.toLocaleDateString()}. No se pudieron crear las citas recurrentes.` };
            }

            const appointmentToCreate = {
                ...restOfInput,
                staffId: staffId,
                staffName: staffName,
                startDateTime: Timestamp.fromDate(monthStartDate),
                endDateTime: Timestamp.fromDate(monthEndDate),
                notes: `${restOfInput.notes || ''} (Cita recurrente ${i + 1}/12)`.trim(),
                clinicId: userProfile.clinicId,
                createdBy: callingUserId,
            };
            appointmentPromises.push(createAppointmentService(appointmentToCreate));
        }
        await Promise.all(appointmentPromises);

        await createActivityLog({
            clinicId: userProfile.clinicId,
            userId: callingUserId,
            userDisplayName: userProfile.displayName || userProfile.email,
            type: 'appointment_created',
            message: `Agendadas 12 citas recurrentes para ${validation.data.patientName} iniciando el ${initialStartDate.toLocaleDateString()}.`,
        });

        // Also update the patient to not be in waiting list anymore
        await updatePatientService(validation.data.patientId, userProfile.clinicId, { isWaiting: false });

        return { success: true, message: "12 citas recurrentes creadas exitosamente." };

    } else {
        const appointmentToCreate = {
            ...restOfInput,
            staffId: staffId,
            staffName: staffName,
            startDateTime: Timestamp.fromDate(initialStartDate),
            endDateTime: Timestamp.fromDate(initialEndDate),
            clinicId: userProfile.clinicId,
            createdBy: callingUserId,
        };
        const createdAppointment = await createAppointmentService(appointmentToCreate);

        await updatePatientService(validation.data.patientId, userProfile.clinicId, { isWaiting: false });

        await createActivityLog({
            clinicId: userProfile.clinicId,
            userId: callingUserId,
            userDisplayName: userProfile.displayName || userProfile.email,
            type: 'appointment_created',
            message: `Nueva cita agendada para ${validation.data.patientName} a las ${initialStartDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}.`,
        });

        return { success: true, appointmentId: createdAppointment.id, message: "Cita creada exitosamente." };
    }

  } catch (error) {
    console.error("Error en createAppointmentAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear la cita.";
    return { success: false, error: errorMessage };
  }
}

interface DeleteAppointmentResult {
  success: boolean;
  message?: string;
  error?: string;
}

export async function deleteAppointmentAction(
  appointmentId: string,
  callingUserId: string
): Promise<DeleteAppointmentResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  if (!appointmentId) {
    return { success: false, error: "ID de cita no proporcionado." };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    await deleteAppointmentService(appointmentId, userProfile.clinicId);
    
    await createActivityLog({
      clinicId: userProfile.clinicId,
      userId: callingUserId,
      userDisplayName: userProfile.displayName || userProfile.email,
      type: 'appointment_deleted',
      message: `Cita (ID: ${appointmentId}) eliminada por ${userProfile.displayName || userProfile.email}.`,
    });

    return { success: true, message: "Cita eliminada exitosamente." };
  } catch (error) {
    console.error("Error en deleteAppointmentAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al eliminar la cita.";
    return { success: false, error: errorMessage };
  }
}

interface UpdateStatusResult {
    success: boolean;
    message?: string;
    error?: string;
}

export async function updateAppointmentStatusAction(
    appointmentId: string,
    status: AppointmentStatus,
    callingUserId: string
): Promise<UpdateStatusResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    if (!appointmentId || !status) {
        return { success: false, error: "ID de cita o nuevo estado no proporcionado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        await updateAppointmentService(appointmentId, userProfile.clinicId, { status });
        
        return { success: true, message: "Estado de la cita actualizado." };

    } catch (error) {
        console.error("Error en updateAppointmentStatusAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el estado de la cita.";
        return { success: false, error: errorMessage };
    }
}


interface GetAppointmentsResult {
  success: boolean;
  appointments?: AppointmentClient[];
  error?: string;
}

export async function getAppointmentsByDayAction(
  dateString: string, 
  timeZone: string,
  callingUserId: string
): Promise<GetAppointmentsResult> {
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
    
    // Get the user's configured timezone, or fallback to the provided one or a default
    const effectiveTimeZone = userProfile.clinicProfile?.timezone || timeZone || 'America/Bogota';

    await updatePastAppointmentsToCompleted(userProfile.clinicId);

    const targetDate = new Date(dateString);
    const startDate = startOfDay(targetDate, { timeZone: effectiveTimeZone });
    const endDate = endOfDay(targetDate, { timeZone: effectiveTimeZone });
    
    const allAppointments = await getAppointmentsByDateRangeService(userProfile.clinicId, startDate, endDate);
    
    return { success: true, appointments: allAppointments };

  } catch (error) {
    console.error("Error en getAppointmentsByDayAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener las citas.";
    return { success: false, error: errorMessage };
  }
}

export async function getAppointmentsByDateRangeAction(
  callingUserId: string,
  startDate: Date,
  endDate: Date
): Promise<GetAppointmentsResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  
  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const appointments = await getAppointmentsByDateRangeService(userProfile.clinicId, startDate, endDate);
    
    // Enrich with reminder status
    const appointmentIds = appointments.map(a => a.id);
    const reminderStatuses = await getOutgoingMessagesForAppointments(userProfile.clinicId, appointmentIds);
    
    const enrichedAppointments = appointments.map(apt => ({
      ...apt,
      reminderStatus: reminderStatuses[apt.id] || 'none',
    }));

    return { success: true, appointments: enrichedAppointments };
  } catch (error) {
    console.error("Error en getAppointmentsByDateRangeAction:", error);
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

interface GetAppointmentsByPatientResult {
  success: boolean;
  appointments?: AppointmentClient[];
  error?: string;
}

export async function getAppointmentsByPatientAction(
  patientId: string,
  callingUserId: string
): Promise<GetAppointmentsByPatientResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }
  if (!patientId) {
    return { success: false, error: "ID de paciente no proporcionado." };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const appointments = await getAppointmentsByPatientService(userProfile.clinicId, patientId);
    return { success: true, appointments };
  } catch (error) {
    console.error("Error en getAppointmentsByPatientAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener las citas del paciente.";
    return { success: false, error: errorMessage };
  }
}
