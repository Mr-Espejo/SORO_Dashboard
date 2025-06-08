
"use client";

import type { User } from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { auth, googleProvider } from '@/lib/firebase';
import { signInWithPopup, onAuthStateChanged, signOut } from 'firebase/auth';
import { useToast } from '@/hooks/use-toast';
import { syncUserProfile } from '@/app/actions/userActions'; // Importar la nueva Server Action
import type { AuthUserSyncData } from '@/types/firestore';

interface AuthContextType {
  user: User | null; // Usuario de Firebase Auth
  // userProfile: UserProfile | null; // Opcional: Perfil de Firestore
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // const [userProfile, setUserProfile] = useState<UserProfile | null>(null); // Opcional
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Si hay un usuario, intentar sincronizar/cargar su perfil de Firestore
        // Esto podría hacerse aquí o en signInWithGoogle, o incluso cargar on-demand.
        // Por ahora, el signInWithGoogle se encarga de la creación inicial.
        // Aquí podríamos cargar el perfil si ya existe:
        // const profileResult = await syncUserProfile({ uid: currentUser.uid, email: currentUser.email, displayName: currentUser.displayName, photoURL: currentUser.photoURL });
        // if (profileResult.success && profileResult.profile) {
        //   setUserProfile(profileResult.profile);
        // }
      } else {
        // setUserProfile(null);
      }
      setLoading(false);
      if (currentUser && pathname && (pathname === '/login' || pathname === '/register')) {
        router.push('/dashboard');
      } else if (!currentUser && pathname && pathname.startsWith('/dashboard')) {
        router.push('/login');
      }
    });
    return () => unsubscribe();
  }, [router, pathname]); // No incluir userProfile aquí para evitar bucles si se usa

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // onAuthStateChanged se encargará de setUser(result.user)
      
      // Sincronizar/Crear perfil en Firestore
      if (result.user) {
        const authUserData: AuthUserSyncData = {
          uid: result.user.uid,
          email: result.user.email,
          displayName: result.user.displayName,
          photoURL: result.user.photoURL,
        };
        const profileSyncResult = await syncUserProfile(authUserData);
        if (!profileSyncResult.success) {
          console.error("Error al sincronizar perfil de Firestore:", profileSyncResult.error);
          toast({
            title: "Error de Perfil",
            description: profileSyncResult.error || "No se pudo sincronizar el perfil de usuario con la base de datos.",
            variant: "destructive",
          });
          // Considerar si cerrar sesión o permitir continuar sin perfil de Firestore
        } else {
          // setUserProfile(profileSyncResult.profile || null); // Opcional: si guardas perfil en contexto
          if (profileSyncResult.isNewUser) {
             toast({
                title: "¡Cuenta Creada!",
                description: "Tu perfil de clínica ha sido creado.",
             });
          }
        }
      }

      toast({
        title: "Inicio de Sesión Exitoso",
        description: `¡Bienvenido de nuevo, ${result.user.displayName || result.user.email}!`,
      });
      // La redirección ya la maneja el useEffect de onAuthStateChanged
    } catch (error) {
      console.error("Error al iniciar sesión con Google:", error);
      toast({
        title: "Error de Inicio de Sesión",
        description: "No se pudo iniciar sesión con Google. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setLoading(false); 
    }
    // setLoading(false) es manejado por onAuthStateChanged.
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      // setUser(null) y setUserProfile(null) serán manejados por onAuthStateChanged
      toast({
        title: "Sesión Cerrada",
        description: "Has cerrado sesión exitosamente.",
      });
      router.push('/login'); // Redirección explícita aquí es buena
    } catch (error) {
      console.error("Error al cerrar sesión:", error);
      toast({
        title: "Error al Cerrar Sesión",
        description: "No se pudo cerrar la sesión. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
    } finally {
      setLoading(false); // Asegurar que loading se ponga en false
    }
  };

  return (
    <AuthContext.Provider value={{ user, /* userProfile, */ loading, signInWithGoogle, logout }}>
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
