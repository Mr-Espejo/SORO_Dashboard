

"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, PlusCircle, Loader2, ListChecks, AlertCircle, Trash2, CheckCircle, XCircle, Clock, Ban, MoreHorizontal, HelpCircle, ChevronLeft, ChevronRight } from "lucide-react";
import Link from 'next/link';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { format, isValid, isBefore, startOfTomorrow, isSameDay, addDays, startOfWeek, endOfWeek, eachDayOfInterval, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '@/contexts/AuthContext';
import { getAppointmentsByDayAction, deleteAppointmentAction, updateAppointmentStatusAction } from '@/app/actions/appointmentActions';
import type { AppointmentClient, AppointmentStatus, ReminderStatus } from '@/types/firestore';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';


const appointmentStatusConfig: Record<AppointmentStatus, { label: string; icon: React.ReactNode; color: string; }> = {
    scheduled: { label: 'Programada', icon: <Clock className="h-3 w-3" />, color: 'bg-blue-100 text-blue-700' },
    confirmed: { label: 'Confirmada', icon: <CheckCircle className="h-3 w-3" />, color: 'bg-green-100 text-green-700' },
    completed: { label: 'Completada', icon: <CheckCircle className="h-3 w-3" />, color: 'bg-gray-100 text-gray-700' },
    cancelled_patient: { label: 'Cancelada (Pac.)', icon: <XCircle className="h-3 w-3" />, color: 'bg-red-100 text-red-700' },
    cancelled_clinic: { label: 'Cancelada (Clí.)', icon: <XCircle className="h-3 w-3" />, color: 'bg-red-100 text-red-700' },
    no_show: { label: 'No se presentó', icon: <Ban className="h-3 w-3" />, color: 'bg-yellow-100 text-yellow-700' },
};

const reminderStatusConfig: Record<Exclude<ReminderStatus, 'none'>, { label: string; icon: React.ReactNode; color: string; }> = {
    sent: { label: 'Recordatorio enviado', icon: <CheckCircle className="h-4 w-4" />, color: 'text-green-500' },
    pending: { label: 'Recordatorio pendiente de envío', icon: <Clock className="h-4 w-4" />, color: 'text-yellow-500' },
    failed: { label: 'Error al enviar recordatorio', icon: <AlertCircle className="h-4 w-4" />, color: 'text-red-500' },
};


const statusOptions: AppointmentStatus[] = ['scheduled', 'confirmed', 'completed', 'cancelled_patient', 'cancelled_clinic', 'no_show'];

// --- Weekly Calendar Component ---
function WeeklyCalendar({ selected, onSelect }: { selected: Date | undefined, onSelect: (date: Date | undefined) => void }) {
    const [currentDate, setCurrentDate] = useState(selected || new Date());

    const start = startOfWeek(currentDate, { weekStartsOn: 1 });
    const end = endOfWeek(currentDate, { weekStartsOn: 1 });
    const weekDays = eachDayOfInterval({ start, end });

    const dayLabels = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

    const handlePrevWeek = () => {
        setCurrentDate(addDays(currentDate, -7));
    };

    const handleNextWeek = () => {
        setCurrentDate(addDays(currentDate, 7));
    };
    
    return (
        <div className="w-full">
            <div className="flex items-center justify-between mb-2">
                <h3 className="font-medium text-sm capitalize">
                    {format(start, 'MMMM yyyy', { locale: es })}
                </h3>
                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" onClick={handlePrevWeek} className="h-7 w-7">
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={handleNextWeek} className="h-7 w-7">
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
                {dayLabels.map(label => (
                    <div key={label} className="text-center text-xs font-bold text-muted-foreground">{label}</div>
                ))}
                {weekDays.map(day => (
                    <button
                        key={day.toString()}
                        onClick={() => onSelect(day)}
                        className={cn(
                            "flex flex-col items-center justify-center p-2 rounded-md transition-colors h-16 w-full",
                            isSameDay(day, new Date()) && "text-primary font-bold",
                            selected && isSameDay(day, selected) ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                        )}
                    >
                        <span className="text-sm">{format(day, 'd')}</span>
                        <span className="text-xs capitalize">{format(day, 'MMM', { locale: es })}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

export default function AppointmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [appointments, setAppointments] = useState<AppointmentClient[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fetchAppointments = useCallback(() => {
    if (user && user.uid && selectedDate && isValid(selectedDate)) {
      setIsLoading(true);
      setFetchError(null);
      const dateString = format(selectedDate, 'yyyy-MM-dd');
      
      getAppointmentsByDayAction(dateString, user.uid)
        .then(result => {
          if (result.success && result.appointments) {
            setAppointments(result.appointments);
          } else {
            setFetchError(result.error || "Error desconocido al cargar citas.");
            setAppointments([]);
          }
        })
        .catch(err => {
          console.error("Error en getAppointmentsByDayAction:", err);
          setFetchError("Ocurrió un error al conectar con el servidor.");
          setAppointments([]);
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else if (!user) {
      setFetchError("Usuario no autenticado. No se pueden cargar citas.");
      setAppointments([]);
      setIsLoading(false);
    }
  }, [user, selectedDate]);


  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleDelete = async (appointmentId: string) => {
    if (!user?.uid) return;
    setIsDeleting(appointmentId);
    try {
        const result = await deleteAppointmentAction(appointmentId, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: result.message });
            setAppointments(prev => prev.filter(apt => apt.id !== appointmentId));
        } else {
            toast({ title: "Error al Eliminar", description: result.error, variant: "destructive" });
        }
    } catch(e) {
        toast({ title: "Error Inesperado", description: "No se pudo completar la eliminación.", variant: "destructive" });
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
            setAppointments(prev => prev.map(apt => apt.id === appointmentId ? { ...apt, status: newStatus } : apt));
        } else {
            toast({ title: "Error al Actualizar", description: result.error, variant: "destructive" });
        }
    } catch (e) {
        toast({ title: "Error Inesperado", description: "No se pudo actualizar el estado.", variant: "destructive" });
    } finally {
        setIsUpdatingStatus(null);
    }
  };


  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDate(date);
  };

  const formatTime = (isoString: string) => {
    try {
      return format(new Date(isoString), 'HH:mm', { locale: es });
    } catch (e) {
      return "Hora inválida";
    }
  };
  
  const ReminderStatusIndicator = ({ appointment }: { appointment: AppointmentClient }) => {
    const appointmentDate = new Date(appointment.startDateTime);
    const tomorrow = startOfTomorrow();

    // The reminder job runs at 9 AM for appointments of the NEXT day.
    // So we only care about statuses for appointments on or after tomorrow.
    if (isBefore(appointmentDate, tomorrow)) {
        return null; // Don't show for past or today's appointments.
    }
    
    // If status is 'none' or undefined, it means no reminder has been processed yet, so we show nothing.
    if (!appointment.reminderStatus || appointment.reminderStatus === 'none') {
        return null;
    }

    const status = appointment.reminderStatus;
    const config = reminderStatusConfig[status];
    
    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger>
                    <span className={cn(config.color, "ml-2")}>{config.icon}</span>
                </TooltipTrigger>
                <TooltipContent>
                    <p>{config.label}</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
  };


  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Programador de Citas</h2>
        <Button asChild>
          <Link href="/dashboard/appointments/new">
            <PlusCircle className="mr-2 h-4 w-4" /> Nueva Cita
          </Link>
        </Button>
      </div>
      
      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-1">
          <Card className="shadow-lg">
            <CardHeader>
              <CardTitle>Seleccionar Fecha</CardTitle>
            </CardHeader>
            <CardContent className="flex justify-center">
              <WeeklyCalendar 
                selected={selectedDate}
                onSelect={handleDateSelect}
              />
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2">
          <Card className="shadow-lg min-h-[300px]">
            <CardHeader>
              <CardTitle className="flex items-center">
                <ListChecks className="mr-2 h-6 w-6 text-primary" />
                Citas para {selectedDate ? format(selectedDate, 'PPP', { locale: es }) : '...'}
              </CardTitle>
              <CardDescription>
                Visualiza y gestiona las citas programadas para el día seleccionado.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading && (
                <div className="flex items-center justify-center space-x-2 py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <p>Cargando citas...</p>
                </div>
              )}
              {!isLoading && fetchError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>Error al Cargar Citas</AlertTitle>
                  <AlertDescription>{fetchError}</AlertDescription>
                </Alert>
              )}
              {!isLoading && !fetchError && appointments.length === 0 && (
                <p className="text-center text-muted-foreground py-8">
                  No hay citas programadas para este día.
                </p>
              )}
              {!isLoading && !fetchError && appointments.length > 0 && (
                <ul className="space-y-3">
                  {appointments.map(apt => (
                    <li key={apt.id} className="p-4 border rounded-md hover:bg-muted/50 transition-colors">
                      <div className="flex justify-between items-start">
                        <div className="flex items-center">
                          <p className="font-semibold text-primary">{apt.patientName}</p>
                          <ReminderStatusIndicator appointment={apt} />
                        </div>
                        <div className="text-right flex items-center gap-2">
                           <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm" className={cn("flex items-center gap-1 text-xs px-2 py-0.5 rounded-full h-auto", appointmentStatusConfig[apt.status].color)} disabled={isUpdatingStatus === apt.id}>
                                    {isUpdatingStatus === apt.id ? <Loader2 className="h-3 w-3 animate-spin"/> : appointmentStatusConfig[apt.status].icon}
                                    {appointmentStatusConfig[apt.status].label}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                {statusOptions.map(statusOpt => (
                                    <DropdownMenuItem key={statusOpt} onSelect={() => handleStatusChange(apt.id, statusOpt)} disabled={apt.status === statusOpt}>
                                        {appointmentStatusConfig[statusOpt].icon}
                                        <span className="ml-2">{appointmentStatusConfig[statusOpt].label}</span>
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
                                            Esta acción no se puede deshacer. Se eliminará la cita para <strong>{apt.service}</strong> de <strong>{apt.patientName}</strong> el día <strong>{format(new Date(apt.startDateTime), "PPP", { locale: es })}</strong>.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleDelete(apt.id)} className="bg-destructive hover:bg-destructive/90">
                                            Sí, eliminar cita
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                      </div>
                      <p className="text-sm">{apt.service}</p>
                       <div className="flex justify-between items-end mt-2">
                        <p className="text-xs text-muted-foreground pt-1 border-t border-dashed">
                          {apt.notes ? `Nota: ${apt.notes}` : ''}
                        </p>
                        <p className="text-sm font-medium text-right">
                          {formatTime(apt.startDateTime)} - {formatTime(apt.endDateTime)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
