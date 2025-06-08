
"use client";

import Link from 'next/link';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Separator } from '@/components/ui/separator';
import { Loader2 } from 'lucide-react';
import * as React from 'react';

const loginSchema = z.object({
  email: z.string().email({ message: "Dirección de correo electrónico inválida." }),
  password: z.string().min(6, { message: "La contraseña debe tener al menos 6 caracteres." }),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const { signInWithGoogle, loading: authLoading, user } = useAuth(); 
  
  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  // Redirigir si el usuario ya está autenticado y la autenticación no está en curso
  React.useEffect(() => {
    if (user && !authLoading) {
      router.push('/dashboard');
    }
  }, [user, authLoading, router]);

  // Si AuthContext está cargando (ej. verificando estado inicial, o procesando un inicio de sesión),
  // mostramos un cargador en lugar del formulario de login.
  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-16 w-16 animate-spin text-primary" />
      </div>
    );
  }

  // Si authLoading es false, y hay un usuario, el useEffect de arriba ya debería haber redirigido.
  // Si no hay usuario, mostramos el formulario.

  const onSubmit = (data: LoginFormValues) => {
    console.log("Login data:", data);
    alert("El inicio de sesión con correo y contraseña aún no está implementado.");
  };

  const handleGoogleSignIn = async () => {
    // No necesitamos comprobar authLoading aquí porque si authLoading es true,
    // el componente entero muestra un cargador (ver arriba).
    // Los botones se deshabilitarán por su propia lógica de 'disabled' si es necesario.
    await signInWithGoogle();
  };

  const isSubmittingOrAuthLoading = form.formState.isSubmitting || authLoading;

  return (
    <Card className="w-full max-w-md shadow-2xl">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="font-headline text-2xl">Inicio de Sesión Clínica</CardTitle>
        <CardDescription>Ingresa tus credenciales para acceder a tu panel de SORO™.</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Dirección de Correo Electrónico</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="tu@ejemplo.com" {...field} disabled={isSubmittingOrAuthLoading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contraseña</FormLabel>
                  <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} disabled={isSubmittingOrAuthLoading} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={isSubmittingOrAuthLoading}>
              {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Iniciar Sesión
            </Button>
            
            <div className="relative w-full my-2">
              <Separator />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs text-muted-foreground">
                O
              </span>
            </div>

            <Button variant="outline" className="w-full" onClick={handleGoogleSignIn} disabled={isSubmittingOrAuthLoading}>
              {authLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <GoogleIcon className="mr-2 h-5 w-5" />}
              Continuar con Google
            </Button>
            
            <p className="text-sm text-muted-foreground">
              ¿No tienes una cuenta?{' '}
              <Link href="/register" className="font-medium text-primary hover:underline">
                Regístrate aquí
              </Link>
            </p>
          </CardFooter>
        </form>
      </Form>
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
