
import type { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  id: string; // UID from Firebase Auth
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  role: 'admin' | 'staff' | 'patient_manager'; // Ejemplo de roles
  clinicId?: string; // Si la app es multi-clínica
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Patient {
  id?: string; // Firestore document ID
  clinicId: string; // Asociado a una clínica
  firstName: string;
  lastName: string;
  dateOfBirth: Timestamp;
  contact?: {
    email?: string | null;
    phone?: string | null;
  };
  address?: {
    street?: string;
    city?: string;
    state?: string;
    zipCode?: string;
  };
  medicalHistorySummary?: string | null; // Un resumen general
  // Podrías tener una subcolección para historial médico detallado
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó/registró al paciente
}

export interface Appointment {
  id?: string; // Firestore document ID
  clinicId: string;
  patientId: string;
  patientName: string; // Denormalizado para fácil visualización
  staffId?: string; // UID del personal asignado
  staffName?: string; // Denormalizado
  startDateTime: Timestamp;
  endDateTime: Timestamp;
  service: string; // Ej: "Revisión General", "Limpieza Dental"
  status: 'scheduled' | 'confirmed' | 'cancelled_patient' | 'cancelled_clinic' | 'completed' | 'no_show';
  notes?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó la cita
}

export interface FAQ {
  id?: string; // Firestore document ID
  clinicId?: string; // Opcional si las FAQs son globales o específicas por clínica
  question: string;
  answer: string;
  category?: string;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó la FAQ
}
