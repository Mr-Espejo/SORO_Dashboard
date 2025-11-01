
"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { createAppointmentAction, getAppointmentsByDayAction } from '@/app/actions/appointmentActions';
import { getPatientsAction } from '@/app/actions/patientActions';
import { getServicesAction } from '@/app/actions/serviceActions';
import { getDoctorsAction } from '@/app/actions/doctorActions';
import type { AppointmentCreateInput, PatientClient, ServiceClient, DoctorClient, AppointmentClient, DayHours, ClinicHours } from '@/types/firestore';
import { ArrowLeft, Loader2, Save, CalendarPlus, UserSearch, Stethoscope, Repeat, Clock, User, CalendarDays } from 'lucide-react';
import { format, addMinutes, setHours, setMinutes, startOfDay, parseISO, parse, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { Calendar } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";


const AppointmentCreateInputSchemaClient = z.object({
  patientId: z.string().min(1, "Debe seleccionar un paciente."),
  patientName: z.string(), // Se poblará programáticamente
  service: z.string().min(1, "Debe seleccionar un servicio."),
  staffId: z.string().min(1, "Debe seleccionar un doctor."),
  staffName: z.string().optional(),
  appointmentDate: z.date({
    required_error: "La fecha de la cita es requerida.",
  }),
  appointmentTime: z.string({
    required_error: "La hora de la cita es requerida.",
  }),
  duration: z.string({ required_error: "Debe seleccionar una duración." }),
  notes: z.string().max(500, "Las notas no pueden exceder los 500 caracteres.").optional(),
  repeatMonthly: z.boolean().optional(),
});


type AppointmentFormValues = z.infer<typeof AppointmentCreateInputSchemaClient>;

// --- Helper functions for date logic ---

/**
 * Calculates the week of the month for a given date.
 * Week 1 is the first week containing a Thursday. A common standard.
 * More simply, calculates how many 7-day chunks have passed.
 * Returns 5 for the last week if it falls into the 5th or 6th week chunk.
 */
function getWeekOfMonth(date: Date): number {
    const d = new Date(date);
    const day = d.getDate();
    const week = Math.ceil(day / 7);
    return week > 4 ? 5 : week;
}

/**
 * Checks if a given date falls within the recurrence rules of a doctor's schedule for that day.
 * @param date The date to check.
 * @param dayInfo The doctor's working hours and recurrence rules for that day of the week.
 * @returns {boolean} True if the date is valid according to the recurrence rules.
 */
function isDateInRecurrence(date: Date, dayInfo: DayHours | undefined): boolean {
    if (!dayInfo || !dayInfo.active) return false;

    const recurrence = dayInfo.recurrence;
    if (!recurrence || recurrence.type === 'weekly') {
        return true; // Weekly recurrence is always valid if the day is active.
    }

    if (recurrence.type === 'monthly' && recurrence.weeksOfMonth && recurrence.weeksOfMonth.length > 0) {
        const weekOfMonth = getWeekOfMonth(date);
        
        // Check for the "last week of the month" case, where weeksOfMonth includes -1
        if (recurrence.weeksOfMonth.includes(-1)) {
            const lastDayOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
            // If the date is in the last 7 days of the month, it's considered the last week.
            if (date.getDate() > lastDayOfMonth - 7) {
                return true;
            }
        }
        
        return recurrence.weeksOfMonth.includes(weekOfMonth);
    }

    return false; // Default to not valid if rules are incomplete
}


// Generate time slots based on clinic hours
const generateAvailableTimeSlots = (dayInfo: DayHours | undefined, interval: number): string[] => {
  if (!dayInfo || !dayInfo.active || !dayInfo.slots) {
    return [];
  }

  const allSlots: string[] = [];
  dayInfo.slots.forEach(slot => {
    const [startHour, startMinute] = slot.start.split(':').map(Number);
    const [endHour, endMinute] = slot.end.split(':').map(Number);
    
    let currentHour = startHour;
    let currentMinute = startMinute;

    while (currentHour < endHour || (currentHour === endHour && currentMinute < endMinute)) {
      allSlots.push(`${String(currentHour).padStart(2, '0')}:${String(currentMinute).padStart(2, '0')}`);
      
      currentMinute += interval;
      if (currentMinute >= 60) {
        currentHour++;
        currentMinute -= 60;
      }
    }
  });

  return allSlots;
};

const dayIndexToName: { [key: number]: keyof ClinicHours } = {
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'friday',
    6: 'saturday',
};

export default function NewAppointmentPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const patientIdFromQuery = searchParams.get('patientId');
  const { user } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [patientsList, setPatientsList] = React.useState<PatientClient[]>([]);
  const [servicesList, setServicesList] = React.useState<ServiceClient[]>([]);
  const [doctorsList, setDoctorsList] = React.useState<DoctorClient[]>([]);
  const [isLoadingData, setIsLoadingData] = React.useState(true);
  const [bookedAppointments, setBookedAppointments] = React.useState<AppointmentClient[]>([]);
  
  const form = useForm<AppointmentFormValues>({
    resolver: zodResolver(AppointmentCreateInputSchemaClient),
    defaultValues: {
      patientId: patientIdFromQuery || "",
      patientName: "",
      service: "",
      staffId: "",
      staffName: "",
      appointmentDate: new Date(),
      appointmentTime: "",
      duration: "30",
      notes: "",
      repeatMonthly: false,
    },
  });
  
  const selectedPatientId = form.watch("patientId");
  const selectedDoctorId = form.watch("staffId");
  const selectedDate = form.watch("appointmentDate");
  const selectedDuration = form.watch("duration");
  
  const selectedDoctor = React.useMemo(
    () => doctorsList.find(d => d.id === selectedDoctorId),
    [selectedDoctorId, doctorsList]
  );

  // Dynamic Time Slots based on full recurrence logic
  const timeSlots = useMemo(() => {
    if (!selectedDate || !selectedDoctor?.workingHours) {
        return [];
    }
    const dayOfWeek = getDay(selectedDate);
    const dayName = dayIndexToName[dayOfWeek];
    const dayInfo = selectedDoctor.workingHours[dayName];
    
    // First, check if the selected date is valid based on recurrence rules
    if (!isDateInRecurrence(selectedDate, dayInfo)) {
        return [];
    }

    // If the date is valid, generate the time slots
    return generateAvailableTimeSlots(dayInfo, 15);
  }, [selectedDate, selectedDoctor]);

  const selectedPatient = React.useMemo(
    () => patientsList.find(p => p.id === selectedPatientId),
    [selectedPatientId, patientsList]
  );
  const isTreatmentPatient = selectedPatient?.activeTreatment?.isActive === true;

  // Effect to auto-select doctor when a patient with active treatment is chosen
  useEffect(() => {
      if (isTreatmentPatient && selectedPatient?.activeTreatment?.attendingDoctorId) {
          form.setValue("staffId", selectedPatient.activeTreatment.attendingDoctorId);
      }
  }, [selectedPatient, isTreatmentPatient, form]);


  React.useEffect(() => {
    async function loadInitialData() {
      if (user && user.uid) {
        setIsLoadingData(true);
        try {
          const [patientsResult, servicesResult, doctorsResult] = await Promise.all([
            getPatientsAction(user.uid),
            getServicesAction(user.uid),
            getDoctorsAction(user.uid)
          ]);

          if (patientsResult.success && patientsResult.patients) {
            // Sort patients alphabetically by name
            const sortedPatients = patientsResult.patients.sort((a, b) => 
                a.firstName.localeCompare(b.firstName) || a.lastName.localeCompare(b.lastName)
            );
            setPatientsList(sortedPatients);
          }
          if (servicesResult.success && servicesResult.services) setServicesList(servicesResult.services);
          if (doctorsResult.success && doctorsResult.doctors) setDoctorsList(doctorsResult.doctors);

        } catch (error) {
          console.error("Error fetching initial data:", error);
          toast({
            title: "Error Inesperado",
            description: "Ocurrió un error al cargar los datos necesarios.",
            variant: "destructive",
          });
        } finally {
          setIsLoadingData(false);
        }
      }
    }
    loadInitialData();
  }, [user, toast]);

  React.useEffect(() => {
    async function fetchBookedSlots() {
        if (!selectedDate || !user?.uid) return;
        
        setBookedAppointments([]); // Clear previous
        const dateString = format(selectedDate, 'yyyy-MM-dd');
        // Pass the client's timezone to ensure the server searches the correct day
        const clientTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const result = await getAppointmentsByDayAction(dateString, clientTimeZone, user.uid);
        
        if (result.success && result.appointments) {
            setBookedAppointments(result.appointments);
        }
    }
    fetchBookedSlots();
  }, [selectedDate, user?.uid]);


  const isSlotBooked = (time: string): boolean => {
    if (!selectedDoctorId) return false;
  
    const [hours, minutes] = time.split(':').map(Number);
    const proposedStart = setMinutes(setHours(startOfDay(selectedDate), hours), minutes);
    const proposedEnd = addMinutes(proposedStart, parseInt(selectedDuration, 10));

    // Consider only active appointments for blocking slots
    const activeDoctorAppointments = bookedAppointments.filter(apt => 
        apt.staffId === selectedDoctorId && 
        (apt.status === 'scheduled' || apt.status === 'confirmed')
    );
    
    for (const booking of activeDoctorAppointments) {
      const bookingStart = parseISO(booking.startDateTime);
      const bookingEnd = parseISO(booking.endDateTime);
      
      // Correct overlap check: (StartA < EndB) and (EndA > StartB)
      if (proposedStart < bookingEnd && proposedEnd > bookingStart) {
        return true;
      }
    }
    return false;
  };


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

    const patientForName = patientsList.find(p => p.id === data.patientId);
    if (!patientForName) {
      toast({
        title: "Error de Paciente",
        description: "El paciente seleccionado no es válido.",
        variant: "destructive",
      });
      setIsSubmitting(false);
      return;
    }
    
    const selectedDoctor = doctorsList.find(d => d.id === data.staffId);
    
    const [hours, minutes] = data.appointmentTime.split(':').map(Number);
    let startDate = setMinutes(setHours(startOfDay(data.appointmentDate), hours), minutes);

    if (isNaN(startDate.getTime())) {
        toast({
          title: "Error en la Fecha",
          description: "La fecha o la hora de la cita son inválidas.",
          variant: "destructive",
        });
        setIsSubmitting(false);
        return;
    }

    const endDate = addMinutes(startDate, parseInt(data.duration, 10));

    const submissionData: AppointmentCreateInput & { repeatMonthly?: boolean } = {
      patientId: data.patientId,
      patientName: `${patientForName.firstName} ${patientForName.lastName}`,
      service: data.service,
      staffId: data.staffId,
      staffName: selectedDoctor?.name || '',
      startDateTime: startDate.toISOString(),
      endDateTime: endDate.toISOString(),
      notes: data.notes,
      repeatMonthly: isTreatmentPatient ? data.repeatMonthly : false,
    };

    try {
      const result = await createAppointmentAction(submissionData, user.uid);

      if (result.success) {
        toast({
          title: "Cita Creada",
          description: result.message || "La cita ha sido creada exitosamente.",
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
                      <FormLabel className="flex items-center">
                        <UserSearch className="mr-2 h-4 w-4 text-muted-foreground" />
                        Seleccionar Paciente
                      </FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        disabled={isSubmitting || isLoadingData}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder={isLoadingData ? "Cargando..." : (patientsList.length === 0 ? "No hay pacientes" : "Seleccione un paciente")} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {isLoadingData ? (
                            <SelectItem value="loading" disabled>Cargando...</SelectItem>
                          ) : (
                            patientsList.map(patient => (
                              <SelectItem key={patient.id} value={patient.id}>
                                {patient.firstName} {patient.lastName} {patient.activeTreatment?.isActive ? `(${patient.activeTreatment.serviceName})` : ""}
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
                    name="staffId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center">
                          <User className="mr-2 h-4 w-4 text-muted-foreground" />
                           Doctor Asignado
                        </FormLabel>
                         <Select
                          onValueChange={field.onChange}
                          value={field.value}
                          disabled={isSubmitting || isLoadingData}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={isLoadingData ? "Cargando..." : (doctorsList.length === 0 ? "No hay doctores" : "Seleccione un doctor")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {isLoadingData ? (
                               <SelectItem value="loading" disabled>Cargando...</SelectItem>
                            ) : (
                              doctorsList.map(doctor => (
                                <SelectItem key={doctor.id} value={doctor.id}>
                                  {doctor.name}
                                </SelectItem>
                              ))
                            )}
                          </SelectContent>
                        </Select>
                        {isTreatmentPatient && (
                            <p className="text-xs text-muted-foreground pt-1">
                                Doctor recomendado por tratamiento: <strong>{selectedPatient?.activeTreatment?.attendingDoctorName || 'No asignado'}</strong>
                            </p>
                        )}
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
                        <FormLabel className="flex items-center">
                          <Stethoscope className="mr-2 h-4 w-4 text-muted-foreground" />
                           Servicio/Motivo de la Cita
                        </FormLabel>
                         <Select
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          disabled={isSubmitting || isLoadingData}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder={isLoadingData ? "Cargando..." : (servicesList.length === 0 ? "No hay servicios" : "Seleccione un servicio")} />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {isLoadingData ? (
                               <SelectItem value="loading" disabled>Cargando...</SelectItem>
                            ) : (
                              servicesList.map(service => (
                                <SelectItem key={service.id} value={service.name}>
                                  {service.name}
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
                  name="duration"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <FormLabel className="flex items-center"><Clock className="mr-2 h-4 w-4 text-muted-foreground" />Duración de la Cita</FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          defaultValue={field.value}
                          className="flex flex-wrap gap-4 pt-2"
                          disabled={isSubmitting}
                        >
                          {[15, 30, 45, 60].map(minutes => (
                             <FormItem key={minutes} className="flex items-center space-x-2 space-y-0">
                              <FormControl>
                                <RadioGroupItem value={String(minutes)} id={`duration-${minutes}`} />
                              </FormControl>
                              <FormLabel htmlFor={`duration-${minutes}`} className="font-normal cursor-pointer">
                                {minutes} min
                              </FormLabel>
                            </FormItem>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

               <div className="grid md:grid-cols-2 gap-6 items-start">
                  <FormField
                    control={form.control}
                    name="appointmentDate"
                    render={({ field }) => (
                      <FormItem className="flex flex-col">
                        <FormLabel className="flex items-center"><CalendarDays className="mr-2 h-4 w-4 text-muted-foreground" />Fecha de la Cita</FormLabel>
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          disabled={(date) => date < startOfDay(new Date())}
                          initialFocus
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="appointmentTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="flex items-center"><Clock className="mr-2 h-4 w-4 text-muted-foreground" />Hora de la Cita</FormLabel>
                        {selectedDoctorId && timeSlots.length > 0 ? (
                            <div className="grid grid-cols-4 gap-2">
                            {timeSlots.map(time => {
                                const isBooked = isSlotBooked(time);
                                return (
                                <Button
                                    key={time}
                                    type="button"
                                    variant={field.value === time ? "default" : "outline"}
                                    onClick={() => !isBooked && form.setValue("appointmentTime", time)}
                                    disabled={isBooked}
                                    className={cn("w-full", field.value === time && "ring-2 ring-primary", isBooked && "bg-destructive/20 text-muted-foreground line-through")}
                                >
                                    {time}
                                </Button>
                                );
                            })}
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground pt-2">
                              {!selectedDoctorId ? "Seleccione un doctor para ver la disponibilidad." : "No hay horarios disponibles para este día. Por favor, seleccione otro día."}
                            </p>
                        )}
                         <FormMessage />
                      </FormItem>
                    )}
                  />
               </div>
              
              {isTreatmentPatient && (
                <FormField
                  control={form.control}
                  name="repeatMonthly"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center space-x-3 space-y-0 rounded-md border p-4 bg-muted/50">
                       <Repeat className="h-5 w-5 text-primary" />
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          disabled={!selectedDoctorId}
                        />
                      </FormControl>
                      <div className="space-y-1 leading-none">
                        <FormLabel>
                          Repetir cita mensualmente durante 12 meses
                        </FormLabel>
                         <FormMessage />
                      </div>
                    </FormItem>
                  )}
                />
              )}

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
              <Button type="submit" disabled={isSubmitting || isLoadingData}>
                {isSubmitting || isLoadingData ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Guardar Cita
              </Button>
            </CardFooter>
          </Card>
        </form>
      </Form>
    </div>
  );
}
