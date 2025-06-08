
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
        // If user is logged in, try to fetch their Firestore profile
        // This could also be done once after login, but doing it here ensures it's fresh
        // if profile sync happens elsewhere or for robustness.
        // For performance, consider if this is needed on every auth state change.
        const profileSyncResult = await syncUserProfile({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
        });
        if (profileSyncResult.success && profileSyncResult.profile) {
            setUserProfile(profileSyncResult.profile);
        } else {
            // If profile sync fails here after user is already authenticated,
            // it's a problem. Could log out or show error.
            // For now, we'll allow proceeding without profile, DashboardLayout might restrict.
            setUserProfile(null);
            console.error("Error refreshing user profile on auth state change:", profileSyncResult.error);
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
  }, [router, pathname]); // router and pathname are dependencies.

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
        // syncUserProfile is now also called by onAuthStateChanged,
        // but calling it here ensures profile is created/updated immediately on new sign-in,
        // and we get the toast messages for new user creation.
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
          // onAuthStateChanged will handle setUser, setLoading(false) and redirection.
        } else {
          console.error("Error crítico al sincronizar perfil de Firestore:", profileSyncResult.error);
          toast({
            title: "Error Crítico de Perfil",
            description: `No se pudo configurar tu perfil de clínica: ${profileSyncResult.error || 'Error desconocido.'}. Se cerrará la sesión.`,
            variant: "destructive",
            duration: 7000, 
          });
          await signOut(auth); // Forzar cierre de sesión
          // onAuthStateChanged se encargará de setUser(null), setLoading(false) y redirección a login.
          return; 
        }
      } else {
         // This case is unlikely if signInWithPopup resolves without error and no user.
         // If it happens, onAuthStateChanged should handle it.
         setLoading(false); // Ensure loading stops if we somehow get here.
      }
    } catch (error) {
      console.error("Error al iniciar sesión con Google:", error);
      toast({
        title: "Error de Inicio de Sesión",
        description: "No se pudo iniciar sesión con Google. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setUser(null); 
      setUserProfile(null);
      setLoading(false); // Ensure loading stops on error.
    }
    // setLoading(false) is handled by onAuthStateChanged in happy path, or explicitly in error/critical failure.
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      // onAuthStateChanged will handle setUser(null), setUserProfile(null), and setLoading(false)
      toast({
        title: "Sesión Cerrada",
        description: "Has cerrado sesión exitosamente.",
      });
      router.push('/login'); 
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
      toast({
        title: "Error al Cerrar Sesión",
        description: "No se pudo cerrar la sesión. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setLoading(false); // Ensure loading stops on error.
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
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
