
"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarIcon, PlusCircle, Loader2, ListChecks, AlertCircle } from "lucide-react";
import Link from 'next/link';
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, isValid } from 'date-fns';
import { es } from 'date-fns/locale';
import { useAuth } from '@/contexts/AuthContext';
import { getAppointmentsByDayAction } from '@/app/actions/appointmentActions';
import type { AppointmentClient } from '@/types/firestore';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function AppointmentsPage() {
  const { user } = useAuth();
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [appointments, setAppointments] = useState<AppointmentClient[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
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
    } else if (!user && !isLoading) {
      setFetchError("Usuario no autenticado. No se pueden cargar citas.");
      setAppointments([]);
    }
  }, [user, selectedDate]);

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
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={handleDateSelect}
                className="rounded-md border"
                locale={es}
                disabled={(date) => date < new Date("1900-01-01")} // Ejemplo de deshabilitar fechas muy antiguas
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
                        <div>
                          <p className="font-semibold text-primary">{apt.patientName}</p>
                          <p className="text-sm">{apt.service}</p>
                        </div>
                        <div className="text-right">
                           <p className="text-sm font-medium">
                            {formatTime(apt.startDateTime)} - {formatTime(apt.endDateTime)}
                           </p>
                           <span className={`text-xs px-2 py-0.5 rounded-full ${
                              apt.status === 'scheduled' ? 'bg-blue-100 text-blue-700' :
                              apt.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                              apt.status === 'completed' ? 'bg-gray-100 text-gray-700' :
                              apt.status === 'cancelled_patient' || apt.status === 'cancelled_clinic' ? 'bg-red-100 text-red-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                             {apt.status.replace('_', ' ')}
                           </span>
                        </div>
                      </div>
                      {apt.notes && <p className="text-xs text-muted-foreground mt-1 pt-1 border-t border-dashed">Nota: {apt.notes}</p>}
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
