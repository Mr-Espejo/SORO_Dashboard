
"use client";

import React from 'react';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { createAppointmentAction } from '@/app/actions/appointmentActions';
import { getPatientsAction } from '@/app/actions/patientActions';
import type { AppointmentCreateInput, PatientClient } from '@/types/firestore';
import { ArrowLeft, Loader2, Save, CalendarPlus, UserSearch } from 'lucide-react';

const AppointmentCreateInputSchemaClient = z.object({
  patientId: z.string().min(1, "Debe seleccionar un paciente."),
  patientName: z.string(), // Se poblará programáticamente
  service: z.string().min(1, "El tipo de servicio es requerido."),
  startDateTime: z.string()
    .min(1, "La fecha y hora de inicio es requerida.")
    .refine((val) => {
        const inputDate = new Date(val);
        const today = new Date();
        today.setHours(0, 0, 0, 0); // Start of today
        return inputDate >= today;
      },
      {
        message: "La fecha de la cita no puede ser en el pasado.",
      }
    ),
  endDateTime: z.string().min(1, "La fecha y hora de fin es requerida."),
  notes: z.string().max(500, "Las notas no pueden exceder los 500 caracteres.").optional(),
}).refine(data => {
  // This check should only run if both dates are valid strings
  if (data.startDateTime && data.endDateTime) {
      try {
        return new Date(data.endDateTime) > new Date(data.startDateTime);
      } catch (e) { return false; }
  }
  return true;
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
  const [patientsList, setPatientsList] = React.useState<PatientClient[]>([]);
  const [isLoadingPatients, setIsLoadingPatients] = React.useState(true);
  const [minDateTime, setMinDateTime] = React.useState('');

  React.useEffect(() => {
    // Set the minimum datetime for the input to today
    const today = new Date();
    const year = today.getFullYear();
    const month = (today.getMonth() + 1).toString().padStart(2, '0');
    const day = today.getDate().toString().padStart(2, '0');
    setMinDateTime(`${year}-${month}-${day}T00:00`);
  }, []);

  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(AppointmentCreateInputSchemaClient),
    defaultValues: {
      patientId: "",
      patientName: "", // Se llenará antes de enviar
      service: "",
      startDateTime: "",
      endDateTime: "",
      notes: "",
    },
  });

  React.useEffect(() => {
    if (user && user.uid) {
      setIsLoadingPatients(true);
      getPatientsAction(user.uid)
        .then(result => {
          if (result.success && result.patients) {
            setPatientsList(result.patients);
          } else {
            toast({
              title: "Error al Cargar Pacientes",
              description: result.error || "No se pudo cargar la lista de pacientes.",
              variant: "destructive",
            });
            setPatientsList([]);
          }
        })
        .catch(error => {
          console.error("Error fetching patients:", error);
          toast({
            title: "Error Inesperado",
            description: "Ocurrió un error al cargar la lista de pacientes.",
            variant: "destructive",
          });
          setPatientsList([]);
        })
        .finally(() => {
          setIsLoadingPatients(false);
        });
    }
  }, [user, toast]);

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

    const selectedPatient = patientsList.find(p => p.id === data.patientId);
    if (!selectedPatient) {
      toast({
        title: "Error de Paciente",
        description: "El paciente seleccionado no es válido.",
        variant: "destructive",
      });
      setIsSubmitting(false);
      return;
    }

    const submissionData: AppointmentCreateInput = {
      ...data,
      patientName: `${selectedPatient.firstName} ${selectedPatient.lastName}`,
    };

    try {
      const result = await createAppointmentAction(submissionData, user.uid);

      if (result.success) {
        toast({
          title: "Cita Creada",
          description: `La cita para ${submissionData.patientName} ha sido creada exitosamente.`,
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
              <FormField
                control={form.control}
                name="patientId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center">
                      <UserSearch className="mr-2 h-4 w-4 text-muted-foreground" />
                      Seleccionar Paciente
                    </FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      defaultValue={field.value}
                      disabled={isSubmitting || isLoadingPatients}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={isLoadingPatients ? "Cargando pacientes..." : (patientsList.length === 0 ? "No hay pacientes disponibles" : "Seleccione un paciente")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {isLoadingPatients ? (
                          <SelectItem value="loading" disabled>Cargando...</SelectItem>
                        ) : patientsList.length === 0 ? (
                          <SelectItem value="no-patients" disabled>No hay pacientes para seleccionar</SelectItem>
                        ) : (
                          patientsList.map(patient => (
                            <SelectItem key={patient.id} value={patient.id}>
                              {patient.firstName} {patient.lastName} (ID: ...{patient.id.slice(-4)})
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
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
                        <Input type="datetime-local" {...field} min={minDateTime} disabled={isSubmitting} />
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
                        <Input type="datetime-local" {...field} min={minDateTime} disabled={isSubmitting} />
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
              <Button type="submit" disabled={isSubmitting || isLoadingPatients || patientsList.length === 0}>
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
