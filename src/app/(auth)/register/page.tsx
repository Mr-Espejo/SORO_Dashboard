"use client";

import Link from 'next/link';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();

  return (
    <Card className="w-full max-w-md shadow-2xl text-center">
      <CardHeader className="space-y-1">
        <CardTitle className="font-headline text-2xl">Crea Tu Cuenta</CardTitle>
        <CardDescription>El registro en SORO™ es fácil y seguro a través de Google.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Para registrar tu clínica, simplemente inicia sesión con tu cuenta de Google. Tu perfil de clínica se creará automáticamente en tu primer acceso.
        </p>
        <Button className="w-full" asChild>
          <Link href="/login">
            Continuar con Google
          </Link>
        </Button>
      </CardContent>
      <CardFooter className="flex justify-center">
        <p className="text-sm text-muted-foreground">
          ¿Ya tienes una cuenta?{' '}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Inicia sesión aquí
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
