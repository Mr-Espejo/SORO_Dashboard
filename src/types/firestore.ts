import type { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  id: string; // UID from Firebase Auth
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  role: 'admin' | 'staff' | 'patient_manager'; // Ejemplo de roles
  clinicId: string; // ID de la clínica a la que pertenece el usuario. Para un admin, puede ser su propio UID.
  createdAt: Timestamp;
  updatedAt: Timestamp;
  // NEW: Information for staff members who are doctors
  staffInfo?: {
    isDoctor: boolean;
    specialty?: string; // e.g., "General Dentistry", "Orthodontics"
    workingHours?: { // Optional: define specific working hours
      [day in 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday']?: {
        start: string; // "HH:MM" format (e.g., "09:00")
        end: string;   // "HH:MM" format (e.g., "18:00")
      }[];
    };
  };
}

// Client-safe version of UserProfile with string timestamps
export interface UserProfileClient extends Omit<UserProfile, 'createdAt' | 'updatedAt'> {
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface Patient {
  id?: string; // Firestore document ID
  clinicId: string; // Asociado a una clínica
  firstName: string;
  lastName:string;
  dateOfBirth: Timestamp; // Usar Timestamp para fechas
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
  medicalHistorySummary?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó/registró al paciente
}

// Client-safe version of Patient with string timestamps/dates
export interface PatientClient extends Omit<Patient, 'id' | 'dateOfBirth' | 'createdAt' | 'updatedAt'> {
  id: string; // Ensure ID is always present for client-side lists
  dateOfBirth: string; // YYYY-MM-DD string
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
   // Nested objects like contact and address are assumed to be plain already.
}


// Input para creación de Paciente desde el cliente/Server Action
export type PatientCreateInput = Omit<Patient, 'id' | 'clinicId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'dateOfBirth'> & {
  dateOfBirth: string; // Se recibirá como string YYYY-MM-DD desde el formulario
};


export interface Appointment {
  id?: string; // Firestore document ID
  clinicId: string;
  patientId: string; // Debería ser el ID del documento del paciente en Firestore
  patientName: string; // Denormalizado para fácil visualización, podría incluir firstName y lastName
  staffId?: string; // UID del personal asignado (opcional)
  staffName?: string; // Denormalizado (opcional)
  startDateTime: Timestamp;
  endDateTime: Timestamp;
  service: string; // Ej: "Revisión General", "Limpieza Dental"
  status: 'scheduled' | 'confirmed' | 'cancelled_patient' | 'cancelled_clinic' | 'completed' | 'no_show';
  notes?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó la cita
}

// Input para creación de Cita desde el cliente/Server Action
// Las fechas/horas se recibirán como strings desde los inputs datetime-local
export type AppointmentCreateInput = Omit<Appointment, 'id' | 'clinicId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'startDateTime' | 'endDateTime' | 'status'> & {
  startDateTime: string; // e.g., "2024-07-30T10:00"
  endDateTime: string;   // e.g., "2024-07-30T11:00"
};

// Client-safe version of Appointment with string timestamps
export interface AppointmentClient extends Omit<Appointment, 'id' | 'startDateTime' | 'endDateTime' | 'createdAt' | 'updatedAt'> {
  id: string; // Ensure ID is always present
  startDateTime: string; // ISO string
  endDateTime: string;   // ISO string
  createdAt: string;     // ISO string
  updatedAt: string;     // ISO string
}


export interface FAQ {
  id?: string; // Firestore document ID
  clinicId: string; // Opcional si las FAQs son globales o específicas por clínica
  question: string;
  answer: string;
  category?: string;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó la FAQ
}

export interface FAQClient extends Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'> {
    id: string;
    createdAt: string;
    updatedAt: string;
}

export interface KnowledgeBase {
  id?: string; // Will be the clinicId (or user.uid for admin)
  content: string;
  clinicId: string; // Redundant if id is clinicId, but good for queries if ever needed
  lastUpdatedAt: Timestamp;
  lastUpdatedBy: string; // userId of the user who last updated it
}

// Client-safe version of KnowledgeBase
export interface KnowledgeBaseClient extends Omit<KnowledgeBase, 'lastUpdatedAt'> {
  id: string;
  lastUpdatedAt: string; // ISO string
}


// Datos del usuario de Firebase Auth para sincronizar/crear perfil
export interface AuthUserSyncData {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

// --- WhatsApp Integration Types ---
export type WhatsappStatus = 'DISCONNECTED' | 'PENDING_QR_SCAN' | 'CONNECTED' | 'ERROR' | 'LOADING';

export interface ClinicWhatsappSession {
  id?: string; // Firestore document ID, same as clinicId
  clinicId: string;
  status: WhatsappStatus;
  qrData?: string | null; // The string data for QR code generation
  sessionData?: string | null; // Placeholder for actual whatsapp-web.js session JSON
  lastUpdatedAt: Timestamp;
  lastConnectionAttempt?: Timestamp | null;
  errorMessage?: string | null;
}

// Client-safe version of ClinicWhatsappSession
export interface ClinicWhatsappSessionClient extends Omit<ClinicWhatsappSession, 'lastUpdatedAt' | 'lastConnectionAttempt'> {
  id: string;
  lastUpdatedAt: string; // ISO string
  lastConnectionAttempt?: string | null; // ISO string
}

// Type for sending commands to the whatsapp backend manager
export interface WhatsappCommand {
    id?: string; // Firestore document ID
    clinicId: string;
    command: 'START' | 'STOP';
    createdAt: Timestamp;
}


// --- Chatbot Stats Types ---
export interface ChatbotDailyStats {
  id?: string; // YYYY-MM-DD
  clinicId: string;
  date: string; // YYYY-MM-DD
  messagesHandled: number;
  appointmentsScheduled: number;
  faqsAnswered: number;
  escalations: number;
  lastUpdatedAt: Timestamp;
}

export interface ChatbotDailyStatsClient extends Omit<ChatbotDailyStats, 'id' | 'lastUpdatedAt'> {
    id: string;
    lastUpdatedAt: string; // ISO String
}


// --- Activity Log Types ---
export type ActivityLogType = 'patient_created' | 'appointment_created' | 'faq_added' | 'kb_updated' | 'bot_connected' | 'bot_disconnected';

export interface ActivityLog {
  id?: string;
  clinicId: string;
  userId: string; // UID of user who performed action
  userDisplayName: string; // Denormalized for easy display
  type: ActivityLogType;
  message: string;
  timestamp: Timestamp;
}

export interface ActivityLogClient extends Omit<ActivityLog, 'id' | 'timestamp'> {
  id: string;
  timestamp: string; // ISO String
}
