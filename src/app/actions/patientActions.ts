
'use server';

import { z } from 'zod';
import { getUserProfile, createPatient as createPatientService, getPatientsByClinic as getPatientsByClinicService } from '@/services/firestoreService';
import type { Patient, PatientCreateInput, PatientClient } from '@/types/firestore';
import { Timestamp } from 'firebase/firestore';

// Zod Schema para la creación de pacientes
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

    const patientToCreate: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'> = {
      ...validation.data,
      dateOfBirth: Timestamp.fromDate(new Date(validation.data.dateOfBirth)), 
      clinicId: userProfile.clinicId,
      createdBy: callingUserId,
      contact: validation.data.contact || {}, 
      address: validation.data.address || {},
    };

    const createdPatient = await createPatientService(patientToCreate);
    return { success: true, patientId: createdPatient.id, message: "Paciente creado exitosamente." };
  } catch (error) {
    console.error("Error en createPatientAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al crear el paciente.";
    return { success: false, error: errorMessage };
  }
}

// Helper para convertir Patient con Timestamps a PatientClient
function toPatientClient(patient: Patient): PatientClient {
  if (!patient.id) {
    throw new Error("Patient ID is missing for client conversion");
  }
  return {
    ...patient,
    id: patient.id,
    dateOfBirth: patient.dateOfBirth.toDate().toISOString().split('T')[0], // Formato YYYY-MM-DD
    createdAt: patient.createdAt.toDate().toISOString(),
    updatedAt: patient.updatedAt.toDate().toISOString(),
  };
}

interface GetPatientsActionResult {
  success: boolean;
  patients?: PatientClient[]; // Usar PatientClient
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

    const patientsDocs = await getPatientsByClinicService(userProfile.clinicId); // Devuelve Patient[] (con Timestamps)
    const clientPatients = patientsDocs.map(doc => toPatientClient(doc as Patient)); // Convertir a PatientClient
    return { success: true, patients: clientPatients };
  } catch (error) {
    console.error("Error en getPatientsAction:", error);
    const errorMessage = error instanceof Error ? error.message : "Error desconocido al obtener los pacientes.";
    return { success: false, error: errorMessage };
  }
}
