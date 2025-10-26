

"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardList, MoreHorizontal, MessageSquare, Phone, CheckCircle, AlertTriangle, XCircle, Star, Circle, AlertCircle as AlertCircleIcon, Loader2, CalendarPlus, PauseCircle, Bell, User } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from '@/contexts/AuthContext';
import type { PatientClient, PatientStatus, AppointmentConfirmationStatus } from '@/types/firestore';
import { getPatientsWithStatusAction, updatePatientAction } from '@/app/actions/patientActions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from '@/hooks/use-toast';
import { createAppointmentAction } from '@/app/actions/appointmentActions';

// --- Tipos de Datos y Configuración ---
interface PatientWithTracking extends PatientClient {
  daysSinceLastAppointment: number | null;
  confirmationStatus: AppointmentConfirmationStatus;
  columnStatus: PatientStatus;
}

const statusConfig: Record<Exclude<PatientStatus, 'en_espera' | 'por_confirmar'>, { title: string; icon: React.ReactNode; color: string; description: string; }> = {
    en_ruta: { title: "Activo", icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: "border-green-500", description: "Pacientes con cita reciente (≤30 días)." },
    por_retomar: { title: "Por Retomar", icon: <AlertTriangle className="h-4 w-4 text-yellow-500" />, color: "border-yellow-500", description: "Pacientes con inactividad de 31 a 60 días." },
    en_riesgo: { title: "En Riesgo", icon: <XCircle className="h-4 w-4 text-red-500" />, color: "border-red-500", description: "Pacientes nuevos sin citas o con inactividad de más de 60 días." },
    completado: { title: "Completado", icon: <Star className="h-4 w-4 text-gray-500" />, color: "border-gray-500", description: "Tratamiento finalizado o pausado oficialmente por el equipo." },
};

const confirmationStatusConfig: Record<AppointmentConfirmationStatus, { label: string; icon: React.ReactNode; color: string; }> = {
    confirmado: { label: 'Confirmado', icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: 'text-green-500' },
    pendiente: { label: 'Pendiente', icon: <Bell className="h-4 w-4 text-orange-500" />, color: 'text-orange-500' },
    'sin-cita': { label: 'Sin Cita', icon: <Circle className="h-4 w-4 text-gray-400" />, color: 'text-gray-400' },
};

// --- Componente de Tarjeta de Paciente ---
function PatientCard({ patient, onUpdate }: { patient: PatientWithTracking, onUpdate: () => void }) {
    const { user } = useAuth();
    const { toast } = useToast();
    const [isUpdating, setIsUpdating] = useState(false);

    const handleUpdateStatus = async (update: { status?: PatientStatus, isWaiting?: boolean }) => {
        if (!user?.uid) return;
        
        setIsUpdating(true);
        try {
            // When putting a patient in waiting, we also need to ensure their orthodontic info is set up correctly if needed.
            // This is a simplified approach. A more complex one might involve a dialog.
            const result = await updatePatientAction(patient.id, update, user.uid);

            if (result.success) {
                toast({ title: 'Paciente Actualizado', description: `${patient.firstName} ha sido actualizado.` });
                onUpdate();
            } else {
                toast({ title: 'Error', description: result.error, variant: 'destructive' });
            }
        } catch (e) {
            toast({ title: 'Error Inesperado', variant: 'destructive' });
        } finally {
            setIsUpdating(false);
        }
    };
    
    const getWhatsAppLink = (message?: string) => {
        const phone = patient.contact?.phone?.replace(/\s+/g, '');
        if (!phone) return '#';
        const encodedMessage = encodeURIComponent(message || '');
        return `https://wa.me/${phone}?text=${encodedMessage}`;
    };

    const confStatus = confirmationStatusConfig[patient.confirmationStatus];

    return (
        <Card className="mb-4 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="p-4">
                <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                        <Link href={`/dashboard/patients/${patient.id}`}>
                            <Avatar className="h-10 w-10">
                               <AvatarImage src={patient.photoURL || `https://placehold.co/40x40.png?text=${patient.firstName.substring(0,1)}`} alt={patient.firstName} data-ai-hint="placeholder"/>
                               <AvatarFallback>{patient.firstName?.substring(0, 2).toUpperCase()}</AvatarFallback>
                            </Avatar>
                        </Link>
                        <div>
                            <Link href={`/dashboard/patients/${patient.id}`}>
                                <CardTitle className="text-base hover:underline">{patient.firstName} {patient.lastName}</CardTitle>
                            </Link>
                            <CardDescription className="text-xs">{patient.activeTreatment?.serviceName || 'N/A'}</CardDescription>
                        </div>
                    </div>
                     <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-6 w-6" disabled={isUpdating}>
                                {isUpdating ? <Loader2 className="h-4 w-4 animate-spin"/> : <MoreHorizontal className="h-4 w-4" />}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                             <DropdownMenuItem onClick={() => handleUpdateStatus({ isWaiting: true })}>
                                <PauseCircle className="mr-2 h-4 w-4" />
                                <span>Poner en Espera</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <Link href={`/dashboard/appointments/new?patientId=${patient.id}`}>
                                    <CalendarPlus className="mr-2 h-4 w-4" />
                                    <span>Agendar Cita</span>
                                </Link>
                            </DropdownMenuItem>
                             <DropdownMenuItem asChild>
                                <a href={getWhatsAppLink(`¡Hola ${patient.firstName}! Te recordamos agendar tu próxima cita de control en nuestra clínica.`)} target="_blank" rel="noopener noreferrer">
                                   <MessageSquare className="mr-2 h-4 w-4"/> 
                                   <span>Enviar Recordatorio</span>
                                </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleUpdateStatus({ status: 'completado' })}>
                                <CheckCircle className="mr-2 h-4 w-4" />
                                <span>Marcar Completado</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-3 text-sm">
                <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Última cita:</span>
                    <span className="font-medium">{patient.lastAppointmentDate ? new Date(patient.lastAppointmentDate).toLocaleDateString() : 'N/A'}</span>
                </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-2">
                        Días desde últ. cita:
                        <TooltipProvider>
                            <Tooltip>
                                <TooltipTrigger>
                                {patient.isWaiting ? (
                                    <Circle className="h-3 w-3 fill-purple-500 text-purple-500" />
                                ) : (
                                    <Circle className="h-3 w-3 text-gray-300" />
                                )}
                                </TooltipTrigger>
                                <TooltipContent>
                                    <p>{patient.isWaiting ? 'En espera: Paciente marcado para contacto y agendamiento manual.' : 'Este paciente no está en la lista de espera manual.'}</p>
                                </TooltipContent>
                            </Tooltip>
                        </TooltipProvider>
                    </span>
                    {patient.daysSinceLastAppointment !== null ? (
                      <Badge variant={
                          patient.daysSinceLastAppointment > 60 ? "destructive" :
                          patient.daysSinceLastAppointment >= 31 ? "secondary" : "default"
                      }>{patient.daysSinceLastAppointment} días</Badge>
                    ) : <Badge variant="outline">N/A</Badge>}
                </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Próxima cita:</span>
                     <span className="font-medium">{patient.nextAppointmentDate ? new Date(patient.nextAppointmentDate).toLocaleDateString() : 'No agendada'}</span>
                </div>
                 <div className="flex items-center justify-between text-xs pt-2 border-t mt-2">
                    <span className="text-muted-foreground">Confirmación:</span>
                     <span className={`font-semibold flex items-center gap-1.5 ${confStatus.color}`}>
                        {confStatus.icon} {confStatus.label}
                    </span>
                </div>
            </CardContent>
        </Card>
    );
}

// --- Componente de Columna del Tablero ---
function BoardColumn({ status, patients, onUpdate }: { status: Exclude<PatientStatus, 'en_espera' | 'por_confirmar'>; patients: PatientWithTracking[]; onUpdate: () => void; }) {
    const config = statusConfig[status];
    return (
        <div className="flex-shrink-0 w-80 bg-muted/50 rounded-lg p-3">
            <TooltipProvider>
                <Tooltip>
                    <TooltipTrigger asChild>
                         <h3 className={`font-semibold flex items-center gap-2 p-2 border-l-4 ${config.color} cursor-help`}>
                            {config.icon} {config.title} <Badge variant="secondary">{patients.length}</Badge>
                        </h3>
                    </TooltipTrigger>
                    <TooltipContent>
                        <p>{config.description}</p>
                    </TooltipContent>
                </Tooltip>
            </TooltipProvider>
            <div className="mt-4 space-y-4 overflow-y-auto h-[calc(100vh-250px)] p-1">
                {patients.length > 0 ? (
                    patients.map(p => <PatientCard key={p.id} patient={p} onUpdate={onUpdate} />)
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-4">
                        <User className="h-8 w-8 mb-2" />
                        <p className="text-sm">No hay pacientes en este estado.</p>
                    </div>
                )}
            </div>
        </div>
    );
}

// --- Página Principal ---
export default function PatientTrackingPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState<PatientWithTracking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPatients = React.useCallback(async () => {
      if (!user?.uid) {
        setError("Usuario no autenticado.");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const result = await getPatientsWithStatusAction(user.uid);
        if (result.success && result.patients) {
          setPatients(result.patients as PatientWithTracking[]);
        } else {
          setError(result.error || "Error desconocido al cargar pacientes.");
        }
      } catch (err) {
        setError("Error de red al conectar con el servidor.");
      } finally {
        setIsLoading(false);
      }
  }, [user]);
  
  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const classifiedPatients = useMemo(() => {
    const columns: Record<Exclude<PatientStatus, 'en_espera' | 'por_confirmar'>, PatientWithTracking[]> = {
      en_ruta: [], por_retomar: [], en_riesgo: [], completado: []
    };
    patients.forEach(p => {
      if (p.columnStatus && p.columnStatus !== 'en_espera' && p.columnStatus !== 'por_confirmar' && columns[p.columnStatus]) {
        columns[p.columnStatus].push(p);
      }
    });
    return columns;
  }, [patients]);
  
  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex-shrink-0">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <ClipboardList className="mr-3 h-7 w-7 text-primary" />
          Seguimiento de Pacientes
        </h2>
        <p className="text-muted-foreground">
          Visualiza el estado de tus pacientes y prioriza acciones de seguimiento.
        </p>
      </div>

      {isLoading ? (
        <div className="flex-grow flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="ml-3 text-lg">Clasificando pacientes...</p>
        </div>
      ) : error ? (
        <Alert variant="destructive">
            <AlertCircleIcon className="h-4 w-4" />
            <AlertTitle>Error al Cargar el Tablero</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <div className="flex-grow overflow-x-auto pb-4">
          <div className="flex gap-6">
              {(Object.keys(statusConfig) as Exclude<PatientStatus, 'en_espera' | 'por_confirmar'>[]).map(status => (
                  <BoardColumn 
                      key={status} 
                      status={status} 
                      patients={classifiedPatients[status]}
                      onUpdate={loadPatients}
                  />
              ))}
          </div>
        </div>
      )}
      
    </div>
  );
}
