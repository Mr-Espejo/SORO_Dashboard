
"use client";

import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { UserCircle, Bell, CreditCard, ShieldCheck, Users, Stethoscope, Clock, Save, Loader2 } from "lucide-react";
import Link from "next/link";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { updateClinicProfileInfoAction } from '@/app/actions/userActions';

const ClinicProfileSchema = z.object({
  name: z.string().min(3, "El nombre de la clínica es requerido."),
  email: z.string().email("El correo electrónico no es válido."),
  address: z.string().optional(),
});

type ClinicProfileFormValues = z.infer<typeof ClinicProfileSchema>;

export default function SettingsPage() {
  const { userProfile, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const form = useForm<ClinicProfileFormValues>({
    resolver: zodResolver(ClinicProfileSchema),
    defaultValues: {
      name: '',
      email: '',
      address: '',
    }
  });
  
  const { reset, formState: { isSubmitting, isDirty } } = form;

  useEffect(() => {
    if (userProfile?.clinicProfile) {
      reset(userProfile.clinicProfile);
    }
  }, [userProfile, reset]);

  const onSubmit = async (data: ClinicProfileFormValues) => {
    if (!userProfile?.id) {
        toast({ title: "Error", description: "No se encontró el usuario.", variant: "destructive" });
        return;
    }
    const result = await updateClinicProfileInfoAction(data, userProfile.id);
    if(result.success) {
        toast({ title: "Éxito", description: "Perfil de la clínica actualizado." });
        reset(data); // Restablece el formulario para marcarlo como "no sucio"
    } else {
        toast({ title: "Error", description: result.error || "No se pudo actualizar el perfil.", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold font-headline">Configuración de la Clínica</h2>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle className="flex items-center"><UserCircle className="mr-2 h-6 w-6 text-primary" /> Perfil e Información de la Clínica</CardTitle>
              <CardDescription>Gestiona los detalles de tu clínica y la información de contacto principal.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre de la Clínica</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Nombre de tu clínica" disabled={isSubmitting || authLoading} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Correo de Contacto</FormLabel>
                      <FormControl>
                        <Input {...field} type="email" placeholder="contacto@tuclinica.com" disabled={isSubmitting || authLoading} />
                      </FormControl>
                       <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Dirección</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Calle, número, ciudad" disabled={isSubmitting || authLoading} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter>
                 <Button type="submit" disabled={isSubmitting || !isDirty || authLoading}>
                    {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                    Guardar Cambios
                </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
      
       <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Clock className="mr-2 h-6 w-6 text-primary" /> Horarios de Operación</CardTitle>
          <CardDescription>Define los días y horas en que tu clínica está abierta para la programación de citas.</CardDescription>
        </CardHeader>
        <CardContent>
            <Button variant="outline" asChild>
                <Link href="/dashboard/settings/hours">
                    Gestionar Horarios de la Clínica
                </Link>
            </Button>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><ShieldCheck className="mr-2 h-6 w-6 text-primary" /> Gestión y Acceso</CardTitle>
          <CardDescription>Gestiona personal, doctores y los servicios ofrecidos por la clínica.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/staff">
                        <Users className="mr-2 h-4 w-4" /> Gestionar Personal del Panel
                    </Link>
                </Button>
                 <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/doctors">
                        <Users className="mr-2 h-4 w-4" /> Gestionar Doctores del Bot
                    </Link>
                </Button>
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/services">
                        <Stethoscope className="mr-2 h-4 w-4" /> Gestionar Servicios
                    </Link>
                </Button>
            </div>
            <div className="flex items-center justify-between pt-4 border-t">
                <Label htmlFor="twoFactorAuth">Autenticación de Dos Factores (2FA)</Label>
                <Switch id="twoFactorAuth" disabled />
            </div>
            <p className="text-xs text-muted-foreground">La gestión de contraseñas se realiza a través de tu proveedor de Google.</p>
        </CardContent>
      </Card>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 h-6 w-6 text-primary" /> Configuración de Notificaciones</CardTitle>
          <CardDescription>Esta funcionalidad estará disponible próximamente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="emailNotifications">Notificaciones por Correo para Nuevas Citas</Label>
            <Switch id="emailNotifications" disabled />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="smsNotifications">Recordatorios por SMS para el Personal</Label>
            <Switch id="smsNotifications" disabled />
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><CreditCard className="mr-2 h-6 w-6 text-primary" /> Facturación y Suscripción</CardTitle>
          <CardDescription>Esta funcionalidad estará disponible próximamente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <p className="text-muted-foreground">Plan Actual: <span className="font-semibold text-foreground">Clínica Pro</span></p>
            <p className="text-muted-foreground">Próxima Fecha de Facturación: 1 de Agosto, 2024</p>
            <div className="flex space-x-2">
                <Button variant="outline" disabled>Cambiar Plan</Button>
                <Button variant="outline" disabled>Actualizar Método de Pago</Button>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
