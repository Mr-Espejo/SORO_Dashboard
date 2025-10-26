

"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, CalendarClock, Stethoscope, Pencil, User, Loader2, AlertCircle, Save, ArrowLeft, Trash2, Clock, CheckCircle, XCircle, Ban, HeartPulse, MessageSquare, CalendarPlus, PauseCircle } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getPatientAction, updatePatientAction } from '@/app/actions/patientActions';
import { getDoctorsAction } from '@/app/actions/doctorActions';
import { getServicesAction } from '@/app/actions/serviceActions';
import { getAppointmentsByPatientAction, deleteAppointmentAction, updateAppointmentStatusAction } from '@/app/actions/appointmentActions';
import { getConversationHistoryAction } from '@/app/actions/conversationActions';
import type { PatientClient, DoctorClient, ServiceClient, PatientUpdateInput, AppointmentClient, AppointmentStatus, ActiveTreatment, ReminderStatus, BotConversationClient } from '@/types/firestore';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { format, isBefore, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";


const statusConfig: Record<AppointmentStatus, { label: string; icon: React.ReactNode; color: string; }> = {
    scheduled: { label: 'Programada', icon: <Clock className="h-3 w-3" />, color: 'bg-blue-100 text-blue-700' },
    confirmed: { label: 'Confirmada', icon: <CheckCircle className="h-3 w-3" />, color: 'bg-green-100 text-green-700' },
    completed: { label: 'Completada', icon: <CheckCircle className="h-3 w-3" />, color: 'bg-gray-100 text-gray-700' },
    cancelled_patient: { label: 'Cancelada (Pac.)', icon: <XCircle className="h-3 w-3" />, color: 'bg-red-100 text-red-700' },
    cancelled_clinic: { label: 'Cancelada (Clí.)', icon: <XCircle className="h-3 w-3" />, color: 'bg-red-100 text-red-700' },
    no_show: { label: 'No se presentó', icon: <Ban className="h-3 w-3" />, color: 'bg-yellow-100 text-yellow-700' },
};

const statusOptions: AppointmentStatus[] = ['scheduled', 'confirmed', 'completed', 'cancelled_patient', 'cancelled_clinic', 'no_show'];

const reminderStatusConfig: Record<Exclude<ReminderStatus, 'none'>, { label: string; icon: React.ReactNode; color: string; }> = {
    sent: { label: 'Recordatorio enviado', icon: <CheckCircle className="h-4 w-4" />, color: 'text-green-500' },
    pending: { label: 'Recordatorio pendiente', icon: <Clock className="h-4 w-4" />, color: 'text-yellow-500' },
    failed: { label: 'Error al enviar recordatorio', icon: <AlertCircle className="h-4 w-4" />, color: 'text-red-500' },
};

const ReminderStatusIndicator = ({ appointment }: { appointment: AppointmentClient }) => {
    const appointmentDate = new Date(appointment.startDateTime);
    
    if (isBefore(appointmentDate, new Date()) || !appointment.reminderStatus || appointment.reminderStatus === 'none') {
        return null;
    }

    const config = reminderStatusConfig[appointment.reminderStatus];
    if (!config) return null;

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger asChild>
                    <span className={cn(config.color, "ml-2 cursor-pointer")}>{config.icon}</span>
                </TooltipTrigger>
                <TooltipContent>
                    <p>{config.label}</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
};


function PatientAppointments({ patientId, onAppointmentChange, appointments, isLoading, error }: { patientId: string, onAppointmentChange: () => void, appointments: AppointmentClient[], isLoading: boolean, error: string | null }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null);

  const handleDelete = async (appointmentId: string, patientName: string) => {
    if (!user?.uid) return;
    setIsDeleting(appointmentId);
    try {
        const result = await deleteAppointmentAction(appointmentId, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Cita eliminada correctamente." });
            onAppointmentChange();
        } else {
            toast({ title: "Error", description: result.error || "No se pudo eliminar la cita.", variant: "destructive" });
        }
    } catch(e) {
        toast({ title: "Error inesperado", description: "No se pudo completar la eliminación.", variant: "destructive" });
    } finally {
        setIsDeleting(null);
    }
  };
  
  const handleStatusChange = async (appointmentId: string, newStatus: AppointmentStatus) => {
    if (!user?.uid) return;
    setIsUpdatingStatus(appointmentId);
    try {
        const result = await updateAppointmentStatusAction(appointmentId, newStatus, user.uid);
        if (result.success) {
            toast({ title: "Estado Actualizado", description: result.message });
            onAppointmentChange();
        } else {
            toast({ title: "Error al Actualizar", description: result.error, variant: "destructive" });
        }
    } catch (e) {
        toast({ title: "Error Inesperado", description: "No se pudo actualizar el estado.", variant: "destructive" });
    } finally {
        setIsUpdatingStatus(null);
    }
  };


  return (
    <div className="space-y-4">
        <div className="flex justify-end">
            <Button asChild size="sm">
                <Link href={`/dashboard/appointments/new?patientId=${patientId}`}>
                    <CalendarPlus className="mr-2 h-4 w-4" />
                    Agendar Nueva Cita
                </Link>
            </Button>
        </div>

        {isLoading ? (
            <div className="flex items-center justify-center p-4">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <p className="ml-2">Cargando citas...</p>
            </div>
        ) : error ? (
            <p className="text-destructive p-4 text-center">{error}</p>
        ) : appointments.length === 0 ? (
            <p className="text-muted-foreground p-4 text-center">No hay citas registradas para este paciente.</p>
        ) : (
            <ul className="space-y-3 max-h-96 overflow-y-auto p-1">
                {appointments.map(apt => (
                    <li key={apt.id} className="p-3 border rounded-md hover:bg-muted/50">
                        <div className="flex justify-between items-start">
                            <div>
                                <p className="font-semibold text-primary flex items-center">{apt.service} <ReminderStatusIndicator appointment={apt} /></p>
                                <p className="text-sm">{format(new Date(apt.startDateTime), "PPP 'a las' p", { locale: es })}</p>
                                <p className="text-xs text-muted-foreground">Doctor: {apt.staffName || 'No asignado'}</p>
                            </div>
                            <div className="text-right flex items-center gap-2">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="sm" className={cn("flex items-center gap-1 text-xs px-2 py-0.5 rounded-full h-auto", statusConfig[apt.status].color)} disabled={isUpdatingStatus === apt.id}>
                                            {isUpdatingStatus === apt.id ? <Loader2 className="h-3 w-3 animate-spin"/> : statusConfig[apt.status].icon}
                                            {statusConfig[apt.status].label}
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        {statusOptions.map(statusOpt => (
                                            <DropdownMenuItem key={statusOpt} onSelect={() => handleStatusChange(apt.id, statusOpt)} disabled={apt.status === statusOpt}>
                                                {statusConfig[statusOpt].icon}
                                                <span className="ml-2">{statusConfig[statusOpt].label}</span>
                                            </DropdownMenuItem>
                                        ))}
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={isDeleting === apt.id}>
                                            {isDeleting === apt.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4 text-destructive" />}
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                            <AlertDialogTitle>¿Estás seguro de eliminar esta cita?</AlertDialogTitle>
                                            <AlertDialogDescription>
                                                Esta acción no se puede deshacer. Se eliminará la cita para <strong>{apt.service}</strong> el día <strong>{format(new Date(apt.startDateTime), "PPP", { locale: es })}</strong>.
                                            </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                            <AlertDialogAction onClick={() => handleDelete(apt.id, apt.patientName)} className="bg-destructive hover:bg-destructive/90">
                                                Sí, eliminar cita
                                            </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
        )}
    </div>
);
}

function ConversationHistory({ patientId, userId }: { patientId: string, userId: string }) {
    const [history, setHistory] = useState<BotConversationClient['history'] | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function fetchHistory() {
            if (!userId) return;
            setIsLoading(true);
            setError(null);
            const result = await getConversationHistoryAction(patientId, userId);
            if (result.success && result.history) {
                setHistory(result.history);
            } else {
                setError(result.error || "No se pudo cargar el historial.");
            }
            setIsLoading(false);
        }
        fetchHistory();
    }, [patientId, userId]);
    
    if (isLoading) {
        return (
          <div className="flex items-center justify-center p-4">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="ml-2">Cargando historial...</p>
          </div>
        );
    }
  
    if (error) {
       return <p className="text-destructive p-4 text-center">{error}</p>;
    }

    if (!history || history.length === 0) {
      return <p className="text-muted-foreground p-4 text-center">No hay historial de conversación disponible para este paciente.</p>;
    }

    return (
        <div className="space-y-4 max-h-96 overflow-y-auto p-1">
            {history.map((item, index) => (
                <div key={index} className={cn("flex flex-col", item.sender === 'user' ? 'items-end' : 'items-start')}>
                    <div className={cn("rounded-lg px-3 py-2 max-w-sm", 
                        item.sender === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                    )}>
                        <p className="text-sm whitespace-pre-wrap">{item.message}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(item.timestamp), { locale: es, addSuffix: true })}
                    </p>
                </div>
            ))}
        </div>
    );
}


export default function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const { user } = useAuth();
  const { toast } = useToast();
  const [patient, setPatient] = useState<PatientClient | null>(null);
  const [appointments, setAppointments] = useState<AppointmentClient[]>([]);
  const [doctors, setDoctors] = useState<DoctorClient[]>([]);
  const [services, setServices] = useState<ServiceClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAppointmentsLoading, setIsAppointmentsLoading] = useState(true);
  const [appointmentsError, setAppointmentsError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // State for treatment form
  const [activeTreatment, setActiveTreatment] = useState<ActiveTreatment>({
    isActive: false,
    serviceId: null,
    serviceName: null,
    attendingDoctorId: null,
    attendingDoctorName: null,
  });

  const fetchAppointments = React.useCallback(async () => {
    if (!user?.uid) return;
      setIsAppointmentsLoading(true);
      setAppointmentsError(null);
      const result = await getAppointmentsByPatientAction(id, user.uid);
      if (result.success && result.appointments) {
        setAppointments(result.appointments);
      } else {
        setAppointmentsError(result.error || "Error al cargar las citas.");
      }
      setIsAppointmentsLoading(false);
  }, [id, user?.uid]);


  useEffect(() => {
    async function fetchData() {
      if (!user?.uid) {
        setIsLoading(false);
        setError("Usuario no autenticado.");
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const [patientResult, doctorsResult, servicesResult] = await Promise.all([
          getPatientAction(id, user.uid),
          getDoctorsAction(user.uid),
          getServicesAction(user.uid),
        ]);

        if (patientResult.success && patientResult.patient) {
          setPatient(patientResult.patient);
          if (patientResult.patient.activeTreatment) {
            setActiveTreatment(patientResult.patient.activeTreatment);
          }
        } else {
          setError(patientResult.error || "Paciente no encontrado.");
        }

        if (doctorsResult.success && doctorsResult.doctors) {
          setDoctors(doctorsResult.doctors);
        } else {
          toast({ title: "Error", description: doctorsResult.error || "No se pudo cargar la lista de doctores.", variant: "destructive" });
        }

        if (servicesResult.success && servicesResult.services) {
            setServices(servicesResult.services);
        } else {
          toast({ title: "Error", description: servicesResult.error || "No se pudo cargar la lista de servicios.", variant: "destructive" });
        }
      } catch (e) {
        setError("Ocurrió un error inesperado al cargar los datos.");
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
    fetchAppointments();
  }, [id, user, toast, fetchAppointments]);

  const handleSaveChanges = async () => {
    if (!user?.uid || !patient) return;

    if (activeTreatment.isActive && (!activeTreatment.serviceId || !activeTreatment.attendingDoctorId)) {
        toast({ title: "Error de validación", description: "Si el tratamiento está activo, debe seleccionar un servicio y un doctor.", variant: "destructive" });
        return;
    }

    const selectedDoctor = doctors.find(d => d.id === activeTreatment.attendingDoctorId);
    const selectedService = services.find(s => s.id === activeTreatment.serviceId);

    const updateData: PatientUpdateInput = {
      activeTreatment: {
        isActive: activeTreatment.isActive,
        serviceId: activeTreatment.isActive ? activeTreatment.serviceId : null,
        serviceName: activeTreatment.isActive ? selectedService?.name || null : null,
        attendingDoctorId: activeTreatment.isActive ? activeTreatment.attendingDoctorId : null,
        attendingDoctorName: activeTreatment.isActive ? selectedDoctor?.name || null : null,
      }
    };
    
    setIsSaving(true);
    try {
      const result = await updatePatientAction(patient.id, updateData, user.uid);
      if (result.success) {
        toast({ title: "Éxito", description: "El tratamiento activo ha sido actualizado." });
        setPatient(prev => prev ? { ...prev, activeTreatment: updateData.activeTreatment } : null);
      } else {
        toast({ title: "Error", description: result.error || "No se pudieron guardar los cambios.", variant: "destructive" });
      }
    } catch(e) {
      toast({ title: "Error Inesperado", description: "Ocurrió un error al guardar los cambios.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };


  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2">Cargando datos del paciente...</p>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Error al Cargar Paciente</AlertTitle>
        <AlertDescription>
          {error}
          <div className="mt-4">
            <Button variant="outline" asChild>
              <Link href="/dashboard/patients"><ArrowLeft className="mr-2 h-4 w-4" /> Volver a Pacientes</Link>
            </Button>
          </div>
        </AlertDescription>
      </Alert>
    );
  }

  if (!patient) {
    return <div>Paciente no encontrado.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
        <div className="flex items-center space-x-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={`https://placehold.co/100x100.png?text=${patient.firstName.substring(0,1)}`} alt={patient.firstName} data-ai-hint="avatar perfil" />
            <AvatarFallback>{patient.firstName.substring(0,2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-2xl font-semibold font-headline">{patient.firstName} {patient.lastName}</h2>
            <p className="text-muted-foreground break-all">{patient.contact?.email} &bull; {patient.contact?.phone}</p>
          </div>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href={`/dashboard/patients/${patient.id}/edit`}>
                <Pencil className="mr-2 h-4 w-4" /> Editar Paciente
              </Link>
            </Button>
            <Button variant="outline" asChild>
                <Link href="/dashboard/patients">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Volver
                </Link>
            </Button>
        </div>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Resumen del Paciente</CardTitle>
          <CardDescription>Fecha de Nacimiento: {patient.dateOfBirth}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="appointments">
            <TabsList className="grid w-full grid-cols-1 md:grid-cols-4 mb-4 gap-1 h-auto">
              <TabsTrigger value="appointments"><CalendarClock className="mr-2 h-4 w-4 inline-block" />Citas</TabsTrigger>
              <TabsTrigger value="active-treatment"><HeartPulse className="mr-2 h-4 w-4 inline-block" />Tratamiento Activo</TabsTrigger>
              <TabsTrigger value="conversation-history"><MessageSquare className="mr-2 h-4 w-4 inline-block" />Conversaciones</TabsTrigger>
              <TabsTrigger value="notes"><FileText className="mr-2 h-4 w-4 inline-block" />Notas</TabsTrigger>
            </TabsList>
            
            <TabsContent value="appointments">
                 <PatientAppointments 
                   patientId={patient.id} 
                   onAppointmentChange={fetchAppointments} 
                   appointments={appointments}
                   isLoading={isAppointmentsLoading}
                   error={appointmentsError}
                 />
            </TabsContent>
            
            <TabsContent value="active-treatment">
                <Card>
                    <CardHeader>
                        <CardTitle>Gestión de Tratamiento Activo</CardTitle>
                        <CardDescription>Activa un tratamiento a largo plazo, asigna un servicio y un doctor a cargo.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex items-center justify-between p-4 border rounded-md">
                            <Label htmlFor="treatment-active" className="font-medium">¿Tratamiento a Largo Plazo Activo?</Label>
                            <Switch
                                id="treatment-active"
                                checked={activeTreatment.isActive}
                                onCheckedChange={(checked) => setActiveTreatment(prev => ({ ...prev, isActive: checked }))}
                                disabled={isSaving}
                            />
                        </div>
                        {activeTreatment.isActive && (
                            <div className="flex flex-col md:flex-row gap-4">
                               <div className="w-full space-y-2">
                                <Label htmlFor="service-select">Servicio del Tratamiento</Label>
                                <Select
                                    value={activeTreatment.serviceId || ''}
                                    onValueChange={(value) => setActiveTreatment(prev => ({ ...prev, serviceId: value }))}
                                    disabled={isSaving}
                                >
                                    <SelectTrigger id="service-select">
                                        <SelectValue placeholder="Seleccione un servicio..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {services.length > 0 ? services.map(srv => (
                                            <SelectItem key={srv.id} value={srv.id}>{srv.name}</SelectItem>
                                        )) : <SelectItem value="none" disabled>No hay servicios disponibles</SelectItem>}
                                    </SelectContent>
                                </Select>
                               </div>
                               <div className="w-full space-y-2">
                                <Label htmlFor="doctor-select">Doctor/a a Cargo</Label>
                                <Select
                                    value={activeTreatment.attendingDoctorId || ''}
                                    onValueChange={(value) => setActiveTreatment(prev => ({ ...prev, attendingDoctorId: value }))}
                                    disabled={isSaving}
                                >
                                    <SelectTrigger id="doctor-select">
                                        <SelectValue placeholder="Seleccione un doctor..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {doctors.length > 0 ? doctors.map(doc => (
                                            <SelectItem key={doc.id} value={doc.id}>{doc.name}</SelectItem>
                                        )) : <SelectItem value="none" disabled>No hay doctores disponibles</SelectItem>}
                                    </SelectContent>
                                </Select>
                               </div>
                            </div>
                        )}
                    </CardContent>
                    <CardFooter>
                        <Button onClick={handleSaveChanges} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Guardar Cambios del Tratamiento
                        </Button>
                    </CardFooter>
                </Card>
            </TabsContent>
            
            <TabsContent value="conversation-history">
               {user && patient.id ? (
                  <ConversationHistory patientId={patient.id} userId={user.uid} />
                ) : (
                  <p className="text-muted-foreground p-4 text-center">No se puede cargar el historial sin la información del paciente.</p>
                )}
            </TabsContent>

            <TabsContent value="notes">
               <Card>
                <CardHeader>
                  <CardTitle>Notas Generales</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-wrap">{patient.medicalHistorySummary || "No hay notas disponibles."}</p>
                </CardContent>
                 <CardFooter>
                    <Button variant="outline" size="sm" asChild>
                        <Link href={`/dashboard/patients/${patient.id}/edit`}>Editar</Link>
                    </Button>
                 </CardFooter>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      
      <div className="text-right">
        <Button variant="link" asChild>
          <Link href="/dashboard/patients">
            &larr; Volver a la Lista de Pacientes
          </Link>
        </Button>
      </div>
    </div>
  );
}
