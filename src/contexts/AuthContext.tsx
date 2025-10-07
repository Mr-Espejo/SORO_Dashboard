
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
      setLoading(true); // Start loading whenever auth state might change
      
      if (currentUser) {
        setUser(currentUser); // Set Firebase user immediately
        const profileSyncResult = await syncUserProfile({
            uid: currentUser.uid,
            email: currentUser.email,
            displayName: currentUser.displayName,
            photoURL: currentUser.photoURL,
        });

        if (profileSyncResult.success && profileSyncResult.profile) {
            setUserProfile(profileSyncResult.profile);
        } else {
            console.error("Critical: Failed to sync user profile on auth state change:", profileSyncResult.error);
            // If profile sync fails, something is wrong. Log out to be safe.
            setUserProfile(null);
            await signOut(auth); // This will trigger onAuthStateChanged again with null
            toast({
                title: "Error de Perfil",
                description: "No se pudo cargar tu perfil de clínica. Se ha cerrado la sesión.",
                variant: "destructive"
            });
        }
      } else {
        setUser(null);
        setUserProfile(null); // Clear profile on logout
      }

      setLoading(false);
      
      // Redirection logic
      if (currentUser && (pathname === '/login' || pathname === '/register')) {
        router.push('/dashboard');
      } else if (!currentUser && pathname && pathname.startsWith('/dashboard')) {
        router.push('/login');
      }
    });
    return () => unsubscribe();
  }, [router, pathname, toast]);

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      
      // After signInWithPopup, onAuthStateChanged will automatically be triggered.
      // We don't need to manually sync the profile here, as the useEffect hook will handle it.
      // This avoids duplicate sync calls and state updates.
      
      toast({
        title: "Inicio de Sesión Exitoso",
        description: `¡Bienvenido, ${result.user.displayName || result.user.email}!`,
      });

    } catch (error) {
      console.error("Error signing in with Google:", error);
      toast({
        title: "Error de Inicio de Sesión",
        description: "No se pudo iniciar sesión con Google. Por favor, inténtalo de nuevo.",
        variant: "destructive",
      });
      setUser(null); 
      setUserProfile(null);
      setLoading(false); // Ensure loading is false on error
    }
    // onAuthStateChanged will handle setting loading to false on success.
  };

  const logout = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      toast({
        title: "Sesión Cerrada",
        description: "Has cerrado sesión exitosamente.",
      });
      // onAuthStateChanged will handle redirection and state cleanup.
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
