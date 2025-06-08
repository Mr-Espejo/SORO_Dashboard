
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, googleProvider } from '@/lib/firebase';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { syncUserProfile } from '@/app/actions/userActions';
import type { AuthUserSyncData, UserProfile } from '@/types/firestore';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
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
          // onAuthStateChanged se encargará de setUser, setLoading(false) y la redirección si es necesaria.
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
        // Este caso es muy improbable si signInWithPopup resuelve correctamente.
        // Si sucede, onAuthStateChanged debería ser llamado con null.
        // Por seguridad, nos aseguramos que loading se ponga a false.
        setLoading(false);
      }
    } catch (error) {
      console.error("Error al iniciar sesión con Google:", error);
      toast({
        title: "Error de Inicio de Sesión",
        description: "No se pudo iniciar sesión con Google. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setUser(null); 
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      toast({
        title: "Sesión Cerrada",
        description: "Has cerrado sesión exitosamente.",
      });
      // onAuthStateChanged se encargará de setUser(null), setLoading(false)
      // y la redirección a /login si estamos en una página protegida.
      // Forzamos redirección aquí para mayor claridad si el usuario está, por ejemplo, en /dashboard.
      router.push('/login'); 
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
      toast({
        title: "Error al Cerrar Sesión",
        description: "No se pudo cerrar la sesión. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, logout }}>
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
