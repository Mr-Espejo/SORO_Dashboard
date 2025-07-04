
"use client";

import React, { useEffect, useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Search, User, Eye, Loader2, RotateCw } from "lucide-react";
import Link from "next/link";
import { getPatientsAction } from "@/app/actions/patientActions";
import type { PatientClient } from '@/types/firestore';
import { useAuth } from '@/contexts/AuthContext';

export default function PatientsPage() {
  const { user } = useAuth();
  const [patients, setPatients] = useState<PatientClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchPatients = useCallback(async () => {
    if (!user || !user.uid) {
      setFetchError("Usuario no autenticado. No se pueden cargar pacientes.");
      setIsLoading(false);
      setPatients([]);
      return;
    }

    setIsLoading(true);
    setFetchError(null);
    try {
      const result = await getPatientsAction(user.uid);
      if (result.success && result.patients) {
        setPatients(result.patients);
      } else {
        setFetchError(result.error || "Error desconocido al cargar pacientes.");
        setPatients([]);
      }
    } catch (err) {
      console.error("Error en getPatientsAction:", err);
      setFetchError("Ocurrió un error al conectar con el servidor.");
      setPatients([]);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);


  const filteredPatients = patients.filter(patient =>
    `${patient.firstName} ${patient.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (patient.contact?.email && patient.contact.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    patient.dateOfBirth?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Registros de Pacientes</h2>
        <Button asChild>
          <Link href="/dashboard/patients/new">
            <PlusCircle className="mr-2 h-4 w-4" /> Añadir Nuevo Paciente
          </Link>
        </Button>
      </div>
      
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

          {isLoading && (
            <div className="flex items-center justify-center space-x-2 py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p>Cargando pacientes...</p>
            </div>
          )}

          {!isLoading && fetchError && (
            <div className="text-center py-8 text-destructive">
              <User className="mx-auto h-12 w-12 mb-2" />
              {fetchError}
            </div>
          )}

          {!isLoading && !fetchError && filteredPatients.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <User className="mx-auto h-12 w-12 mb-2" />
              {searchTerm ? `No se encontraron pacientes que coincidan con "${searchTerm}".` : "No se encontraron pacientes. Añada su primer paciente para comenzar."}
            </div>
          )}

          {!isLoading && !fetchError && filteredPatients.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Fecha de Nacimiento</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPatients.map((patient) => (
                  <TableRow key={patient.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{patient.firstName} {patient.lastName}</TableCell>
                    <TableCell>{patient.dateOfBirth}</TableCell>
                    <TableCell>{patient.contact?.email || 'N/A'}</TableCell>
                    <TableCell>{patient.contact?.phone || 'N/A'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/dashboard/patients/${patient.id}`}>
                           <Eye className="mr-1 h-4 w-4" /> Ver Historial
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
