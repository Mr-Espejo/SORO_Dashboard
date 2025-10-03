
"use client";

import * as React from 'react';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { createPatientAction } from '@/app/actions/patientActions';
import type { PatientCreateInput } from '@/types/firestore';
import { ArrowLeft, Loader2, Save } from 'lucide-react';

const PatientCreateInputSchemaClient = z.object({
  firstName: z.string().min(1, "El nombre es requerido."),
  lastName: z.string().min(1, "El apellido es requerido."),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha de nacimiento debe estar en formato YYYY-MM-DD."),
  contact: z.object({
    email: z.string().email("Correo electrónico inválido.").optional().or(z.literal('')),
    phone: z.string().optional(),
  }).optional(),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    zipCode: z.string().optional(),
  }).optional(),
  medicalHistorySummary: z.string().max(1000, "El resumen no puede exceder 1000 caracteres.").optional(),
});

type PatientFormValues = z.infer<typeof PatientCreateInputSchemaClient>;

export default function NewPatientPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const form = useForm<PatientFormValues>({
    resolver: zodResolver(PatientCreateInputSchemaClient),
    defaultValues: {
      firstName: "",
      lastName: "",
      dateOfBirth: "",
      contact: { email: "", phone: "" },
      address: { street: "", city: "", state: "", zipCode: "" },
      medicalHistorySummary: "",
    },
  });

  const onSubmit = async (data: PatientFormValues) => {
    if (!user || !user.uid) {
      toast({
        title: "Error de autenticación",
        description: "Debes iniciar sesión para crear un paciente.",
        variant: "destructive",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      const patientInput: PatientCreateInput = {
        ...data,
        // contact y address ya están en el formato correcto o son opcionales
      };
      const result = await createPatientAction(patientInput, user.uid);

      if (result.success) {
        toast({
          title: "Paciente Creado",
          description: `El paciente ${data.firstName} ${data.lastName} ha sido creado exitosamente.`,
        });
        router.push('/dashboard/patients');
      } else {
        toast({
          title: "Error al Crear Paciente",
          description: result.error || "No se pudo crear el paciente. Revisa los campos o inténtalo de nuevo.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error creating patient:", error);
      toast({
        title: "Error Inesperado",
        description: "Ocurrió un error inesperado al crear el paciente.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
       <div className="flex items-center justify-between">
         <h2 className="text-2xl font-semibold font-headline">Añadir Nuevo Paciente</h2>
         <Button variant="outline" asChild>
            <Link href="/dashboard/patients">
              <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Pacientes
            </Link>
          </Button>
       </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Información del Paciente</CardTitle>
              <CardDescription>Completa los detalles del nuevo paciente.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre(s)</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Juan" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Apellido(s)</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Pérez" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="dateOfBirth"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Fecha de Nacimiento</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                    <p className="text-xs text-muted-foreground">Formato: YYYY-MM-DD</p>
                  </FormItem>
                )}
              />
              <CardTitle className="text-xl pt-4 border-t">Información de Contacto (Opcional)</CardTitle>
              <div className="grid md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="contact.email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Correo Electrónico</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="ejemplo@correo.com" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contact.phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Teléfono</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: 555-123-4567" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <CardTitle className="text-xl pt-4 border-t">Dirección (Opcional)</CardTitle>
               <FormField
                  control={form.control}
                  name="address.street"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Calle y Número</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Av. Siempre Viva 742" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              <div className="grid md:grid-cols-3 gap-6">
                 <FormField
                  control={form.control}
                  name="address.city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ciudad</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: Springfield" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address.state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estado/Provincia</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: IL" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address.zipCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Código Postal</FormLabel>
                      <FormControl>
                        <Input placeholder="Ej: 62704" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <CardTitle className="text-xl pt-4 border-t">Resumen de Historial Médico (Opcional)</CardTitle>
              <FormField
                control={form.control}
                name="medicalHistorySummary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas Relevantes</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Alergias, condiciones preexistentes, medicamentos actuales..." {...field} rows={4} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Guardar Paciente
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}

    
