

import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'staff' | 'patient_manager';

// --- UPDATED: Patient Status for Tracking Board ---
export type PatientStatus = 'en_ruta' | 'por_retomar' | 'en_riesgo' | 'inactivo';
export type AppointmentConfirmationStatus = 'confirmado' | 'pendiente' | 'sin-cita';


export interface TimeSlot {
  start: string; // "HH:mm"
  end: string;   // "HH:mm"
}

export type RecurrenceType = 'weekly' | 'monthly';

export interface DayHours {
  active: boolean;
  recurrence: {
    type: RecurrenceType;
    weeksOfMonth?: number[]; // [1, 2, 3, 4, -1] for last week
  };
  slots: TimeSlot[];
}

export type ClinicHours = {
  monday: DayHours;
  tuesday: DayHours;
  wednesday: DayHours;
  thursday: DayHours;
  friday: DayHours;
  saturday: DayHours;
  sunday: DayHours;
};

export interface AutomationsConfig {
  remindersEnabled: boolean;
  reviewsEnabled: boolean;
  googleReviewLink?: string;
}

export interface ClinicProfile {
  name: string;
  email: string;
  address?: string;
  timezone?: string;
  automations?: AutomationsConfig;
}


export interface UserProfile {
  id: string; // UID from Firebase Auth
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  role: UserRole;
  clinicId: string; // ID de la clínica a la que pertenece el usuario. Para un admin, puede ser su propio UID.
  createdAt: Timestamp;
  updatedAt: Timestamp;
  staffInfo?: {
    isDoctor: boolean;
    specialties: string[];
  };
  clinicHours?: ClinicHours;
  clinicProfile?: ClinicProfile;
}

export interface UserProfileClient extends Omit<UserProfile, 'createdAt' | 'updatedAt'> {
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export interface UserInvitation {
    id: string;
    email: string;
    clinicId: string;
    role: UserRole;
    status: 'pending' | 'accepted';
    createdAt: Timestamp;
    invitedBy: string; // UID of admin who sent invite
}

export interface UserInvitationClient extends Omit<UserInvitation, 'createdAt'> {
    createdAt: string; // ISO string
}

export interface Doctor {
  id?: string;
  clinicId: string;
  name: string;
  specialties: string[];
  email?: string;
  phone?: string;
  workingHours?: ClinicHours;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface DoctorClient extends Omit<Doctor, 'id' | 'createdAt' | 'updatedAt'> {
    id: string;
    createdAt: string; // ISO string
    updatedAt: string; // ISO string
}

export type DoctorCreateInput = Omit<Doctor, 'id' | 'clinicId' | 'createdAt' | 'updatedAt'>;

export interface ActiveTreatment {
    isActive: boolean;
    serviceId: string | null;
    serviceName: string | null;
    attendingDoctorId: string | null;
    attendingDoctorName: string | null;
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
  activeTreatment?: ActiveTreatment;
  status?: PatientStatus; 
  isWaiting?: boolean;
  lastAppointmentDate?: Timestamp | null;
  nextAppointmentDate?: Timestamp | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; // UID del usuario que creó/registró al paciente
}

export interface PatientClient extends Omit<Patient, 'id' | 'dateOfBirth' | 'createdAt' | 'updatedAt' | 'lastAppointmentDate' | 'nextAppointmentDate'> {
  id: string; 
  dateOfBirth: string; // YYYY-MM-DD string
  status?: PatientStatus;
  isWaiting?: boolean;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  lastAppointmentDate?: string | null; // ISO string
  nextAppointmentDate?: string | null; // ISO string
}

export type PatientCreateInput = Omit<Patient, 'id' | 'clinicId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'dateOfBirth' | 'activeTreatment' | 'status' | 'isWaiting' | 'lastAppointmentDate' | 'nextAppointmentDate'> & {
  dateOfBirth: string; 
};

export type PatientUpdateInput = Partial<Omit<Patient, 'id' | 'clinicId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'dateOfBirth'> & { dateOfBirth: string | Timestamp }>;


export type AppointmentStatus = 'scheduled' | 'confirmed' | 'cancelled_patient' | 'cancelled_clinic' | 'completed' | 'no_show';
export type ReminderStatus = 'pending' | 'sent' | 'failed' | 'none'; // 'none' if no reminder was generated

export interface Appointment {
  id?: string; 
  clinicId: string;
  patientId: string; 
  patientName: string;
  patientPhone?: string;
  staffId?: string;
  staffName?: string;
  startDateTime: Timestamp;
  endDateTime: Timestamp;
  service: string; 
  status: AppointmentStatus;
  notes?: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string; 
}

export type AppointmentCreateInput = Omit<Appointment, 'id' | 'clinicId' | 'createdAt' | 'updatedAt' | 'createdBy' | 'startDateTime' | 'endDateTime' | 'status' | 'patientPhone'> & {
  startDateTime: string; 
  endDateTime: string;   
};

export type AppointmentUpdateInput = Partial<Pick<Appointment, 'status'>>;


export interface AppointmentClient extends Omit<Appointment, 'id' | 'startDateTime' | 'endDateTime' | 'createdAt' | 'updatedAt'> {
  id: string; 
  startDateTime: string; // ISO string
  endDateTime: string;   // ISO string
  createdAt: string;     // ISO string
  updatedAt: string;     // ISO string
  reminderStatus?: ReminderStatus;
}


export interface FAQ {
  id?: string;
  clinicId: string;
  question: string;
  answer: string;
  category?: string;
  isActive: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  createdBy: string;
}

export interface FAQClient extends Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'> {
    id: string;
    createdAt: string;
    updatedAt: string;
}

export interface KnowledgeBase {
  id?: string;
  content: string;
  clinicId: string;
  lastUpdatedAt: Timestamp;
  lastUpdatedBy: string;
}

export interface KnowledgeBaseClient extends Omit<KnowledgeBase, 'lastUpdatedAt'> {
  id: string;
  lastUpdatedAt: string;
}

export type MessageTemplateType = 'greeting' | 'confirmation' | 'reminder' | 'review' | 'waiting_list';

export interface MessageTemplate {
    id?: string;
    clinicId: string;
    type: MessageTemplateType;
    content: string;
    createdBy: string;
    createdAt: Timestamp;
    updatedAt: Timestamp;
}

export interface MessageTemplateClient extends Omit<MessageTemplate, 'id' | 'createdAt' | 'updatedAt'> {
    id: string;
    createdAt: string;
    updatedAt: string;
}


export interface AuthUserSyncData {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export type WhatsappStatus = 'DISCONNECTED' | 'PENDING_QR_SCAN' | 'CONNECTED' | 'ERROR' | 'LOADING';

export interface ClinicWhatsappSession {
  id?: string;
  clinicId: string;
  status: WhatsappStatus;
  qrData?: string | null;
  sessionData?: string | null;
  lastUpdatedAt: Timestamp;
  lastConnectionAttempt?: Timestamp | null;
  errorMessage?: string | null;
}

export interface ClinicWhatsappSessionClient extends Omit<ClinicWhatsappSession, 'lastUpdatedAt' | 'lastConnectionAttempt'> {
  id: string;
  lastUpdatedAt: string; // ISO string
  lastConnectionAttempt?: string | null; // ISO string
}

export interface WhatsappCommand {
    id?: string;
    clinicId: string;
    command: 'START' | 'STOP';
    createdAt: Timestamp;
}

export interface ChatbotDailyStats {
  id?: string;
  clinicId: string;
  date: string;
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

export type ActivityLogType = 'patient_created' | 'patient_deleted' | 'appointment_created' | 'appointment_deleted' | 'faq_added' | 'kb_updated' | 'bot_connected' | 'bot_disconnected' | 'user_invited' | 'waiting_list_notified';

export interface ActivityLog {
  id?: string;
  clinicId: string;
  userId: string;
  userDisplayName: string;
  type: ActivityLogType;
  message: string;
  timestamp: Timestamp;
}

export interface ActivityLogClient extends Omit<ActivityLog, 'id' | 'timestamp'> {
  id: string;
  timestamp: string; // ISO String
}

export interface Service {
  id?: string;
  clinicId: string;
  name: string;
  description?: string;
  duration?: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ServiceClient extends Omit<Service, 'id' | 'createdAt' | 'updatedAt'> {
  id: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
}

export type ServiceCreateInput = Omit<Service, 'id' | 'clinicId' | 'createdAt' | 'updatedAt'>;
export type ServiceUpdateInput = Partial<ServiceCreateInput>;

// New types for conversation tracking
export type ConversationState = 
  | 'awaiting_service_choice' 
  | 'awaiting_doctor_choice' 
  | 'awaiting_day_choice' 
  | 'awaiting_time_slot_choice' 
  | 'awaiting_final_confirmation'
  | 'awaiting_alternative_time_choice'
  | 'awaiting_management_choice'
  | 'awaiting_cancellation_choice'
  | 'awaiting_reschedule_selection'
  | 'awaiting_reschedule_choice'
  | 'awaiting_service_follow_up'
  | 'awaiting_reminder_confirmation'
  | 'awaiting_waiting_list_response'
  | 'awaiting_agent'
  | 'agent_chat'
  | 'idle';

export interface ConversationHistoryItem {
    sender: 'user' | 'bot' | 'agent';
    message: string;
    timestamp: Timestamp;
}

export interface BotConversation {
    id?: string; // Corresponds to userPhone
    clinicId: string;
    patientId: string;
    patientName: string;
    userPhone: string;
    state: ConversationState;
    lastMessage: string; // Keep for quick reference
    history: ConversationHistoryItem[];
    lastMessageTimestamp: Timestamp;
    appointmentData?: any;
    patientData?: Patient; // Store full patient data for context
}

export interface BotConversationClient extends Omit<BotConversation, 'id' | 'lastMessageTimestamp' | 'history'> {
    id: string;
    lastMessageTimestamp: string; // ISO string
    history: {
        sender: 'user' | 'bot' | 'agent';
        message: string;
        timestamp: string; // ISO string
    }[];
}

export interface ManualReply {
    id?: string;
    clinicId: string;
    userPhone: string;
    message: string;
    sentBy: string; // UID of the staff member
    createdAt: Timestamp;
    status: 'pending' | 'sent' | 'failed';
    patientId: string;
    patientName: string;
}

export type OutgoingMessageStatus = 'pending' | 'sent' | 'failed';

export interface OutgoingMessage {
    id?: string;
    clinicId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    message: string;
    type: 'reminder' | 'review_request' | 'waiting_list';
    status: OutgoingMessageStatus;
    createdAt: Timestamp;
    appointmentId?: string; // Made optional
}
