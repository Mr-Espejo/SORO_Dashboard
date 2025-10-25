
"use client";

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ClipboardList, User, Calendar, MoreHorizontal, Clock, MessageSquare, Phone, CheckCircle, AlertTriangle, XCircle, Star, Circle, AlertCircle } from 'lucide-react';
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

// --- Tipos de Datos (Simulados por ahora) ---
type PatientStatus = 'por_confirmar' | 'en_ruta' | 'desfasado' | 'en_riesgo' | 'completado';

interface MockPatient {
  id: string;
  name: string;
  status: PatientStatus;
  lastAppointment: string; // ISO date string
  daysSinceLastAppointment: number;
  nextAppointment?: string | null; // ISO date string
  activeTreatment: string;
}

// --- Datos de Ejemplo ---
const mockPatients: MockPatient[] = [
  { id: '1', name: 'Ana García', status: 'por_confirmar', lastAppointment: '2024-07-15T10:00:00.000Z', daysSinceLastAppointment: 10, nextAppointment: '2024-08-10T11:00:00.000Z', activeTreatment: 'Ortodoncia' },
  { id: '2', name: 'Luis Pérez', status: 'en_ruta', lastAppointment: '2024-07-20T14:00:00.000Z', daysSinceLastAppointment: 5, activeTreatment: 'Limpieza Dental' },
  { id: '3', name: 'Sofía Martínez', status: 'desfasado', lastAppointment: '2024-06-10T09:00:00.000Z', daysSinceLastAppointment: 45, activeTreatment: 'Blanqueamiento' },
  { id: '4', name: 'Carlos Rodríguez', status: 'en_riesgo', lastAppointment: '2024-04-05T16:00:00.000Z', daysSinceLastAppointment: 110, activeTreatment: 'Implante' },
  { id: '5', name: 'Elena Gómez', status: 'completado', lastAppointment: '2024-07-01T12:00:00.000Z', daysSinceLastAppointment: 24, activeTreatment: 'Endodoncia' },
  { id: '6', name: 'Juan Hernández', status: 'en_ruta', lastAppointment: '2024-07-22T11:30:00.000Z', daysSinceLastAppointment: 3, activeTreatment: 'Ortodoncia' },
];

const statusConfig: Record<PatientStatus, { title: string; icon: React.ReactNode; color: string; }> = {
    por_confirmar: { title: "Por Confirmar", icon: <Circle className="h-4 w-4 text-blue-500" />, color: "border-blue-500" },
    en_ruta: { title: "En Ruta", icon: <CheckCircle className="h-4 w-4 text-green-500" />, color: "border-green-500" },
    desfasado: { title: "Desfasado", icon: <AlertTriangle className="h-4 w-4 text-yellow-500" />, color: "border-yellow-500" },
    en_riesgo: { title: "En Riesgo", icon: <XCircle className="h-4 w-4 text-red-500" />, color: "border-red-500" },
    completado: { title: "Completado", icon: <Star className="h-4 w-4 text-gray-500" />, color: "border-gray-500" },
};

// --- Componente de Tarjeta de Paciente ---
function PatientCard({ patient }: { patient: MockPatient }) {
    return (
        <Card className="mb-4 shadow-sm hover:shadow-md transition-shadow">
            <CardHeader className="p-4">
                <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                         <Avatar className="h-10 w-10">
                            <AvatarImage src={`https://placehold.co/40x40.png?text=${patient.name.substring(0,1)}`} alt={patient.name} data-ai-hint="avatar perfil" />
                            <AvatarFallback>{patient.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div>
                            <CardTitle className="text-base">{patient.name}</CardTitle>
                            <CardDescription className="text-xs">{patient.activeTreatment}</CardDescription>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-6 w-6">
                        <MoreHorizontal className="h-4 w-4" />
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-sm">
                <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Última cita:</span>
                    <span className="font-medium">{new Date(patient.lastAppointment).toLocaleDateString()}</span>
                </div>
                 <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Días desde últ. cita:</span>
                    <Badge variant={
                        patient.daysSinceLastAppointment > 90 ? "destructive" :
                        patient.daysSinceLastAppointment > 30 ? "secondary" : "default"
                    }>{patient.daysSinceLastAppointment} días</Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Próxima cita:</span>
                     <span className="font-medium">{patient.nextAppointment ? new Date(patient.nextAppointment).toLocaleDateString() : 'No agendada'}</span>
                </div>
            </CardContent>
            <CardFooter className="p-2 bg-muted/50 grid grid-cols-2 gap-1">
                <Button variant="ghost" size="sm" className="h-8 text-xs w-full">
                    <MessageSquare className="mr-1 h-3 w-3"/> Recordatorio
                </Button>
                 <Button variant="ghost" size="sm" className="h-8 text-xs w-full">
                    <Phone className="mr-1 h-3 w-3"/> Contactar
                </Button>
            </CardFooter>
        </Card>
    );
}

// --- Componente de Columna del Tablero ---
function BoardColumn({ status, patients }: { status: PatientStatus; patients: MockPatient[] }) {
    const config = statusConfig[status];
    return (
        <div className="flex-shrink-0 w-80 bg-muted/50 rounded-lg p-3">
            <h3 className={`font-semibold flex items-center gap-2 p-2 border-l-4 ${config.color}`}>
                {config.icon} {config.title} <Badge variant="secondary">{patients.length}</Badge>
            </h3>
            <div className="mt-4 space-y-4 overflow-y-auto h-[calc(100vh-250px)] p-1">
                {patients.length > 0 ? (
                    patients.map(p => <PatientCard key={p.id} patient={p} />)
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-4">
                        <ClipboardList className="h-8 w-8 mb-2" />
                        <p className="text-sm">No hay pacientes en este estado.</p>
                    </div>
                )}
            </div>
        </div>
    );
}

// --- Página Principal ---
export default function PatientTrackingPage() {
  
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

      <div className="flex-grow overflow-x-auto pb-4">
        <div className="flex gap-6">
            {(Object.keys(statusConfig) as PatientStatus[]).map(status => (
                <BoardColumn 
                    key={status} 
                    status={status} 
                    patients={mockPatients.filter(p => p.status === status)}
                />
            ))}
        </div>
      </div>
      
    </div>
  );
}

    