
'use server';

import { z } from 'zod';
import { getUserProfile, createPatient as createPatientService, getPatientsByClinic as getPatientsByClinicService, createActivityLog } from '@/services/firestoreService';
import type { PatientCreateInput, PatientClient } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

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

    const patientToCreate = {
      ...validation.data,
      dateOfBirth: Timestamp.fromDate(new Date(validation.data.dateOfBirth)), 
      clinicId: userProfile.clinicId,
      createdBy: callingUserId,
      contact: validation.data.contact || {}, 
      address: validation.data.address || {},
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
