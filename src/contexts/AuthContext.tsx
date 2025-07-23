
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, googleProvider } from '@/lib/firebase';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { syncUserProfile } from '@/app/actions/userActions';
import type { AuthUserSyncData, UserProfileClient } from '@/types/firestore';

interface AuthContextType {
  user: User | null;
  userProfile: UserProfileClient | null; // Store the Firestore profile
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileClient | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // If user is logged in, try to fetch their Firestore profile.
        // This makes sure the profile is always fresh.
        const profileSyncResult = await syncUserProfile({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
        });

        if (profileSyncResult.success && profileSyncResult.profile) {
            setUserProfile(profileSyncResult.profile);
        } else {
            // ** FIX **: Don't treat a failed sync as a critical error.
            // This can happen if the user is new and the profile doesn't exist yet,
            // or if rules are still propagating. Allow the user to proceed.
            // The app can function with just the basic auth 'user' object.
            setUserProfile(null);
            console.warn("Could not sync user profile. This is expected for new users or if rules are strict. Error:", profileSyncResult.error);
        }
      } else {
        setUserProfile(null); // Clear profile on logout
      }
      setLoading(false);
      if (currentUser && (pathname === '/login' || pathname === '/register')) {
        router.push('/dashboard');
      } else if (!currentUser && pathname && pathname.startsWith('/dashboard')) {
        router.push('/login');
      }
    });
    return () => unsubscribe();
  }, [router, pathname]);

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      
      if (result.user) {
        const authUserData: AuthUserSyncData = {
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
        };
        
        const profileSyncResult = await syncUserProfile(authUserData);

        if (profileSyncResult.success && profileSyncResult.profile) {
          setUserProfile(profileSyncResult.profile); // Set profile in context
          if (profileSyncResult.isNewUser) {
             toast({
                title: "¡Cuenta Creada!",
                description: "Tu perfil de clínica ha sido creado.",
             });
          }
          toast({
            title: "Inicio de Sesión Exitoso",
            description: `¡Bienvenido de nuevo, ${result.user.displayName || result.user.email}!`,
          });
          // onAuthStateChanged handles redirection
        } else {
          // A sync failure on first sign-in is a bigger problem than on refresh.
          console.error("Critical error syncing Firestore profile on login:", profileSyncResult.error);
          toast({
            title: "Error Crítico de Perfil",
            description: `No se pudo configurar tu perfil de clínica: ${profileSyncResult.error || 'Error desconocido.'}. Se cerrará la sesión.`,
            variant: "destructive",
            duration: 7000, 
          });
          await signOut(auth);
          return; 
        }
      }
    } catch (error) {
      console.error("Error signing in with Google:", error);
      toast({
        title: "Error de Inicio de Sesión",
        description: "No se pudo iniciar sesión con Google. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setUser(null); 
      setUserProfile(null);
      setLoading(false);
    }
    // setLoading(false) is handled by onAuthStateChanged.
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      toast({
        title: "Sesión Cerrada",
        description: "Has cerrado sesión exitosamente.",
      });
      router.push('/login'); 
    } catch (error) {
      console.error("Error logging out:", error);
      toast({
        title: "Error al Cerrar Sesión",
        description: "No se pudo cerrar la sesión. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, signInWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
