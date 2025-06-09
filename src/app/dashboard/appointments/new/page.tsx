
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
import { createAppointmentAction } from '@/app/actions/appointmentActions';
import type { AppointmentCreateInput } from '@/types/firestore';
import { ArrowLeft, Loader2, Save, CalendarPlus } from 'lucide-react';

const AppointmentCreateInputSchemaClient = z.object({
  patientId: z.string().min(1, "El ID del paciente es requerido."), // Podría ser un selector en el futuro
  patientName: z.string().min(1, "El nombre del paciente es requerido."),
  service: z.string().min(1, "El tipo de servicio es requerido."),
  startDateTime: z.string().refine(val => !isNaN(Date.parse(val)), "Fecha y hora de inicio inválida."),
  endDateTime: z.string().refine(val => !isNaN(Date.parse(val)), "Fecha y hora de fin inválida."),
  notes: z.string().max(500, "Las notas no pueden exceder los 500 caracteres.").optional(),
}).refine(data => {
  try {
    return new Date(data.endDateTime) > new Date(data.startDateTime);
  } catch (e) { return false; }
}, {
  message: "La fecha/hora de fin debe ser posterior a la fecha/hora de inicio.",
  path: ["endDateTime"],
});

type AppointmentFormValues = z.infer<typeof AppointmentCreateInputSchemaClient>;

export default function NewAppointmentPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(AppointmentCreateInputSchemaClient),
    defaultValues: {
      patientId: "",
      patientName: "",
      service: "",
      startDateTime: "",
      endDateTime: "",
      notes: "",
    },
  });

  const onSubmit = async (data: AppointmentFormValues) => {
    if (!user || !user.uid) {
      toast({
        title: "Error de autenticación",
        description: "Debes iniciar sesión para crear una cita.",
        variant: "destructive",
      });
      return;
    }
    setIsSubmitting(true);
    try {
      // Los datos del formulario ya coinciden con AppointmentCreateInput
      const result = await createAppointmentAction(data, user.uid);

      if (result.success) {
        toast({
          title: "Cita Creada",
          description: `La cita para ${data.patientName} ha sido creada exitosamente.`,
        });
        router.push('/dashboard/appointments');
      } else {
        toast({
          title: "Error al Crear Cita",
          description: result.error || result.errorDetails?.map(e => e.message).join(', ') || "No se pudo crear la cita.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error creating appointment:", error);
      toast({
        title: "Error Inesperado",
        description: "Ocurrió un error inesperado al crear la cita.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <CalendarPlus className="mr-3 h-7 w-7 text-primary" /> Agendar Nueva Cita
        </h2>
        <Button variant="outline" asChild>
          <Link href="/dashboard/appointments">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Citas
          </Link>
        </Button>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Detalles de la Cita</CardTitle>
              <CardDescription>Completa la información para la nueva cita.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="patientId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ID del Paciente</FormLabel>
                      <FormControl>
                        <Input placeholder="ID único del paciente" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="patientName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Nombre del Paciente</FormLabel>
                      <FormControl>
                        <Input placeholder="Nombre completo del paciente" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="service"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Servicio/Motivo de la Cita</FormLabel>
                    <FormControl>
                      <Input placeholder="Ej: Revisión General, Limpieza, Consulta" {...field} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid md:grid-cols-2 gap-6">
                <FormField
                  control={form.control}
                  name="startDateTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fecha y Hora de Inicio</FormLabel>
                      <FormControl>
                        <Input type="datetime-local" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="endDateTime"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fecha y Hora de Fin</FormLabel>
                      <FormControl>
                        <Input type="datetime-local" {...field} disabled={isSubmitting} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notas Adicionales (Opcional)</FormLabel>
                    <FormControl>
                      <Textarea placeholder="Cualquier nota relevante para esta cita..." {...field} rows={3} disabled={isSubmitting} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter className="flex justify-end">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Guardar Cita
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}
