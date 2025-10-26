

'use server';

import { z } from 'zod';
import { 
    getUserProfile, 
    createPatient as createPatientService, 
    getPatientsByClinic as getPatientsByClinicService, 
    createActivityLog, 
    getPatientByPhone,
    getPatient as getPatientService,
    updatePatient as updatePatientService,
    deletePatient as deletePatientService,
    getAppointmentsByPatient,
} from '@/services/firestoreService';
import type { PatientCreateInput, PatientClient, Patient, PatientUpdateInput, AppointmentStatus, PatientStatus, AppointmentConfirmationStatus } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';
import { differenceInDays } from 'date-fns';

const PatientCreateInputSchemaClient = z.object({
  firstName: z.string().min(1, "El nombre es requerido."),
  lastName: z.string().min(1, "El apellido es requerido."),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de nacimiento debe estar en formato YYYY-MM-DD."),
  contact: z.object({
    email: z.string().email("Correo electrónico inválido.").optional().or(z.literal('')),
    phone: z.string().optional(),
  }).optional(),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    zipCode: z.string().optional(),
  }).optional(),
  medicalHistorySummary: z.string().optional(),
});

// Schema for bulk creation, allowing an array of patients
const PatientsBulkCreateSchema = z.array(PatientCreateInputSchemaClient);

const PatientUpdateInputSchema = PatientCreateInputSchemaClient.partial().extend({
    activeTreatment: z.object({
        isActive: z.boolean(),
        serviceId: z.string().optional().nullable(),
        serviceName: z.string().optional().nullable(),
        attendingDoctorId: z.string().optional().nullable(),
        attendingDoctorName: z.string().optional().nullable(),
    }).optional(),
    status: z.enum(['en_ruta', 'en_espera', 'por_retomar', 'en_riesgo', 'completado']).optional(),
    patientStatusNote: z.string().optional().nullable(),
});


interface CreatePatientActionResult {
  success: boolean;
  patientId?: string;
  message?: string;
  error?: string;
  errorDetails?: z.ZodIssue[];
}

export async function createPatientAction(
  input: PatientCreateInput, 
  callingUserId: string
): Promise<CreatePatientActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  const validation = PatientCreateInputSchemaClient.safeParse(input);
  if (!validation.success) {
    return { success: false, error: "Datos del paciente inválidos.", errorDetails: validation.error.issues };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    // Check for duplicates by phone number before creating
    if (validation.data.contact?.phone) {
        const existingPatient = await getPatientByPhone(userProfile.clinicId, validation.data.contact.phone);
        if (existingPatient) {
            return { success: false, error: `Ya existe un paciente con el número de teléfono ${validation.data.contact.phone}.` };
        }
    }


    const patientToCreate: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'> = {
      ...validation.data,
      dateOfBirth: Timestamp.fromDate(new Date(validation.data.dateOfBirth)), 
      clinicId: userProfile.clinicId,
      createdBy: callingUserId,
      contact: validation.data.contact || {}, 
      address: validation.data.address || {},
      activeTreatment: { isActive: false, serviceId: null, serviceName: null, attendingDoctorId: null, attendingDoctorName: null }, // Initialize active treatment
    };

    const createdPatient = await createPatientService(patientToCreate);

    // Create an activity log
    await createActivityLog({
      clinicId: userProfile.clinicId,
      userId: callingUserId,
      userDisplayName: userProfile.displayName || userProfile.email,
      type: 'patient_created',
      message: `Nuevo paciente registrado: ${validation.data.firstName} ${validation.data.lastName}.`,
    });

    return { success: true, patientId: createdPatient.id, message: "Paciente creado exitosamente." };
  } catch (error) {
    console.error("Error en createPatientAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear el paciente.";
    return { success: false, error: errorMessage };
  }
}

interface GetPatientsActionResult {
  success: boolean;
  patients?: PatientClient[];
  error?: string;
}

export async function getPatientsAction(callingUserId: string): Promise<GetPatientsActionResult> {
  if (!callingUserId) {
    return { success: false, error: "Usuario no autenticado." };
  }

  try {
    const userProfile = await getUserProfile(callingUserId);
    if (!userProfile || !userProfile.clinicId) {
      return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
    }

    const clientPatients = await getPatientsByClinicService(userProfile.clinicId);
    return { success: true, patients: clientPatients };
  } catch (error) {
    console.error("Error en getPatientsAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener los pacientes.";
    return { success: false, error: errorMessage };
  }
}


// --- BULK PATIENT CREATION ACTION ---

interface BulkCreatePatientsResult {
    success: boolean;
    createdCount: number;
    skippedCount: number;
    error?: string;
    errorDetails?: z.ZodIssue[];
}

export async function createPatientsInBulkAction(
    patientsData: PatientCreateInput[],
    callingUserId: string
): Promise<BulkCreatePatientsResult> {
    if (!callingUserId) {
        return { success: false, createdCount: 0, skippedCount: 0, error: "Usuario no autenticado." };
    }

    const validation = PatientsBulkCreateSchema.safeParse(patientsData);
    if (!validation.success) {
        return { success: false, createdCount: 0, skippedCount: 0, error: "Los datos de los pacientes son inválidos.", errorDetails: validation.error.issues };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, createdCount: 0, skippedCount: 0, error: "Perfil de usuario o ID de clínica no encontrado." };
        }
        
        const { clinicId } = userProfile;
        let createdCount = 0;
        let skippedCount = 0;
        
        for (const patientInput of validation.data) {
             // VERIFY DUPLICATE BY PHONE
             if (patientInput.contact?.phone) {
                const existingPatient = await getPatientByPhone(clinicId, patientInput.contact.phone);
                if (existingPatient) {
                    skippedCount++;
                    continue; // Skip this patient and move to the next one
                }
             }

             const patientToCreate: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'> = {
                ...patientInput,
                dateOfBirth: Timestamp.fromDate(new Date(patientInput.dateOfBirth)),
                clinicId: clinicId,
                createdBy: callingUserId,
                contact: patientInput.contact || {},
                address: patientInput.address || {},
                activeTreatment: { isActive: false, serviceId: null, serviceName: null, attendingDoctorId: null, attendingDoctorName: null }, // Initialize active treatment
             };
            await createPatientService(patientToCreate);
            createdCount++;
        }

        // Log the bulk activity
        if (createdCount > 0) {
            await createActivityLog({
                clinicId: clinicId,
                userId: callingUserId,
                userDisplayName: userProfile.displayName || userProfile.email,
                type: 'patient_created',
                message: `Importó ${createdCount} pacientes nuevos desde un archivo CSV. Se omitieron ${skippedCount} duplicados.`,
            });
        }

        return { success: true, createdCount, skippedCount };

    } catch (error) {
        console.error("Error en createPatientsInBulkAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Ocurrió un error desconocido durante la importación masiva.";
        return { success: false, createdCount: 0, skippedCount: 0, error: errorMessage };
    }
}

// --- GET & UPDATE SINGLE PATIENT ---

interface GetPatientResult {
    success: boolean;
    patient?: PatientClient;
    error?: string;
}

export async function getPatientAction(patientId: string, callingUserId: string): Promise<GetPatientResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const patient = await getPatientService(patientId, userProfile.clinicId);

        if (patient) {
            return { success: true, patient };
        } else {
            return { success: false, error: "Paciente no encontrado o no pertenece a esta clínica." };
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener el paciente.";
        return { success: false, error: errorMessage };
    }
}

interface UpdatePatientResult {
    success: boolean;
    error?: string;
    errorDetails?: z.ZodIssue[];
}

export async function updatePatientAction(
    patientId: string,
    data: PatientUpdateInput,
    callingUserId: string
): Promise<UpdatePatientResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }
    
    // Determine which schema to use based on what data is present
    const validation = PatientUpdateInputSchema.safeParse(data);
    if(!validation.success){
        return { success: false, error: "Datos para actualizar inválidos.", errorDetails: validation.error.issues };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }
        
        let updateData: PatientUpdateInput = {};

        // If it's a full profile update, dateOfBirth will be present.
        if (validation.data.dateOfBirth && typeof validation.data.dateOfBirth === 'string') {
            const { dateOfBirth, ...restData } = validation.data;
             updateData = {
                ...restData,
                dateOfBirth: Timestamp.fromDate(new Date(dateOfBirth)),
            };
        } else { // It must be a partial update (e.g., just orthodontics).
            updateData = validation.data;
        }


        await updatePatientService(patientId, userProfile.clinicId, updateData);
        return { success: true };

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al actualizar el paciente.";
        return { success: false, error: errorMessage };
    }
}

// --- DELETE PATIENT ACTION ---
interface DeletePatientResult {
  success: boolean;
  message?: string;
  error?: string;
}

export async function deletePatientAction(
  patientId: string,
  patientName: string,
  callingUserId: string
): Promise<DeletePatientResult> {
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

    await deletePatientService(patientId, userProfile.clinicId);

    // Create an activity log
    await createActivityLog({
      clinicId: userProfile.clinicId,
      userId: callingUserId,
      userDisplayName: userProfile.displayName || userProfile.email,
      type: 'patient_deleted',
      message: `Paciente eliminado: ${patientName} (ID: ${patientId}).`,
    });

    return { success: true, message: "Paciente eliminado exitosamente." };
  } catch (error) {
    console.error("Error en deletePatientAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al eliminar el paciente.";
    return { success: false, error: errorMessage };
  }
}

// --- PATIENT STATUS ACTION ---
interface GetPatientsWithStatusResult {
    success: boolean;
    patients?: (PatientClient & { confirmationStatus: AppointmentConfirmationStatus })[];
    error?: string;
}

export async function getPatientsWithStatusAction(callingUserId: string): Promise<GetPatientsWithStatusResult> {
    if (!callingUserId) {
        return { success: false, error: "Usuario no autenticado." };
    }

    try {
        const userProfile = await getUserProfile(callingUserId);
        if (!userProfile || !userProfile.clinicId) {
            return { success: false, error: "Perfil de usuario o ID de clínica no encontrado." };
        }

        const allPatients = await getPatientsByClinicService(userProfile.clinicId);
        const patientsWithStatus = [];

        for (const patient of allPatients) {
            const appointments = await getAppointmentsByPatient(userProfile.clinicId, patient.id);
            const now = new Date();

            const upcomingAppointments = appointments.filter(a => new Date(a.startDateTime) > now);
            const pastAppointments = appointments.filter(a => new Date(a.startDateTime) <= now);
            
            const lastCompletedAppointment = pastAppointments
                .filter(a => a.status === 'completed')
                .sort((a, b) => new Date(b.startDateTime).getTime() - new Date(a.startDateTime).getTime())[0];
            
            const nextScheduledAppointment = upcomingAppointments
                .filter(a => a.status === 'scheduled' || a.status === 'confirmed')
                .sort((a, b) => new Date(a.startDateTime).getTime() - new Date(b.startDateTime).getTime())[0];

            let status: PatientStatus = 'en_ruta';
            let confirmationStatus: AppointmentConfirmationStatus = 'sin-cita';
            let daysSinceLastAppointment: number | null = null;
            
            // 1. Manually marked states take precedence
            if (patient.status === 'en_espera') {
                status = 'en_espera';
            }
            else if (patient.status === 'completado') {
                 status = 'completado';
            }
            // 2. Has an upcoming appointment
            else if (nextScheduledAppointment) {
                status = 'en_ruta'; // If there's a future appointment, they are on track.
                confirmationStatus = nextScheduledAppointment.status === 'confirmed' ? 'confirmado' : 'pendiente';
            }
             // 3. Has a last completed appointment to base calculations on
            else if (lastCompletedAppointment) {
                daysSinceLastAppointment = differenceInDays(now, new Date(lastCompletedAppointment.startDateTime));
                if (daysSinceLastAppointment <= 30) {
                    status = 'en_ruta';
                } else if (daysSinceLastAppointment >= 31 && daysSinceLastAppointment <= 60) {
                    status = 'por_retomar';
                } else { // > 60 days
                    status = 'en_riesgo';
                }
            }
            // 4. New patient with no completed appointments
            else {
                 status = 'en_riesgo'; // A new patient with no appointments is at risk.
                 daysSinceLastAppointment = differenceInDays(now, new Date(patient.createdAt));
            }


            patientsWithStatus.push({
                ...patient,
                status,
                confirmationStatus,
                lastAppointmentDate: lastCompletedAppointment?.startDateTime || null,
                nextAppointmentDate: nextScheduledAppointment?.startDateTime || null,
                daysSinceLastAppointment,
            });
        }

        return { success: true, patients: patientsWithStatus };

    } catch (error) {
        console.error("Error en getPatientsWithStatusAction:", error);
        const errorMessage = error instanceof Error ? error.message : "Error desconocido al clasificar pacientes.";
        return { success: false, error: errorMessage };
    }
}
