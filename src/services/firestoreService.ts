
'use server';

import { db, Timestamp, serverTimestamp } from '@/lib/firebase';
import type { UserProfile, Patient, Appointment, FAQ } from '@/types/firestore';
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
// Los usuarios se crean principalmente a través de Firebase Auth.
// Estas funciones son para gestionar perfiles de usuario adicionales en Firestore.

export async function createUserProfile(userId: string, data: Omit<UserProfile, 'id' | 'createdAt' | 'updatedAt' | 'email'> & { email: string }): Promise<UserProfile> {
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
  return { id: docRef.id, ...patientData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() }; // Estimación para el retorno inmediato
}

export async function getPatient(patientId: string): Promise<Patient | null> {
  const patientRef = doc(db, 'patients', patientId);
  const patientSnap = await getDoc(patientRef);
  if (patientSnap.exists()) {
    return { id: patientSnap.id, ...patientSnap.data() } as Patient;
  }
  return null;
}

export async function getPatientsByClinic(clinicId: string): Promise<Patient[]> {
  const q = query(patientsCollection, where('clinicId', '==', clinicId), orderBy('lastName', 'asc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Patient));
}

export async function updatePatient(patientId: string, data: Partial<Omit<Patient, 'id' | 'createdAt'>>): Promise<void> {
  const patientRef = doc(db, 'patients', patientId);
  await updateDoc(patientRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deletePatient(patientId: string): Promise<void> {
  const patientRef = doc(db, 'patients', patientId);
  await deleteDoc(patientRef);
  // Considerar borrado lógico (marcar como inactivo) en lugar de físico
}


// --- Appointment Service ---
const appointmentsCollection = collection(db, 'appointments');

export async function createAppointment(appointmentData: Omit<Appointment, 'id' | 'createdAt' | 'updatedAt'>): Promise<Appointment> {
  const now = serverTimestamp();
  const docRef = await addDoc(appointmentsCollection, {
    ...appointmentData,
    createdAt: now,
    updatedAt: now,
  });
  return { id: docRef.id, ...appointmentData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
}

export async function getAppointment(appointmentId: string): Promise<Appointment | null> {
  const apptRef = doc(db, 'appointments', appointmentId);
  const apptSnap = await getDoc(apptRef);
  if (apptSnap.exists()) {
    return { id: apptSnap.id, ...apptSnap.data() } as Appointment;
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

export async function updateAppointment(appointmentId: string, data: Partial<Omit<Appointment, 'id' | 'createdAt'>>): Promise<void> {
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
  return { id: docRef.id, ...faqData, createdAt: Timestamp.now(), updatedAt: Timestamp.now() };
}

export async function getFaq(faqId: string): Promise<FAQ | null> {
  const faqRef = doc(db, 'faqs', faqId);
  const faqSnap = await getDoc(faqRef);
  if (faqSnap.exists()) {
    return { id: faqSnap.id, ...faqSnap.data() } as FAQ;
  }
  return null;
}

export async function getAllFaqs(clinicId?: string): Promise<FAQ[]> {
  let q;
  if (clinicId) {
    q = query(faqsCollection, where('clinicId', '==', clinicId), where('isActive', '==', true), orderBy('category', 'asc'), orderBy('question', 'asc'));
  } else {
    // Para FAQs globales o si no se filtra por clínica
    q = query(faqsCollection, where('isActive', '==', true), orderBy('category', 'asc'), orderBy('question', 'asc'));
  }
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as FAQ));
}

export async function updateFaq(faqId: string, data: Partial<Omit<FAQ, 'id' | 'createdAt'>>): Promise<void> {
  const faqRef = doc(db, 'faqs', faqId);
  await updateDoc(faqRef, {
    ...data,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteFaq(faqId: string): Promise<void> {
  const faqRef = doc(db, 'faqs', faqId);
  await deleteDoc(faqRef);
  // O marcar como inactivo: await updateFaq(faqId, { isActive: false });
}

// Knowledge Base (Texto libre como en la página de FAQ actual)
// Asumiendo un documento por clínica en una colección 'knowledgeBases'
const knowledgeBaseCollection = collection(db, 'knowledgeBases');

export async function getKnowledgeBase(clinicId: string): Promise<string | null> {
  const kbRef = doc(knowledgeBaseCollection, clinicId); // Asumiendo que el ID del documento es el clinicId
  const kbSnap = await getDoc(kbRef);
  if (kbSnap.exists()) {
    return (kbSnap.data() as { content: string; lastUpdatedAt: Timestamp }).content;
  }
  return null;
}

export async function saveKnowledgeBase(clinicId: string, content: string, userId: string): Promise<void> {
  const kbRef = doc(knowledgeBaseCollection, clinicId);
  await setDoc(kbRef, { 
    content,
    clinicId, // Redundante si el ID del doc es clinicId, pero útil para queries
    lastUpdatedAt: serverTimestamp(),
    lastUpdatedBy: userId 
  }, { merge: true }); // merge: true para crear si no existe o actualizar si existe
}

