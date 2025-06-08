
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, Timestamp, FieldValue, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyArcxQutnl3_FveKSktVX1KvLeGyEhzD88", // Manteniendo la clave original para el ejemplo
  authDomain: "soro-c3b3e.firebaseapp.com",
  projectId: "soro-c3b3e",
  storageBucket: "soro-c3b3e.firebasestorage.app", // Corregido el dominio del storage bucket
  messagingSenderId: "214104654577",
  appId: "1:214104654577:web:6ca170daa9bd1068fa1f50",
  measurementId: "G-3YDJGM2ZR1"
};

// Initialize Firebase
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
const db = getFirestore(app);

export { app, auth, googleProvider, db, Timestamp, FieldValue, serverTimestamp };
