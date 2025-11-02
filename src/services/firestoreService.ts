
'use server';

import { db, Timestamp, serverTimestamp } from '@/lib/firebase';
import type { 
  UserProfile, 
  UserProfileClient,
  Patient, 
  PatientClient,
  PatientUpdateInput,
  Appointment, 
  AppointmentClient,
  AppointmentUpdateInput,
  FAQ, 
  FAQClient,
  KnowledgeBase, 
  KnowledgeBaseClient,
  ClinicWhatsappSession,
  ClinicWhatsappSessionClient,
  WhatsappStatus,
  ChatbotDailyStats,
  ChatbotDailyStatsClient,
  WhatsappCommand,
  ActivityLog,
  ActivityLogClient,
  Doctor,
  DoctorClient,
  DoctorCreateInput,
  Service,
  ServiceClient,
  ServiceCreateInput,
  ServiceUpdateInput,
  ClinicHours,
  MessageTemplate,
  MessageTemplateClient,
  MessageTemplateType,
  BotConversation,
  BotConversationClient,
  ManualReply,
  OutgoingMessage,
  OutgoingMessageStatus,
  ActiveTreatment,
  ReminderStatus,
  UserInvitation,
  UserInvitationClient,
  UserRole,
} from '@/types/firestore';
import { 
  collection, 
  doc, 
  addDoc, 
  setDoc, 
  getDoc, 
  getDocs, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  orderBy,
  limit,
  writeBatch,
  startAfter,
  DocumentSnapshot,
} from 'firebase/firestore';


// --- Serialization Helpers ---

function toUserProfileClient(profile: UserProfile): UserProfileClient {
  return {
    id: profile.id,
    email: profile.email,
    displayName: profile.displayName ?? null,
    photoURL: profile.photoURL ?? null,
    role: profile.role,
    clinicId: profile.clinicId,
    staffInfo: profile.staffInfo,
    clinicHours: profile.clinicHours,
    clinicProfile: profile.clinicProfile,
    createdAt: profile.createdAt.toDate().toISOString(),
    updatedAt: profile.updatedAt.toDate().toISOString(),
  };
}

function toDoctorClient(doctor: Doctor): DoctorClient {
    return {
        id: doctor.id!,
        clinicId: doctor.clinicId,
        name: doctor.name,
        specialties: doctor.specialties,
        email: doctor.email,
        phone: doctor.phone,
        workingHours: doctor.workingHours,
        createdAt: doctor.createdAt.toDate().toISOString(),
        updatedAt: doctor.updatedAt.toDate().toISOString(),
    };
}

function toPatientClient(patient: Patient): PatientClient {
  return {
    id: patient.id!,
    clinicId: patient.clinicId,
    firstName: patient.firstName,
    lastName: patient.lastName,
    dateOfBirth: patient.dateOfBirth.toDate().toISOString().split('T')[0],
    contact: patient.contact,
    address: patient.address,
    medicalHistorySummary: patient.medicalHistorySummary,
    activeTreatment: patient.activeTreatment,
    status: patient.status, // <-- CORRECCIÓN: Añadir este campo
    isWaiting: patient.isWaiting,
    createdBy: patient.createdBy,
    createdAt: patient.createdAt.toDate().toISOString(),
    updatedAt: patient.updatedAt.toDate().toISOString(),
  };
}

function toAppointmentClient(appointment: Appointment): AppointmentClient {
  return {
    id: appointment.id!,
    clinicId: appointment.clinicId,
    patientId: appointment.patientId,
    patientName: appointment.patientName,
    staffId: appointment.staffId,
    staffName: appointment.staffName,
    service: appointment.service,
    status: appointment.status,
    notes: appointment.notes,
    createdBy: appointment.createdBy,
    startDateTime: appointment.startDateTime.toDate().toISOString(),
    endDateTime: appointment.endDateTime.toDate().toISOString(),
    createdAt: appointment.createdAt.toDate().toISOString(),
    updatedAt: appointment.updatedAt.toDate().toISOString(),
  };
}

function toFaqClient(faq: FAQ): FAQClient {
    return {
      id: faq.id!,
      clinicId: faq.clinicId,
      question: faq.question,
      answer: faq.answer,
      category: faq.category,
      isActive: faq.isActive,
      createdBy: faq.createdBy,
      createdAt: faq.createdAt.toDate().toISOString(),
      updatedAt: faq.updatedAt.toDate().toISOString(),
    };
}

function toClinicWhatsappSessionClient(session: ClinicWhatsappSession): ClinicWhatsappSessionClient {
  return {
    id: session.id!,
    clinicId: session.clinicId,
    status: session.status,
    qrData: session.qrData ?? null,
    sessionData: session.sessionData ?? null,
    errorMessage: session.errorMessage ?? null,
    lastUpdatedAt: session.lastUpdatedAt.toDate().toISOString(),
    lastConnectionAttempt: session.lastConnectionAttempt?.toDate().toISOString() || null,
  };
}

function toKnowledgeBaseClient(kb: KnowledgeBase): KnowledgeBaseClient {
  return {
    id: kb.id!,
    content: kb.content,
    clinicId: kb.clinicId,
    lastUpdatedBy: kb.lastUpdatedBy,
    lastUpdatedAt: kb.lastUpdatedAt.toDate().toISOString(),
  };
}

function toChatbotDailyStatsClient(stats: ChatbotDailyStats): ChatbotDailyStatsClient {
    return {
        id: stats.id!,
        clinicId: stats.clinicId,
        date: stats.date,
        messagesHandled: stats.messagesHandled,
        appointmentsScheduled: stats.appointmentsScheduled,
        faqsAnswered: stats.faqsAnswered,
        escalations: stats.escalations,
        lastUpdatedAt: stats.lastUpdatedAt.toDate().toISOString(),
    };
}

function toActivityLogClient(log: ActivityLog): ActivityLogClient {
    return {
        id: log.id!,
        clinicId: log.clinicId,
        userId: log.userId,
        userDisplayName: log.userDisplayName,
        type: log.type,
        message: log.message,
        timestamp: log.timestamp.toDate().toISOString(),
    };
}

function toServiceClient(service: Service): ServiceClient {
    return {
        id: service.id!,
        clinicId: service.clinicId,
        name: service.name,
        description: service.description,
        duration: service.duration,
        createdAt: service.createdAt.toDate().toISOString(),
        updatedAt: service.updatedAt.toDate().toISOString(),
    };
}

function toMessageTemplateClient(template: MessageTemplate): MessageTemplateClient {
    return {
        id: template.id!,
        clinicId: template.clinicId,
        type: template.type,
        content: template.content,
        createdBy: template.createdBy,
        createdAt: template.createdAt.toDate().toISOString(),
        updatedAt: template.updatedAt.toDate().toISOString(),
    };
}

function toBotConversationClient(conversation: BotConversation): BotConversationClient {
    return {
        id: conversation.id!,
        clinicId: conversation.clinicId,
        patientId: conversation.patientId,
        patientName: conversation.patientName,
        userPhone: conversation.userPhone,
        state: conversation.state,
        lastMessage: conversation.lastMessage,
        lastMessageTimestamp: conversation.lastMessageTimestamp.toDate().toISOString(),
        history: conversation.history?.map(h => ({ ...h, timestamp: h.timestamp.toDate().toISOString() })) || []
    };
}

function toUserInvitationClient(invitation: UserInvitation): UserInvitationClient {
    return {
        id: invitation.id!,
        email: invitation.email,
        clinicId: invitation.clinicId,
        role: invitation.role,
        status: invitation.status,
        createdAt: invitation.createdAt.toDate().toISOString(),
        invitedBy: invitation.invitedBy,
    };
}


// --- User Profile Service ---

export async function createUserProfile(userId: string, data: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt'>): Promise<UserProfileClient> {
  const userRef = doc(db, 'users', userId);
  const now = Timestamp.now();
  const profileData: UserProfile = {
    id: userId,
    ...data,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(userRef, profileData);
  return toUserProfileClient(profileData);
}

export async function getUserProfile(userId: string): Promise<UserProfileClient | null> {
  if (!userId) return null;
  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    return toUserProfileClient({ id: userSnap.id, ...userSnap.data() } as UserProfile);
  }
  return null;
}

export async function updateUserProfile(userId: string, data: Partial<Omit<UserProfile, 'id' | 'createdAt' | 'email'>>): Promise<void> {
  const userRef = doc(db, 'users', userId);
  await updateDoc(userRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function getAllUsersByClinic(clinicId: string): Promise<UserProfileClient[]> {
  const usersRef = collection(db, 'users');
  const q = query(usersRef, where('clinicId', '==', clinicId));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => toUserProfileClient({ id: doc.id, ...doc.data() } as UserProfile));
}


// --- Doctor Service ---
const doctorsCollection = collection(db, 'doctors');

export async function createDoctor(clinicId: string, doctorData: DoctorCreateInput): Promise<DoctorClient> {
    const now = serverTimestamp();
    const docRef = await addDoc(doctorsCollection, {
        ...doctorData,
        clinicId,
        createdAt: now,
        updatedAt: now,
    });
    const newDoctorSnap = await getDoc(docRef);
    return toDoctorClient({ id: newDoctorSnap.id, ...newDoctorSnap.data() } as Doctor);
}

export async function getDoctor(doctorId: string, clinicId: string): Promise<DoctorClient | null> {
    const docRef = doc(db, 'doctors', doctorId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().clinicId === clinicId) {
        return toDoctorClient({ id: docSnap.id, ...docSnap.data() } as Doctor);
    }
    return null;
}

export async function getDoctorsByClinic(clinicId: string): Promise<DoctorClient[]> {
    const q = query(doctorsCollection, where('clinicId', '==', clinicId), orderBy('name', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => toDoctorClient({ id: doc.id, ...doc.data() } as Doctor));
}

export async function updateDoctor(doctorId: string, clinicId: string, data: Partial<Omit<Doctor, 'id' | 'clinicId' | 'createdAt'>>): Promise<void> {
    const docRef = doc(db, 'doctors', doctorId);
    const docSnap = await getDoc(docRef);
    if (!docSnap.exists() || docSnap.data().clinicId !== clinicId) {
        throw new Error("Doctor not found or permission denied.");
    }
    await updateDoc(docRef, {
        ...data,
        updatedAt: serverTimestamp(),
    });
}

export async function deleteDoctor(doctorId: string, clinicId: string): Promise<void> {
    const docRef = doc(db, 'doctors', doctorId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists() && docSnap.data().clinicId === clinicId) {
        await deleteDoc(docRef);
    } else {
        throw new Error("Doctor no encontrado o no tienes permiso para eliminarlo.");
    }
}



// --- Patient Service ---
const patientsCollection = collection(db, 'patients');

export async function createPatient(patientData: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'>): Promise<PatientClient> {
  const now = serverTimestamp();
  const docRef = await addDoc(patientsCollection, { ...patientData, createdAt: now, updatedAt: now });
  const newPatientSnap = await getDoc(docRef);
  return toPatientClient({ id: newPatientSnap.id, ...newPatientSnap.data() } as Patient);
}

export async function getPatient(patientId: string, clinicId: string): Promise<PatientClient | null> {
  const patientRef = doc(db, 'patients', patientId);
  const patientSnap = await getDoc(patientRef);
  if (patientSnap.exists()) {
    const patient = { id: patientSnap.id, ...patientSnap.data() } as Patient;
    if (patient.clinicId === clinicId) {
      return toPatientClient(patient);
    }
  }
  return null;
}

export async function updatePatient(patientId: string, clinicId: string, data: PatientUpdateInput): Promise<void> {
    const patientRef = doc(db, 'patients', patientId);
    // Security check: ensure the patient belongs to the clinic trying to update it
    const patientSnap = await getDoc(patientRef);
    if (!patientSnap.exists() || patientSnap.data().clinicId !== clinicId) {
        throw new Error("Patient not found or permission denied.");
    }

    // Convert dateOfBirth string back to Timestamp if it exists
    const dataToUpdate: any = { ...data };
    if (data.dateOfBirth && typeof data.dateOfBirth === 'string') {
        dataToUpdate.dateOfBirth = Timestamp.fromDate(new Date(data.dateOfBirth));
    }

    await updateDoc(patientRef, {
        ...dataToUpdate,
        updatedAt: serverTimestamp(),
    });
}

export async function deletePatient(patientId: string, clinicId: string): Promise<void> {
    const patientRef = doc(db, 'patients', patientId);
    const patientSnap = await getDoc(patientRef);
    if (patientSnap.exists() && patientSnap.data().clinicId === clinicId) {
        await deleteDoc(patientRef);
    } else {
        throw new Error("Paciente no encontrado o no tienes permiso para eliminarlo.");
    }
}


export async function getPatientByPhone(clinicId: string, phone: string): Promise<PatientClient | null> {
    if (!clinicId || !phone) return null;
    
    const q = query(
      patientsCollection, 
      where('clinicId', '==', clinicId), 
      where('contact.phone', '==', phone),
      limit(1)
    );
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
        return null;
    }

    const patientDoc = snapshot.docs[0];
    return toPatientClient({ id: patientDoc.id, ...patientDoc.data() } as Patient);
}

export async function getPatientsByClinic(clinicId: string): Promise<PatientClient[]> {
  const q = query(collection(db, 'patients'), where('clinicId', '==', clinicId), orderBy('lastName', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => toPatientClient({ id: doc.id, ...doc.data() } as Patient));
}

export async function getPaginatedPatients(
  clinicId: string,
  limitCount: number,
  startAfterDocId?: string | null
): Promise<{ patients: PatientClient[], lastDocId: string | null }> {
    let q = query(
        patientsCollection,
        where('clinicId', '==', clinicId),
        orderBy('lastName', 'asc'),
        limit(limitCount)
    );

    if (startAfterDocId) {
        const lastDocSnap = await getDoc(doc(patientsCollection, startAfterDocId));
        if (lastDocSnap.exists()) {
            q = query(q, startAfter(lastDocSnap));
        }
    }

    const snapshot = await getDocs(q);
    const patients = snapshot.docs.map(d => toPatientClient({ id: d.id, ...d.data() } as Patient));
    const lastVisibleDoc = snapshot.docs[snapshot.docs.length - 1];
    
    return {
        patients,
        lastDocId: lastVisibleDoc ? lastVisibleDoc.id : null
    };
}


// --- Appointment Service ---
const appointmentsCollection = collection(db, 'appointments');

export async function createAppointment(appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<AppointmentClient> {
  const now = serverTimestamp();
  const docRef = await addDoc(appointmentsCollection, {
    ...appointmentData,
    status: 'scheduled',
    createdAt: now,
    updatedAt: now,
  });
  const newAppointmentSnap = await getDoc(docRef);
  return toAppointmentClient({ id: newAppointmentSnap.id, ...newAppointmentSnap.data() } as Appointment);
}

export async function updateAppointment(appointmentId: string, clinicId: string, data: AppointmentUpdateInput): Promise<void> {
    const appointmentRef = doc(db, 'appointments', appointmentId);
    const appointmentSnap = await getDoc(appointmentRef);
    if (!appointmentSnap.exists() || appointmentSnap.data().clinicId !== clinicId) {
        throw new Error("Cita no encontrada o permiso denegado.");
    }
    await updateDoc(appointmentRef, {
        ...data,
        updatedAt: serverTimestamp(),
    });
}

export async function deleteAppointment(appointmentId: string, clinicId: string): Promise<void> {
    const appointmentRef = doc(db, 'appointments', appointmentId);
    const appointmentSnap = await getDoc(appointmentRef);
    if (appointmentSnap.exists() && appointmentSnap.data().clinicId === clinicId) {
        await deleteDoc(appointmentRef);
    } else {
        throw new Error("Cita no encontrada o no tienes permiso para eliminarla.");
    }
}

export async function getAppointmentsByDateRange(clinicId: string, startDate: Date, endDate: Date): Promise<AppointmentClient[]> {
  const q = query(
    appointmentsCollection,
    where('clinicId', '==', clinicId),
    where('startDateTime', '>=', Timestamp.fromDate(startDate)),
    where('startDateTime', '<=', Timestamp.fromDate(endDate)),
    orderBy('startDateTime', 'asc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => toAppointmentClient({ id: doc.id, ...doc.data() } as Appointment));
}

export async function getUpcomingAppointments(clinicId: string, limitCount: number = 50): Promise<AppointmentClient[]> {
  const now = Timestamp.now();
  const q = query(
    appointmentsCollection,
    where('clinicId', '==', clinicId),
    where('startDateTime', '>=', now),
    orderBy('startDateTime', 'asc'),
    limit(limitCount)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => toAppointmentClient({ id: doc.id, ...doc.data() } as Appointment));
}

export async function getAppointmentsByPatient(clinicId: string, patientId: string): Promise<AppointmentClient[]> {
  const q = query(
    appointmentsCollection,
    where('clinicId', '==', clinicId),
    where('patientId', '==', patientId),
    orderBy('startDateTime', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => toAppointmentClient({ id: doc.id, ...doc.data() } as Appointment));
}

/**
 * Checks if a specific time slot is available for a given doctor.
 */
export async function isSlotAvailable(clinicId: string, staffId: string, startDate: Date, endDate: Date): Promise<boolean> {
    const startTimestamp = Timestamp.fromDate(startDate);
    const endTimestamp = Timestamp.fromDate(endDate);

    const q = query(
        appointmentsCollection,
        where('clinicId', '==', clinicId),
        where('staffId', '==', staffId),
        where('status', 'in', ['scheduled', 'confirmed']),
        where('startDateTime', '<', endTimestamp),
        where('endDateTime', '>', startTimestamp),
        limit(1)
    );
    
    const snapshot = await getDocs(q);
    return snapshot.empty;
}

/**
 * Finds all 'scheduled' appointments that have already passed and updates their status to 'completed'.
 */
export async function updatePastAppointmentsToCompleted(clinicId: string): Promise<void> {
    const now = Timestamp.now();
    const q = query(
        appointmentsCollection,
        where('clinicId', '==', clinicId),
        where('status', '==', 'scheduled'),
        where('endDateTime', '<', now)
    );

    const snapshot = await getDocs(q);
    if (snapshot.empty) {
        return; // No appointments to update
    }

    const batch = writeBatch(db);
    snapshot.docs.forEach(doc => {
        batch.update(doc.ref, { 
            status: 'completed',
            updatedAt: serverTimestamp()
        });
    });

    await batch.commit();
}


// --- FAQ Service ---
const faqsCollection = collection(db, 'faqs');

export async function createFaq(faqData: Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'>): Promise<FAQClient> {
  const now = serverTimestamp();
  const docRef = await addDoc(faqsCollection, { ...faqData, createdAt: now, updatedAt: now });
  const newFaqSnap = await getDoc(docRef);
  return toFaqClient({ id: newFaqSnap.id, ...newFaqSnap.data() } as FAQ);
}

// --- Knowledge Base Service ---
const knowledgeBaseCollection = collection(db, 'knowledgeBases');

export async function getKnowledgeBase(clinicId: string): Promise<KnowledgeBaseClient | null> {
  if (!clinicId) return null;
  const kbRef = doc(knowledgeBaseCollection, clinicId); 
  const kbSnap = await getDoc(kbRef);
  if (kbSnap.exists()) {
    return toKnowledgeBaseClient({ id: kbSnap.id, ...kbSnap.data() } as KnowledgeBase);
  }
  return null;
}

export async function saveKnowledgeBase(clinicId: string, content: string, userId: string): Promise<void> {
  const kbRef = doc(knowledgeBaseCollection, clinicId);
  const data = {
    content,
    clinicId, 
    lastUpdatedBy: userId,
    lastUpdatedAt: serverTimestamp(), 
  };
  await setDoc(kbRef, data, { merge: true });
}

// --- Message Template Service ---
const messageTemplatesCollection = collection(db, 'messageTemplates');

export async function getMessageTemplates(clinicId: string): Promise<MessageTemplateClient[]> {
    const q = query(messageTemplatesCollection, where('clinicId', '==', clinicId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => toMessageTemplateClient({ id: doc.id, ...doc.data() } as MessageTemplate));
}

export async function saveMessageTemplate(templateData: Omit<MessageTemplate, 'id' | 'createdAt' | 'updatedAt'>): Promise<void> {
    const { clinicId, type } = templateData;
    // The ID of the document will be a combination of clinicId and template type to ensure uniqueness
    const docId = `${clinicId}_${type}`;
    const templateRef = doc(messageTemplatesCollection, docId);
    
    await setDoc(templateRef, {
        ...templateData,
        updatedAt: serverTimestamp(),
        createdAt: serverTimestamp(), // This will only be set on creation due to merge
    }, { merge: true }); // Use merge to create or update
}



// --- WhatsApp Session Service ---
const whatsappSessionsCollection = collection(db, 'whatsappSessions');

export async function getWhatsappSession(clinicId: string): Promise<ClinicWhatsappSessionClient | null> {
  if (!clinicId) return null;
  const sessionRef = doc(whatsappSessionsCollection, clinicId);
  const sessionSnap = await getDoc(sessionRef);
  if (sessionSnap.exists()) {
    return toClinicWhatsappSessionClient({ id: sessionSnap.id, ...sessionSnap.data() } as ClinicWhatsappSession);
  }
  return null;
}

export async function resetWhatsappSession(clinicId: string): Promise<void> {
  const sessionRef = doc(db, 'whatsappSessions', clinicId);
  await setDoc(sessionRef, {
      clinicId: clinicId,
      status: 'DISCONNECTED',
      lastUpdatedAt: serverTimestamp(),
      qrData: null,
      errorMessage: null,
      sessionData: null,
  }, { merge: true });
}


// --- WhatsApp Command Service ---
const whatsappCommandsCollection = collection(db, 'whatsappCommands');

export async function sendCommandToWhatsappManager(clinicId: string, command: 'START' | 'STOP'): Promise<void> {
    const commandData: Omit<WhatsappCommand, 'id'> = {
        clinicId,
        command,
        createdAt: Timestamp.now(),
    };
    await addDoc(whatsappCommandsCollection, commandData);
}

// --- Chatbot Stats Service ---

export async function getChatbotStatsForToday(clinicId: string): Promise<ChatbotDailyStatsClient | null> {
    if (!clinicId) return null;
    
    const today = new Date();
    const dateString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    const statsDocRef = doc(db, 'chatbotStats', clinicId, 'daily', dateString);
    const statsSnap = await getDoc(statsDocRef);

    if (statsSnap.exists()) {
        return toChatbotDailyStatsClient({ id: statsSnap.id, ...statsSnap.data() } as ChatbotDailyStats);
    }
    
    return {
        id: dateString,
        clinicId,
        date: dateString,
        messagesHandled: 0,
        appointmentsScheduled: 0,
        faqsAnswered: 0,
        escalations: 0,
        lastUpdatedAt: new Date().toISOString()
    };
}

// --- Activity Log Service ---
const activityLogsCollection = collection(db, 'activityLogs');

export async function createActivityLog(logData: Omit<ActivityLog, 'id' | 'timestamp'>): Promise<void> {
  await addDoc(activityLogsCollection, {
    ...logData,
    timestamp: serverTimestamp(),
  });
}

export async function getRecentActivityLogs(clinicId: string, limitCount: number = 5): Promise<ActivityLogClient[]> {
  const q = query(
    activityLogsCollection,
    where('clinicId', '==', clinicId),
    orderBy('timestamp', 'desc'),
    limit(limitCount)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => toActivityLogClient({ id: doc.id, ...doc.data() } as ActivityLog));
}


// --- Service (Clinic's services) Service ---
const servicesCollection = collection(db, 'services');

export async function createService(clinicId: string, serviceData: ServiceCreateInput): Promise<ServiceClient> {
    const now = serverTimestamp();
    const docRef = await addDoc(servicesCollection, {
        ...serviceData,
        clinicId,
        createdAt: now,
        updatedAt: now,
    });
    const newServiceSnap = await getDoc(docRef);
    return toServiceClient({ id: newServiceSnap.id, ...newServiceSnap.data() } as Service);
}

export async function getServicesByClinic(clinicId: string): Promise<ServiceClient[]> {
    const q = query(servicesCollection, where('clinicId', '==', clinicId), orderBy('name', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => toServiceClient({ id: doc.id, ...doc.data() } as Service));
}

export async function updateService(serviceId: string, clinicId: string, data: ServiceUpdateInput): Promise<void> {
    const serviceRef = doc(db, 'services', serviceId);
    const docSnap = await getDoc(serviceRef);
    if (!docSnap.exists() || docSnap.data().clinicId !== clinicId) {
        throw new Error("Servicio no encontrado o permiso denegado.");
    }
    await updateDoc(serviceRef, {
        ...data,
        updatedAt: serverTimestamp(),
    });
}

export async function deleteService(serviceId: string, clinicId: string): Promise<void> {
    const serviceRef = doc(db, 'services', serviceId);
    const serviceSnap = await getDoc(serviceRef);
    if (serviceSnap.exists() && serviceSnap.data().clinicId === clinicId) {
        await deleteDoc(serviceRef);
    } else {
        throw new Error("Servicio no encontrado o no tienes permiso para eliminarlo.");
    }
}

// --- Bot Conversation Service ---
const botConversationsCollection = collection(db, 'botConversations');

export async function getPendingConversations(clinicId: string): Promise<BotConversationClient[]> {
    const q = query(
        botConversationsCollection,
        where('clinicId', '==', clinicId),
        where('state', 'in', ['awaiting_agent', 'agent_chat']),
        orderBy('lastMessageTimestamp', 'asc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => toBotConversationClient({ id: doc.id, ...doc.data() } as BotConversation));
}

export async function getConversationHistory(clinicId: string, patientId: string): Promise<BotConversationClient | null> {
    if (!clinicId || !patientId) return null;
    
    // Query by patientId instead of constructing the doc ID from phone number
    const q = query(
      botConversationsCollection, 
      where('clinicId', '==', clinicId), 
      where('patientId', '==', patientId),
      limit(1)
    );
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
        return null;
    }

    const conversationDoc = snapshot.docs[0];
    return toBotConversationClient({ id: conversationDoc.id, ...conversationDoc.data() } as BotConversation);
}

// --- Manual Reply Service ---
const manualRepliesCollection = collection(db, 'manualReplies');

export async function createManualReply(replyData: Omit<ManualReply, 'id' | 'createdAt' | 'status'>): Promise<string> {
    const docRef = await addDoc(manualRepliesCollection, {
        ...replyData,
        status: 'pending',
        createdAt: serverTimestamp(),
    });
    return docRef.id;
}


// --- Outgoing Message Service (for Cron & Reminders) ---
const outgoingMessagesCollection = collection(db, 'outgoingMessages');

export async function createOutgoingMessage(messageData: Omit<OutgoingMessage, 'id' | 'createdAt' | 'status'>): Promise<string> {
    const docRef = await addDoc(outgoingMessagesCollection, {
        ...messageData,
        status: 'pending',
        createdAt: serverTimestamp(),
    });
    return docRef.id;
}

export async function getOutgoingMessagesForAppointments(clinicId: string, appointmentIds: string[]): Promise<{[key: string]: ReminderStatus}> {
    if (appointmentIds.length === 0) {
        return {};
    }

    const allStatuses: {[key: string]: ReminderStatus} = {};
    const chunks: string[][] = [];

    // Firestore 'in' query supports a maximum of 30 elements
    for (let i = 0; i < appointmentIds.length; i += 30) {
        chunks.push(appointmentIds.slice(i, i + 30));
    }

    for (const chunk of chunks) {
        const q = query(
            outgoingMessagesCollection,
            where('clinicId', '==', clinicId),
            where('appointmentId', 'in', chunk),
            where('type', '==', 'reminder')
        );

        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
            const data = doc.data() as OutgoingMessage;
            if (data.appointmentId) {
                allStatuses[data.appointmentId] = data.status;
            }
        });
    }
    
    return allStatuses;
}

export async function getOutgoingWaitingListMessagesForPatients(clinicId: string, patientIds: string[]): Promise<{[key: string]: OutgoingMessageStatus}> {
    if (patientIds.length === 0) {
        return {};
    }

    const allStatuses: {[key: string]: OutgoingMessageStatus} = {};
    const chunks: string[][] = [];

    // Firestore 'in' query supports a maximum of 30 elements
    for (let i = 0; i < patientIds.length; i += 30) {
        chunks.push(patientIds.slice(i, i + 30));
    }

    for (const chunk of chunks) {
        const q = query(
            outgoingMessagesCollection,
            where('clinicId', '==', clinicId),
            where('patientId', 'in', chunk),
            where('type', '==', 'waiting_list')
        );

        const snapshot = await getDocs(q);
        snapshot.forEach(doc => {
            const data = doc.data() as OutgoingMessage;
            if (data.patientId) {
                // Assuming we want the latest message status for a patient
                if (!allStatuses[data.patientId] || data.createdAt.toMillis() > ((allStatuses[data.patientId] as any).createdAtMillis || 0)) {
                     allStatuses[data.patientId] = data.status;
                     // A bit of a hack to store timestamp for comparison without changing the return type signature
                     (allStatuses[data.patientId] as any).createdAtMillis = data.createdAt.toMillis();
                }
            }
        });
    }
    
    return allStatuses;
}


// --- Invitation Service ---
const userInvitationsCollection = collection(db, 'userInvitations');

export async function createInvitation(data: Omit<UserInvitation, 'id' | 'createdAt' | 'status'>): Promise<string> {
  const invitationData = {
    ...data,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
  };
  const docRef = await addDoc(userInvitationsCollection, invitationData);
  return docRef.id;
}

export async function getInvitationByEmail(email: string): Promise<UserInvitationClient | null> {
  const q = query(
    userInvitationsCollection,
    where('email', '==', email),
    where('status', '==', 'pending'),
    limit(1)
  );
  const snapshot = await getDocs(q);
  if (snapshot.empty) {
    return null;
  }
  const docSnap = snapshot.docs[0];
  return toUserInvitationClient({ id: docSnap.id, ...docSnap.data() } as UserInvitation);
}

export async function updateInvitationStatus(invitationId: string, status: 'accepted'): Promise<void> {
    const invitationRef = doc(userInvitationsCollection, invitationId);
    await updateDoc(invitationRef, { status });
}
