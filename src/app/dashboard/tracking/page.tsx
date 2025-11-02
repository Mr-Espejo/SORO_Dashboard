
"use client";

import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardList, MoreHorizontal, MessageSquare, Phone, CheckCircle, AlertTriangle, XCircle, Star, Circle, AlertCircle as AlertCircleIcon, Loader2, CalendarPlus, PauseCircle, Bell, User, PlayCircle } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { useAuth } from '@/contexts/AuthContext';
import type { PatientClient, PatientStatus, AppointmentConfirmationStatus, ReminderStatus, OutgoingMessageStatus } from '@/types/firestore';
import { getPatientsWithStatusAction, updatePatientAction, notifyWaitingListAction } from '@/app/actions/patientActions';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useInView } from 'react-intersection-observer';


// --- Tipos de Datos y Configuración ---
interface PatientWithTracking extends PatientClient {
  daysSinceLastAppointment: number | null;
  confirmationStatus: AppointmentConfirmationStatus;
  columnStatus: PatientStatus;
  reminderStatus?: ReminderStatus;
  waitingListNotificationStatus?: OutgoingMessageStatus | 'none';
}

type PatientColumnData = {
    patients: PatientWithTracking[];
    lastDocId: string | null;
    hasMore: boolean;
    isLoading: boolean;
};

const statusConfig: Record<Exclude<PatientStatus, 'en_espera' | 'por_confirmar' | 'completado'>, { title: string; icon: React.ReactNode; color: string; description: string; }> = {
    en_ruta: { title: "Activo", icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: "border-green-500", description: "Pacientes con cita reciente (≤30 días) o próxima cita agendada." },
    por_retomar: { title: "Por Retomar", icon: <AlertTriangle className="h-4 w-4 text-yellow-500" />, color: "border-yellow-500", description: "Pacientes con inactividad de 31 a 60 días." },
    en_riesgo: { title: "En Riesgo", icon: <XCircle className="h-4 w-4 text-red-500" />, color: "border-red-500", description: "Pacientes nuevos sin citas o con inactividad de más de 60 días." },
    inactivo: { title: "⚫ Inactivo / Perdido", icon: <Star className="h-4 w-4 text-gray-500" />, color: "border-gray-500", description: "Paciente que se da de baja o se confirma que no continuará." },
};

const confirmationStatusConfig: Record<AppointmentConfirmationStatus, { label: string; icon: React.ReactNode; color: string; }> = {
    confirmado: { label: 'Confirmado', icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: 'text-green-500' },
    pendiente: { label: 'Pendiente', icon: <Bell className="h-4 w-4 text-orange-500" />, color: 'text-orange-500' },
    'sin-cita': { label: 'Sin Cita', icon: <Circle className="h-4 w-4 text-gray-400" />, color: 'text-gray-400' },
};

const reminderStatusConfig: Record<Exclude<ReminderStatus, 'none'>, { label: string; icon: React.ReactNode; color: string; }> = {
    sent: { label: 'Recordatorio enviado', icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: 'text-green-500' },
    pending: { label: 'Recordatorio pendiente', icon: <Bell className="h-4 w-4 text-yellow-500" />, color: 'text-yellow-500' },
    failed: { label: 'Error al enviar recordatorio', icon: <AlertCircleIcon className="h-4 w-4 text-red-500" />, color: 'text-red-500' },
};

const waitingListNotificationStatusConfig: Record<Exclude<OutgoingMessageStatus | 'none', 'none'>, { label: string; icon: React.ReactNode; color: string; }> = {
    pending: { label: 'Notificación pendiente', icon: <Bell className="h-4 w-4 text-yellow-500" />, color: 'text-yellow-500' },
    sent: { label: 'Notificación enviada', icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: 'text-green-500' },
    failed: { label: 'Error al notificar', icon: <AlertCircleIcon className="h-4 w-4 text-red-500" />, color: 'text-red-500' },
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
    const reminderStatus = patient.reminderStatus ? reminderStatusConfig[patient.reminderStatus] : null;
    const waitingListStatus = patient.waitingListNotificationStatus && patient.waitingListNotificationStatus !== 'none'
        ? waitingListNotificationStatusConfig[patient.waitingListNotificationStatus]
        : null;

    return (
        <Card className="mb-4 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="p-4">
                <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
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
                            {patient.isWaiting ? (
                                <DropdownMenuItem onClick={() => handleUpdateStatus({ isWaiting: false })}>
                                    <PlayCircle className="mr-2 h-4 w-4 text-green-500" />
                                    <span>Quitar de Lista de Espera</span>
                                </DropdownMenuItem>
                            ) : (
                                <DropdownMenuItem onClick={() => handleUpdateStatus({ isWaiting: true })}>
                                    <PauseCircle className="mr-2 h-4 w-4" />
                                    <span>Poner en Espera</span>
                                </DropdownMenuItem>
                            )}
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
                            {patient.status === 'inactivo' ? (
                                <DropdownMenuItem onClick={() => handleUpdateStatus({ status: 'en_riesgo' })}>
                                    <CheckCircle className="mr-2 h-4 w-4 text-green-500" />
                                    <span>Reactivar Paciente</span>
                                </DropdownMenuItem>
                            ) : (
                                <DropdownMenuItem onClick={() => handleUpdateStatus({ status: 'inactivo' })}>
                                    <XCircle className="mr-2 h-4 w-4 text-red-500" />
                                    <span>Marcar como Inactivo</span>
                                </DropdownMenuItem>
                            )}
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
                    <span className="text-muted-foreground">
                        Días desde últ. cita:
                    </span>
                    {patient.daysSinceLastAppointment !== null ? (
                      <Badge variant={
                          patient.daysSinceLastAppointment > 60 ? "destructive" :
                          patient.daysSinceLastAppointment >= 31 ? "secondary" : "default"
                      }>{patient.daysSinceLastAppointment} días</Badge>
                    ) : <Badge variant="outline">N/A</Badge>}
                </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground flex items-center gap-2">
                        Próxima cita:
                        {patient.isWaiting && (
                             <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <div className="flex items-center gap-1">
                                            <Badge variant="outline" className="border-purple-500 text-purple-700 dark:text-purple-400 cursor-help">En espera</Badge>
                                            {waitingListStatus && (
                                                <span className={cn("cursor-pointer", waitingListStatus.color)}>{waitingListStatus.icon}</span>
                                            )}
                                        </div>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        <p>En espera: Paciente marcado para contacto y agendamiento manual.</p>
                                        {waitingListStatus && <p>{waitingListStatus.label}</p>}
                                    </TooltipContent>
                                </Tooltip>
                             </TooltipProvider>
                        )}
                    </span>
                     <span className="font-medium flex items-center gap-1">
                        {patient.nextAppointmentDate ? new Date(patient.nextAppointmentDate).toLocaleDateString() : 'No agendada'}
                        {reminderStatus && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger asChild>
                                        <span className={cn("cursor-pointer", reminderStatus.color)}>{reminderStatus.icon}</span>
                                    </TooltipTrigger>
                                    <TooltipContent><p>{reminderStatus.label}</p></TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                    </span>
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
function BoardColumn({ 
    status, 
    initialData, 
    onUpdate 
}: { 
    status: Exclude<PatientStatus, 'en_espera' | 'por_confirmar' | 'completado'>; 
    initialData: PatientWithTracking[]; 
    onUpdate: () => void; 
}) {
    const { user } = useAuth();
    const config = statusConfig[status];
    const [patients, setPatients] = useState<PatientWithTracking[]>(initialData);
    const [hasMore, setHasMore] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const lastDocIdRef = useRef<string | null>(null);

    const { ref: loadMoreRef, inView } = useInView({
        threshold: 0,
        triggerOnce: false, 
    });

    const loadMorePatients = useCallback(async () => {
        if (!user?.uid || !hasMore || isLoadingMore) return;

        setIsLoadingMore(true);
        // This is a placeholder for a paginated fetch for a specific column
        // We'll need to adapt the main page to handle this logic.
        // For now, this component will just display what it's given.
        setIsLoadingMore(false);
    }, [user?.uid, hasMore, isLoadingMore]);

    useEffect(() => {
        setPatients(initialData);
    }, [initialData]);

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
                <div ref={loadMoreRef} className="h-1" />
                {isLoadingMore && (
                     <div className="flex justify-center items-center p-4">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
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
  const [isNotifying, setIsNotifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const [lastDocId, setLastDocId] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);

  const { ref: loadMoreTriggerRef, inView } = useInView({ threshold: 1.0 });

  const loadPatients = useCallback(async (loadMore = false) => {
    if (!user?.uid) {
        setError("Usuario no autenticado.");
        setIsLoading(false);
        return;
    }
    
    if(loadMore && !hasMore) return;

    setIsLoading(true);
    if (!loadMore) {
        setPatients([]);
        setLastDocId(null);
    }
    
    setError(null);
    
    try {
        const result = await getPatientsWithStatusAction(user.uid, 20, loadMore ? lastDocId : null);
        if (result.success && result.patients) {
            setPatients(prev => loadMore ? [...prev, ...result.patients as PatientWithTracking[]] : result.patients as PatientWithTracking[]);
            setLastDocId(result.lastDocId || null);
            setHasMore(!!result.lastDocId);
        } else {
            setError(result.error || "Error desconocido al cargar pacientes.");
        }
    } catch (err) {
        setError("Error de red al conectar con el servidor.");
    } finally {
        setIsLoading(false);
    }
  }, [user, hasMore, lastDocId]);
  
  useEffect(() => {
    loadPatients();
  }, [user]); // Only initial load depends on user.

  useEffect(() => {
    if(inView && !isLoading) {
        loadPatients(true);
    }
  }, [inView, isLoading, loadPatients]);

  const classifiedPatients = useMemo(() => {
    const columns: Record<Exclude<PatientStatus, 'en_espera' | 'por_confirmar'| 'completado'>, PatientWithTracking[]> = {
      en_ruta: [], por_retomar: [], en_riesgo: [], inactivo: []
    };
    patients.forEach(p => {
        if (p.columnStatus && p.columnStatus !== 'en_espera' && p.columnStatus !== 'por_confirmar' && p.columnStatus !== 'completado' && columns[p.columnStatus]) {
            columns[p.columnStatus].push(p);
        }
    });
    return columns;
  }, [patients]);
  
  const waitingPatientsCount = useMemo(() => patients.filter(p => p.isWaiting).length, [patients]);
  
  const handleNotifyWaitingList = async () => {
      if (!user?.uid) return;
      setIsNotifying(true);
      const result = await notifyWaitingListAction(user.uid);
      if(result.success) {
          toast({
              title: "Notificaciones Enviadas",
              description: `Se ha iniciado el proceso de envío de mensajes a ${result.notifiedCount} paciente(s) en espera.`
          });
          loadPatients();
      } else {
          toast({
              title: "Error al Notificar",
              description: result.error,
              variant: "destructive"
          });
      }
      setIsNotifying(false);
  }

  return (
    <div className="space-y-6 h-full flex flex-col">
       <div className="flex-shrink-0">
          <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-4">
              <div className="flex-grow">
                  <h2 className="text-2xl font-semibold font-headline flex items-center">
                      <ClipboardList className="mr-3 h-7 w-7 text-primary" />
                      Seguimiento de Pacientes
                  </h2>
                  <p className="text-muted-foreground mt-1">
                      Visualiza el estado de tus pacientes y prioriza acciones de seguimiento.
                  </p>
              </div>
               <Button 
                    onClick={handleNotifyWaitingList}
                    disabled={isNotifying || isLoading || waitingPatientsCount === 0}
                >
                    {isNotifying ? <Loader2 className="mr-2 h-4 w-4 animate-spin"/> : <MessageSquare className="mr-2 h-4 w-4"/>}
                    Notificar a Pacientes en Espera ({waitingPatientsCount})
                </Button>
          </div>
           <Alert className="mt-4">
                <AlertCircleIcon className="h-4 w-4" />
                <AlertTitle>Recuerda:</AlertTitle>
                <AlertDescription>
                   Los recordatorios de citas se envían automáticamente 24 horas antes. Aquí verás el estado de ese envío.
                </AlertDescription>
            </Alert>
      </div>

      {isLoading && patients.length === 0 ? (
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
              {(Object.keys(statusConfig) as Exclude<PatientStatus, 'en_espera' | 'por_confirmar' | 'completado'>[]).map(status => (
                  <BoardColumn 
                      key={status} 
                      status={status} 
                      initialData={classifiedPatients[status]}
                      onUpdate={() => loadPatients()}
                  />
              ))}
          </div>
           <div ref={loadMoreTriggerRef} className="h-10 w-full flex items-center justify-center">
              {isLoading && patients.length > 0 && <Loader2 className="h-6 w-6 animate-spin" />}
              {!hasMore && patients.length > 0 && <p className="text-sm text-muted-foreground">Has llegado al final de la lista.</p>}
           </div>
        </div>
      )}
      
    </div>
  );
}
