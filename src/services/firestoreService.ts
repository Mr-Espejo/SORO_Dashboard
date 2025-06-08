
'use server';

import { db, Timestamp, serverTimestamp } from '@/lib/firebase';
import type { UserProfile, Patient, Appointment, FAQ, KnowledgeBase } from '@/types/firestore';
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
export async function createUserProfile(userId: string, data: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt' | 'email'> & { email: string }): Promise<UserProfile> {
  const userRef = doc(db, 'users', userId);
  const now = Timestamp.now();
  const profileData: UserProfile = {
    id: userId,
    email: data.email,
    displayName: data.displayName || null,
    photoURL: data.photoURL || null,
    role: data.role,
    clinicId: data.clinicId, // clinicId debe ser proporcionado al crear el perfil
    createdAt: now,
    updatedAt: now,
  };
  await setDoc(userRef, profileData);
  return profileData;
}

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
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
    ...patientData, // clinicId y createdBy deben estar en patientData
    createdAt: now,
    updatedAt: now,
  });
  // Para el retorno inmediato, creamos Timestamps del cliente, Firestore usará los del servidor.
  const returnablePatientData = { ...patientData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
  return { id: docRef.id, ...returnablePatientData };
}

export async function getPatient(patientId: string, clinicId: string): Promise<Patient | null> {
  const patientRef = doc(db, 'patients', patientId);
  const patientSnap = await getDoc(patientRef);
  if (patientSnap.exists()) {
    const patient = { id: patientSnap.id, ...patientSnap.data() } as Patient;
    // Asegurar que el paciente pertenece a la clínica solicitada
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
  const patientRef = doc(db, 'patients', patientId);
  // Opcional: verificar que el paciente pertenece a la clínica antes de actualizar
  const currentPatient = await getPatient(patientId, clinicId);
  if (!currentPatient) {
    throw new Error("Paciente no encontrado o no pertenece a esta clínica.");
  }
  await updateDoc(patientRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePatient(patientId: string, clinicId: string): Promise<void> {
  // Opcional: verificar que el paciente pertenece a la clínica antes de eliminar
  const currentPatient = await getPatient(patientId, clinicId);
  if (!currentPatient) {
    throw new Error("Paciente no encontrado o no pertenece a esta clínica.");
  }
  const patientRef = doc(db, 'patients', patientId);
  await deleteDoc(patientRef);
}


// --- Appointment Service ---
const appointmentsCollection = collection(db, 'appointments');

export async function createAppointment(appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Appointment> {
  const now = serverTimestamp();
  const docRef = await addDoc(appointmentsCollection, {
    ...appointmentData, // clinicId, patientId, createdBy deben estar aquí
    createdAt: now,
    updatedAt: now,
  });
  const returnableAppointmentData = { ...appointmentData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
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
    where('startDateTime', '<=', Timestamp.fromDate(endDate)),
    orderBy('startDateTime', 'asc')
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
// Asumiendo que las FAQs son específicas de la clínica
const faqsCollection = collection(db, 'faqs');

export async function createFaq(faqData: Omit<FAQ, 'id' | 'createdAt' | 'updatedAt'>): Promise<FAQ> {
  const now = serverTimestamp();
  const docRef = await addDoc(faqsCollection, {
    ...faqData, // clinicId y createdBy deben estar aquí
    createdAt: now,
    updatedAt: now,
  });
  const returnableFaqData = { ...faqData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
  return { id: docRef.id, ...returnableFaqData };
}

export async function getFaq(faqId: string, clinicId: string): Promise<FAQ | null> {
  const faqRef = doc(db, 'faqs', faqId);
  const faqSnap = await getDoc(faqRef);
  if (faqSnap.exists()) {
    const faq = { id: faqSnap.id, ...faqSnap.data() } as FAQ;
    if (faq.clinicId === clinicId) {
      return faq;
    }
  }
  return null;
}

export async function getAllFaqsByClinic(clinicId: string): Promise<FAQ[]> {
  const q = query(faqsCollection, where('clinicId', '==', clinicId), where('isActive', '==', true), orderBy('category', 'asc'), orderBy('question', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FAQ));
}

export async function updateFaq(faqId: string, clinicId: string, data: Partial<Omit<FAQ, 'id' | 'createdAt' | 'clinicId'>>): Promise<void> {
  const currentFaq = await getFaq(faqId, clinicId);
  if (!currentFaq) {
    throw new Error("FAQ no encontrada o no pertenece a esta clínica.");
  }
  const faqRef = doc(db, 'faqs', faqId);
  await updateDoc(faqRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteFaq(faqId: string, clinicId: string): Promise<void> {
  const currentFaq = await getFaq(faqId, clinicId);
  if (!currentFaq) {
    throw new Error("FAQ no encontrada o no pertenece a esta clínica.");
  }
  const faqRef = doc(db, 'faqs', faqId);
  await deleteDoc(faqRef);
}

// Knowledge Base (Texto libre como en la página de FAQ actual)
const knowledgeBaseCollection = collection(db, 'knowledgeBases'); // plural

export async function getKnowledgeBase(clinicId: string): Promise<KnowledgeBase | null> {
  const kbRef = doc(knowledgeBaseCollection, clinicId); // El ID del documento es el clinicId
  const kbSnap = await getDoc(kbRef);
  if (kbSnap.exists()) {
    return { id: kbSnap.id, ...kbSnap.data() } as KnowledgeBase;
  }
  return null;
}

export async function saveKnowledgeBase(clinicId: string, content: string, userId: string): Promise<void> {
  const kbRef = doc(knowledgeBaseCollection, clinicId); // El ID del documento es el clinicId
  const data: Omit<KnowledgeBase, 'id' | 'lastUpdatedAt'> & { lastUpdatedAt: any } = {
    content,
    clinicId, 
    lastUpdatedBy: userId,
    lastUpdatedAt: serverTimestamp(), 
  };
  await setDoc(kbRef, data, { merge: true });
}
