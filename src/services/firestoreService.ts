
'use server';

import { db, Timestamp, serverTimestamp } from '@/lib/firebase';
import type { 
  UserProfile, 
  Patient, 
  Appointment, 
  FAQ, 
  KnowledgeBase, 
  AuthUserSyncData, 
  KnowledgeBaseClient,
  ClinicWhatsappSession,
  ClinicWhatsappSessionClient,
  WhatsappStatus,
  ChatbotDailyStats,
  ChatbotDailyStatsClient,
  WhatsappCommand,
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
  limit
} from 'firebase/firestore';

// --- User Profile Service ---
export async function createUserProfile(userId: string, data: { email: string; displayName?: string | null; photoURL?: string | null; clinicId: string; role: UserProfile['role'] }): Promise<UserProfile> {
  const userRef = doc(db, 'users', userId);
  const now = Timestamp.now();
  const profileData: UserProfile = {
    id: userId,
    email: data.email,
    displayName: data.displayName || null,
    photoURL: data.photoURL || null,
    role: data.role,
    clinicId: data.clinicId,
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(userRef, profileData);
  return profileData;
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  if (!userId) return null;
  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    return userSnap.data() as UserProfile;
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

// --- Patient Service ---
const patientsCollection = collection(db, 'patients');

export async function createPatient(patientData: Omit<Patient, 'id' | 'createdAt' | 'updatedAt'>): Promise<Patient> {
  const now = serverTimestamp();
  const docRef = await addDoc(patientsCollection, {
    ...patientData, 
    createdAt: now,
    updatedAt: now,
  });
  // For immediate return, simulate serverTimestamp with current client time.
  // The actual serverTimestamp will be written by Firestore.
  const returnablePatientData = { ...patientData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
  return { id: docRef.id, ...returnablePatientData };
}

export async function getPatient(patientId: string, clinicId: string): Promise<Patient | null> {
  const patientRef = doc(db, 'patients', patientId);
  const patientSnap = await getDoc(patientRef);
  if (patientSnap.exists()) {
    const patient = { id: patientSnap.id, ...patientSnap.data() } as Patient;
    if (patient.clinicId === clinicId) {
      return patient;
    }
  }
  return null;
}

export async function getPatientsByClinic(clinicId: string): Promise<Patient[]> {
  const q = query(patientsCollection, where('clinicId', '==', clinicId), orderBy('lastName', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient));
}

export async function updatePatient(patientId: string, clinicId: string, data: Partial<Omit<Patient, 'id' | 'createdAt' | 'clinicId'>>): Promise<void> {
  const currentPatient = await getPatient(patientId, clinicId);
  if (!currentPatient) {
    throw new Error("Paciente no encontrado o no pertenece a esta clínica.");
  }
  const patientRef = doc(db, 'patients', patientId);
  await updateDoc(patientRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePatient(patientId: string, clinicId: string): Promise<void> {
  const currentPatient = await getPatient(patientId, clinicId);
  if (!currentPatient) {
    throw new Error("Paciente no encontrado o no pertenece a esta clínica.");
  }
  const patientRef = doc(db, 'patients', patientId);
  await deleteDoc(patientRef);
}


// --- Appointment Service ---
const appointmentsCollection = collection(db, 'appointments');

export async function createAppointment(appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<Appointment> {
  const now = serverTimestamp();
  const docRef = await addDoc(appointmentsCollection, {
    ...appointmentData,
    status: 'scheduled' as Appointment['status'], // Default status
    createdAt: now,
    updatedAt: now,
  });
  // For immediate return, simulate serverTimestamp with current client time.
  const returnableAppointmentData = { 
    ...appointmentData, 
    status: 'scheduled' as Appointment['status'],
    createdAt: Timestamp.now(), 
    updatedAt: Timestamp.now() 
  };
  return { id: docRef.id, ...returnableAppointmentData };
}

export async function getAppointment(appointmentId: string, clinicId: string): Promise<Appointment | null> {
  const apptRef = doc(db, 'appointments', appointmentId);
  const apptSnap = await getDoc(apptRef);
  if (apptSnap.exists()) {
    const appointment = { id: apptSnap.id, ...apptSnap.data() } as Appointment;
    if (appointment.clinicId === clinicId) {
      return appointment;
    }
  }
  return null;
}

export async function getAppointmentsForPatient(patientId: string, clinicId: string): Promise<Appointment[]> {
  const q = query(
    appointmentsCollection, 
    where('patientId', '==', patientId), 
    where('clinicId', '==', clinicId), 
    orderBy('startDateTime', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Appointment));
}

export async function getAppointmentsByDateRange(clinicId: string, startDate: Date, endDate: Date): Promise<Appointment[]> {
  const q = query(
    appointmentsCollection,
    where('clinicId', '==', clinicId),
    where('startDateTime', '>=', Timestamp.fromDate(startDate)),
    where('startDateTime', '<=', Timestamp.fromDate(endDate)), // Note: for a single day, endDate should be end of that day
    orderBy('startDateTime', 'asc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Appointment);
}

export async function getUpcomingAppointments(clinicId: string, limitCount: number = 50): Promise<Appointment[]> {
  const now = Timestamp.now();
  const q = query(
    appointmentsCollection,
    where('clinicId', '==', clinicId),
    where('startDateTime', '>=', now),
    orderBy('startDateTime', 'asc'),
    limit(limitCount)
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Appointment);
}


export async function updateAppointment(appointmentId: string, clinicId: string, data: Partial<Omit<Appointment, 'id' | 'createdAt' | 'clinicId'>>): Promise<void> {
  const currentAppointment = await getAppointment(appointmentId, clinicId);
  if (!currentAppointment) {
    throw new Error("Cita no encontrada o no pertenece a esta clínica.");
  }
  const apptRef = doc(db, 'appointments', appointmentId);
  await updateDoc(apptRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

// --- FAQ Service ---
const faqsCollection = collection(db, 'faqs');

export async function createFaq(faqData: Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'>): Promise<FAQ> {
  const now = serverTimestamp();
  const docRef = await addDoc(faqsCollection, {
    ...faqData, 
    createdAt: now,
    updatedAt: now,
  });
  const returnableFaqData = { ...faqData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
  return { id: docRef.id, ...returnableFaqData };
}

// --- Knowledge Base Service ---
const knowledgeBaseCollection = collection(db, 'knowledgeBases');

// Helper to convert KnowledgeBase with Timestamps to KnowledgeBaseClient with ISO strings
function toKnowledgeBaseClient(kb: KnowledgeBase): KnowledgeBaseClient {
  return {
    ...kb,
    id: kb.id!, 
    lastUpdatedAt: kb.lastUpdatedAt.toDate().toISOString(),
  };
}

export async function getKnowledgeBase(clinicId: string): Promise<KnowledgeBaseClient | null> {
  if (!clinicId) return null;
  const kbRef = doc(knowledgeBaseCollection, clinicId); 
  const kbSnap = await getDoc(kbRef);
  if (kbSnap.exists()) {
    const kbData = { id: kbSnap.id, ...kbSnap.data() } as KnowledgeBase;
    return toKnowledgeBaseClient(kbData);
  }
  return null;
}

export async function saveKnowledgeBase(clinicId: string, content: string, userId: string): Promise<void> {
  const kbRef = doc(knowledgeBaseCollection, clinicId);
  const data: Omit<KnowledgeBase, 'id' | 'lastUpdatedAt'> & { lastUpdatedAt: any } = {
    content,
    clinicId, 
    lastUpdatedBy: userId,
    lastUpdatedAt: serverTimestamp(), 
  };
  await setDoc(kbRef, data, { merge: true });
}

// --- WhatsApp Session Service ---
const whatsappSessionsCollection = collection(db, 'whatsappSessions');

export async function getWhatsappSession(clinicId: string): Promise<ClinicWhatsappSession | null> {
  if (!clinicId) return null;
  const sessionRef = doc(whatsappSessionsCollection, clinicId);
  const sessionSnap = await getDoc(sessionRef);
  if (sessionSnap.exists()) {
    return { id: sessionSnap.id, ...sessionSnap.data() } as ClinicWhatsappSession;
  }
  return null;
}

export async function saveWhatsappSession(
  clinicId: string, 
  data: Partial<Omit<ClinicWhatsappSession, 'id' | 'clinicId' | 'lastUpdatedAt'>> & {status: WhatsappStatus}
): Promise<ClinicWhatsappSession> {
  const sessionRef = doc(whatsappSessionsCollection, clinicId);
  const now = Timestamp.now(); // Using client-side timestamp for immediate feedback
  
  const sessionToSave: Partial<ClinicWhatsappSession> = {
    ...data,
    clinicId: clinicId,
    lastUpdatedAt: now, // Will be serverTimestamp on actual write if merge:true and field exists
  };

  if (data.status === 'PENDING_QR_SCAN') {
    sessionToSave.lastConnectionAttempt = now;
  }
  
  await setDoc(sessionRef, { ...sessionToSave, lastUpdatedAt: serverTimestamp() }, { merge: true });
  
  // Construct the full object for return, simulating serverTimestamp
  const fullSessionData: ClinicWhatsappSession = {
    id: clinicId,
    clinicId: clinicId,
    status: data.status,
    qrData: data.qrData !== undefined ? data.qrData : (await getDoc(sessionRef)).data()?.qrData, // keep existing if not provided
    sessionData: data.sessionData !== undefined ? data.sessionData : (await getDoc(sessionRef)).data()?.sessionData,
    lastUpdatedAt: now,
    lastConnectionAttempt: sessionToSave.lastConnectionAttempt || (await getDoc(sessionRef)).data()?.lastConnectionAttempt,
    errorMessage: data.errorMessage !== undefined ? data.errorMessage : (await getDoc(sessionRef)).data()?.errorMessage,
  };
  return fullSessionData;
}


export async function deleteWhatsappSession(clinicId: string): Promise<void> {
  if (!clinicId) return;
  const sessionRef = doc(whatsappSessionsCollection, clinicId);
  await deleteDoc(sessionRef);
}

// --- NEW: WhatsApp Command Service ---
const whatsappCommandsCollection = collection(db, 'whatsappCommands');

export async function sendCommandToWhatsappManager(clinicId: string, command: 'START' | 'STOP'): Promise<void> {
    const commandData: Omit<WhatsappCommand, 'id'> = {
        clinicId,
        command,
        createdAt: Timestamp.now(), // Client-side timestamp is fine for this
    };
    // Use addDoc to create a new command document with a unique ID
    await addDoc(whatsappCommandsCollection, commandData);
}


// --- Chatbot Stats Service ---
const chatbotStatsCollection = collection(db, 'chatbotStats');

function toChatbotDailyStatsClient(stats: ChatbotDailyStats): ChatbotDailyStatsClient {
    return {
        ...stats,
        id: stats.id!,
        lastUpdatedAt: stats.lastUpdatedAt.toDate().toISOString(),
    };
}

export async function getChatbotStatsForToday(clinicId: string): Promise<ChatbotDailyStatsClient | null> {
    if (!clinicId) return null;
    
    const today = new Date();
    const dateString = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    const statsDocRef = doc(chatbotStatsCollection, clinicId, 'daily', dateString);
    const statsSnap = await getDoc(statsDocRef);

    if (statsSnap.exists()) {
        const statsData = { id: statsSnap.id, ...statsSnap.data() } as ChatbotDailyStats;
        return toChatbotDailyStatsClient(statsData);
    }
    
    // If no stats for today, return a default object with zeros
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
