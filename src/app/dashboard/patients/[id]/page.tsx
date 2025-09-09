
"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, CalendarClock, Stethoscope, Pencil, User, Loader2, AlertCircle, Save, ArrowLeft } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import Link from "next/link";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getPatientAction, updatePatientAction } from '@/app/actions/patientActions';
import { getDoctorsAction } from '@/app/actions/doctorActions';
import type { PatientClient, DoctorClient, PatientUpdateInput } from '@/types/firestore';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function PatientDetailPage({ params }: { params: { id: string } }) {
  const { id } = params; // Destructure id here
  const { user } = useAuth();
  const { toast } = useToast();
  const [patient, setPatient] = useState<PatientClient | null>(null);
  const [doctors, setDoctors] = useState<DoctorClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // State for orthodontics form
  const [isOrthoActive, setIsOrthoActive] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | undefined>(undefined);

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
        const [patientResult, doctorsResult] = await Promise.all([
          getPatientAction(id, user.uid),
          getDoctorsAction(user.uid)
        ]);

        if (patientResult.success && patientResult.patient) {
          setPatient(patientResult.patient);
          setIsOrthoActive(patientResult.patient.orthodonticsInfo?.isActive || false);
          setSelectedDoctorId(patientResult.patient.orthodonticsInfo?.attendingDoctorId || undefined);
        } else {
          setError(patientResult.error || "Paciente no encontrado.");
        }

        if (doctorsResult.success && doctorsResult.doctors) {
          setDoctors(doctorsResult.doctors);
        } else {
          toast({ title: "Error", description: doctorsResult.error || "No se pudo cargar la lista de doctores.", variant: "destructive" });
        }
      } catch (e) {
        setError("Ocurrió un error inesperado al cargar los datos.");
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, [id, user, toast]);

  const handleSaveChanges = async () => {
    if (!user?.uid || !patient) return;

    const selectedDoctor = doctors.find(d => d.id === selectedDoctorId);

    const updateData: PatientUpdateInput = {
      orthodonticsInfo: {
        isActive: isOrthoActive,
        attendingDoctorId: selectedDoctorId || null,
        attendingDoctorName: selectedDoctor ? selectedDoctor.name : null,
      }
    };
    
    setIsSaving(true);
    try {
      const result = await updatePatientAction(patient.id, updateData, user.uid);
      if (result.success) {
        toast({ title: "Éxito", description: "Los datos de ortodoncia han sido actualizados." });
        setPatient(prev => prev ? { ...prev, orthodonticsInfo: updateData.orthodonticsInfo } : null);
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
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={`https://placehold.co/100x100.png?text=${patient.firstName.substring(0,1)}`} alt={patient.firstName} data-ai-hint="avatar perfil" />
            <AvatarFallback>{patient.firstName.substring(0,2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-2xl font-semibold font-headline">{patient.firstName} {patient.lastName}</h2>
            <p className="text-muted-foreground">{patient.contact?.email} &bull; {patient.contact?.phone}</p>
          </div>
        </div>
        <Button variant="outline" disabled>
          <Pencil className="mr-2 h-4 w-4" /> Editar Paciente
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Resumen del Paciente</CardTitle>
          <CardDescription>Fecha de Nacimiento: {patient.dateOfBirth}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="clinical-history">
            <TabsList className="grid w-full grid-cols-4 mb-4">
              <TabsTrigger value="clinical-history"><Stethoscope className="mr-2 h-4 w-4 inline-block" />Historial Clínico</TabsTrigger>
              <TabsTrigger value="orthodontics"><User className="mr-2 h-4 w-4 inline-block" />Ortodoncia</TabsTrigger>
              <TabsTrigger value="appointments"><CalendarClock className="mr-2 h-4 w-4 inline-block" />Citas</TabsTrigger>
              <TabsTrigger value="notes"><FileText className="mr-2 h-4 w-4 inline-block" />Notas</TabsTrigger>
            </TabsList>
            
            <TabsContent value="clinical-history">
                <p className="text-muted-foreground p-4 text-center">Funcionalidad de historial clínico próximamente.</p>
            </TabsContent>
            
            <TabsContent value="orthodontics">
                <Card>
                    <CardHeader>
                        <CardTitle>Gestión de Tratamiento de Ortodoncia</CardTitle>
                        <CardDescription>Activa o desactiva el tratamiento de ortodoncia y asigna un doctor.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex items-center justify-between p-4 border rounded-md">
                            <Label htmlFor="ortho-active" className="font-medium">¿Tratamiento de Ortodoncia Activo?</Label>
                            <Switch
                                id="ortho-active"
                                checked={isOrthoActive}
                                onCheckedChange={setIsOrthoActive}
                                disabled={isSaving}
                            />
                        </div>
                        {isOrthoActive && (
                            <div className="space-y-2">
                                <Label htmlFor="doctor-select">Doctor/a a Cargo</Label>
                                <Select
                                    value={selectedDoctorId}
                                    onValueChange={setSelectedDoctorId}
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
                        )}
                    </CardContent>
                    <CardFooter>
                        <Button onClick={handleSaveChanges} disabled={isSaving}>
                            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                            Guardar Cambios de Ortodoncia
                        </Button>
                    </CardFooter>
                </Card>
            </TabsContent>

            <TabsContent value="appointments">
                 <p className="text-muted-foreground p-4 text-center">Funcionalidad de citas próximamente.</p>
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
                    <Button variant="outline" size="sm" disabled>Editar Notas</Button>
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
