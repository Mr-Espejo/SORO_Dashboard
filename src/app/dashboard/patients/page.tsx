
"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Search, User, Eye, Loader2, RotateCw, Upload, Trash2, Mail, Phone } from "lucide-react";
import Link from "next/link";
import { getPatientsAction, deletePatientAction } from "@/app/actions/patientActions";
import type { PatientClient } from '@/types/firestore';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { BulkPatientUploadDialog } from './BulkPatientUploadDialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { useToast } from '@/hooks/use-toast';
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";


export default function PatientsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [allPatients, setAllPatients] = useState<PatientClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState<string | null>(null); // Store ID of patient being deleted
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  const fetchPatients = React.useCallback(async () => {
    if (!user?.uid) {
      setFetchError("Usuario no autenticado. No se pueden cargar pacientes.");
      setIsLoading(false);
      setAllPatients([]);
      return;
    }

    setIsLoading(true);
    setFetchError(null);
    try {
      const result = await getPatientsAction(user.uid);
      if (result.success && result.patients) {
        setAllPatients(result.patients);
      } else {
        setFetchError(result.error || "Error desconocido al cargar pacientes.");
        setAllPatients([]);
      }
    } catch (err) {
      console.error("Error en getPatientsAction:", err);
      setFetchError("Ocurrió un error al conectar con el servidor.");
      setAllPatients([]);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);
  
  const handleDeletePatient = async (patient: PatientClient) => {
    if (!user?.uid) {
        toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
        return;
    }
    setIsDeleting(patient.id);
    const result = await deletePatientAction(patient.id, getPatientFullName(patient), user.uid);
    if(result.success) {
        toast({ title: "Éxito", description: result.message });
        setAllPatients(prev => prev.filter(p => p.id !== patient.id));
    } else {
        toast({ title: "Error al eliminar", description: result.error, variant: "destructive" });
    }
    setIsDeleting(null);
  };

  const filteredPatients = useMemo(() => {
    const filtered = searchTerm
      ? allPatients.filter(patient => {
          const fullName = `${patient.firstName} ${patient.lastName}`.toLowerCase();
          const email = patient.contact?.email?.toLowerCase() || '';
          const phone = patient.contact?.phone?.toLowerCase() || '';
          const dob = patient.dateOfBirth?.toLowerCase() || '';
          const lowerCaseSearchTerm = searchTerm.toLowerCase();

          return (
            fullName.includes(lowerCaseSearchTerm) ||
            email.includes(lowerCaseSearchTerm) ||
            phone.includes(lowerCaseSearchTerm) ||
            dob.includes(lowerCaseSearchTerm)
          );
        })
      : allPatients;

    // Sort alphabetically by first name, then last name
    return filtered.sort((a, b) => {
      const nameA = `${a.firstName} ${a.lastName}`.toLowerCase();
      const nameB = `${b.firstName} ${b.lastName}`.toLowerCase();
      return nameA.localeCompare(nameB);
    });
  }, [allPatients, searchTerm]);
  
  const getPatientFullName = (patient: PatientClient) => {
    return `${patient.firstName || ''} ${patient.lastName || ''}`.trim();
  }
  
  const formatLastInteraction = (isoDate: string) => {
    if (!isoDate) return 'N/A';
    try {
        return format(new Date(isoDate), 'dd/MM/yyyy p');
    } catch(e) {
        return 'Fecha inválida';
    }
  };

  const handleUploadSuccess = () => {
    setIsUploadModalOpen(false);
    fetchPatients(); // Recargar la lista de pacientes
  };


  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center flex-wrap gap-4">
        <h2 className="text-2xl font-semibold font-headline">Registros de Pacientes</h2>
        <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => setIsUploadModalOpen(true)}>
                <Upload className="mr-2 h-4 w-4" /> Importar
            </Button>
            <Button asChild>
              <Link href="/dashboard/patients/new">
                <PlusCircle className="mr-2 h-4 w-4" /> Añadir Paciente
              </Link>
            </Button>
        </div>
      </div>

      <BulkPatientUploadDialog 
        isOpen={isUploadModalOpen} 
        onOpenChange={setIsUploadModalOpen}
        onUploadSuccess={handleUploadSuccess}
      />
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Lista de Pacientes</CardTitle>
          <CardDescription>Busque, vea y gestione los historiales clínicos de los pacientes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center mb-4 gap-2">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                type="search" 
                placeholder="Buscar pacientes..." 
                className="pl-8" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                disabled={isLoading || !!fetchError}
              />
            </div>
            <Button variant="outline" size="icon" onClick={fetchPatients} disabled={isLoading} aria-label="Recargar lista">
              {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCw className="h-4 w-4" />}
            </Button>
          </div>
          
           {isLoading ? (
               <div className="flex items-center justify-center space-x-2 py-8">
                 <Loader2 className="h-5 w-5 animate-spin text-primary" />
                 <span>Cargando pacientes...</span>
               </div>
            ) : fetchError ? (
                <div className="text-center text-destructive py-8">
                    <User className="mx-auto h-12 w-12 mb-2" />
                    {fetchError}
                </div>
            ) : filteredPatients.length === 0 ? (
                <div className="text-center text-muted-foreground py-8">
                    <User className="mx-auto h-12 w-12 mb-2" />
                    {searchTerm ? `No se encontraron pacientes que coincidan con "${searchTerm}".` : "No se encontraron pacientes. Añada su primer paciente para comenzar."}
                </div>
            ) : (
             <>
                {/* Mobile View - Cards */}
                <div className="grid grid-cols-1 gap-4 md:hidden">
                    {filteredPatients.map((patient) => (
                        <Card key={patient.id} className="w-full">
                            <CardHeader>
                                <div className="flex items-center gap-4">
                                     <Avatar>
                                        <AvatarImage src={`https://placehold.co/40x40.png?text=${patient.firstName.substring(0,1)}`} alt={patient.firstName} data-ai-hint="avatar perfil" />
                                        <AvatarFallback>{patient.firstName.substring(0, 2).toUpperCase()}</AvatarFallback>
                                    </Avatar>
                                    <div>
                                        <CardTitle className="text-lg">{getPatientFullName(patient)}</CardTitle>
                                        <CardDescription>Actualizado: {formatLastInteraction(patient.updatedAt)}</CardDescription>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-2 text-sm">
                                <div className="flex items-center gap-2">
                                    <Mail className="h-4 w-4 text-muted-foreground" />
                                    <span>{patient.contact?.email || 'N/A'}</span>
                                </div>
                                 <div className="flex items-center gap-2">
                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                    <span>{patient.contact?.phone || 'N/A'}</span>
                                </div>
                            </CardContent>
                            <CardFooter className="flex justify-end gap-2">
                               <Button variant="outline" size="sm" asChild>
                                  <Link href={`/dashboard/patients/${patient.id}`}>
                                     <Eye className="mr-1 h-4 w-4" /> Ver
                                  </Link>
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                      <Button variant="ghost" size="icon" disabled={isDeleting === patient.id}>
                                          {isDeleting === patient.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4 text-destructive" />}
                                      </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                      <AlertDialogHeader>
                                      <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                          Esta acción no se puede deshacer. Esto eliminará permanentemente al paciente <span className="font-semibold">{getPatientFullName(patient)}</span>.
                                      </AlertDialogDescription>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDeletePatient(patient)} className="bg-destructive hover:bg-destructive/90">
                                          Sí, eliminar
                                      </AlertDialogAction>
                                      </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                            </CardFooter>
                        </Card>
                    ))}
                </div>

                {/* Desktop View - Table */}
                 <div className="hidden md:block overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Última Actualización</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Teléfono</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filteredPatients.map((patient) => (
                            <TableRow key={patient.id} className="hover:bg-muted/50">
                                <TableCell className="font-medium">{getPatientFullName(patient)}</TableCell>
                                <TableCell>{formatLastInteraction(patient.updatedAt)}</TableCell>
                                <TableCell>{patient.contact?.email || 'N/A'}</TableCell>
                                <TableCell>{patient.contact?.phone || 'N/A'}</TableCell>
                                <TableCell className="text-right space-x-2">
                                <Button variant="outline" size="sm" asChild>
                                    <Link href={`/dashboard/patients/${patient.id}`}>
                                    <Eye className="mr-1 h-4 w-4" /> Ver
                                    </Link>
                                </Button>
                                <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                        <Button variant="ghost" size="icon" disabled={isDeleting === patient.id}>
                                            {isDeleting === patient.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4 text-destructive" />}
                                        </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                        <AlertDialogHeader>
                                        <AlertDialogTitle>¿Estás absolutamente seguro?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Esta acción no se puede deshacer. Esto eliminará permanentemente al paciente <span className="font-semibold">{getPatientFullName(patient)}</span> y todos sus datos asociados.
                                        </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleDeletePatient(patient)} className="bg-destructive hover:bg-destructive/90">
                                            Sí, eliminar paciente
                                        </AlertDialogAction>
                                        </AlertDialogFooter>
                                    </AlertDialogContent>
                                </AlertDialog>
                                </TableCell>
                            </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                 </div>
              </>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
