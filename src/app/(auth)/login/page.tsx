"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';
import * as React from 'react';

export default function LoginPage() {
  const router = useRouter();
  const { signInWithGoogle, loading: authLoading, user } = useAuth(); 
  
  // Redirigir si el usuario ya está autenticado y la autenticación no está en curso
  React.useEffect(() => {
    if (user && !authLoading) {
      router.push('/dashboard');
    }
  }, [user, authLoading, router]);

  // Si AuthContext está cargando (ej. verificando estado inicial, o procesando un inicio de sesión),
  // mostramos un cargador en lugar del formulario de login.
  if (authLoading && !user) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }
  
  // Si el usuario existe, el useEffect de arriba lo redirigirá. Mientras tanto, mostramos un cargador.
  if (user) {
     return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    await signInWithGoogle();
  };

  return (
    <Card className="w-full max-w-md shadow-2xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="font-headline text-2xl">Acceso a la Clínica</CardTitle>
        <CardDescription>Usa tu cuenta de Google para acceder a tu panel de SORO™.</CardDescription>
      </CardHeader>
      <CardContent>
          <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={authLoading}>
            {authLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GoogleIcon className="mr-2 h-5 w-5" />}
            Continuar con Google
          </Button>
      </CardContent>
      <CardFooter className="flex justify-center">
        <p className="text-xs text-muted-foreground text-center px-4">
          Tu cuenta de clínica se creará automáticamente en tu primer inicio de sesión.
        </p>
      </CardFooter>
    </Card>
  );
}

function GoogleIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" fill="#4285F4"/>
      <path d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" fillOpacity="0.2" fill="black"/>
      <path d="M24 46c5.9 0 11.2-1.9 15.1-5.1l-6.4-6.4c-2.3 1.7-5.2 2.6-8.7 2.6-6.1 0-11.2-4-13-9.4l-6.8 5.3C7.2 40.1 15 46 24 46z" fill="#34A853"/>
      <path d="M24 46c5.9 0 11.2-1.9 15.1-5.1l-6.4-6.4c-2.3 1.7-5.2 2.6-8.7 2.6-6.1 0-11.2-4-13-9.4l-6.8 5.3C7.2 40.1 15 46 24 46z" fillOpacity="0.2" fill="black"/>
      <path d="M4.2 29.3c-.4-1.2-.6-2.5-.6-3.9s.2-2.6.6-3.9L.7 17C.2 19.4 0 21.7 0 24s.2 4.6.7 7l3.5-2.7z" fill="#FBBC05"/>
      <path d="M4.2 29.3c-.4-1.2-.6-2.5-.6-3.9s.2-2.6.6-3.9L.7 17C.2 19.4 0 21.7 0 24s.2 4.6.7 7l3.5-2.7z" fillOpacity="0.2" fill="black"/>
      <path d="M24 11c3.3 0 6.2 1.2 8.4 3.2l6.4-6.4C34.6 4.1 29.6 2 24 2 15 2 7.2 7.9 4.2 17l6.8 4.3c1.7-5.3 6.8-9.3 13-9.3z" fill="#EA4335"/>
      <path d="M24 11c3.3 0 6.2 1.2 8.4 3.2l6.4-6.4C34.6 4.1 29.6 2 24 2 15 2 7.2 7.9 4.2 17l6.8 4.3c1.7-5.3 6.8-9.3 13-9.3z" fillOpacity="0.2" fill="black"/>
      <path d="M44.5 20H24v8.5h20.5c-.2-1.3-.5-2.7-.5-4 0-1.7.2-3.3.5-4.8z" fill="#4285F4"/>
    </svg>
  )
}
