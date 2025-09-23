
"use client";

import React, { useEffect, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, UserPlus, Trash2, User, Users, Clock } from 'lucide-react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { createDoctorAction, getDoctorsAction } from '@/app/actions/doctorActions';
import type { DoctorClient, DoctorCreateInput } from '@/types/firestore';

const DoctorCreateSchema = z.object({
    name: z.string().min(3, "El nombre es requerido."),
    specialty: z.string().min(3, "La especialidad es requerida."),
    email: z.string().email("El correo no es válido.").optional().or(z.literal('')),
    phone: z.string().optional(),
});

type DoctorFormValues = z.infer<typeof DoctorCreateSchema>;

export default function ManageDoctorsPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [doctors, setDoctors] = useState<DoctorClient[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<DoctorFormValues>({
        resolver: zodResolver(DoctorCreateSchema),
        defaultValues: { name: '', specialty: '', email: '', phone: '' },
    });

    const fetchDoctors = React.useCallback(async () => {
        if (!user?.uid) return;
        setIsLoading(true);
        const result = await getDoctorsAction(user.uid);
        if (result.success && result.doctors) {
            setDoctors(result.doctors);
        } else {
            toast({ title: "Error", description: result.error || "No se pudieron cargar los doctores.", variant: "destructive" });
        }
        setIsLoading(false);
    }, [user?.uid, toast]);

    useEffect(() => {
        fetchDoctors();
    }, [fetchDoctors]);

    const onSubmit = async (data: DoctorFormValues) => {
        if (!user?.uid) return;
        setIsSubmitting(true);
        const result = await createDoctorAction(data, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Doctor añadido correctamente." });
            form.reset();
            await fetchDoctors(); // Refresh the list
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
        setIsSubmitting(false);
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold font-headline flex items-center">
                    <Users className="mr-3 h-7 w-7 text-primary" /> Gestionar Doctores
                </h2>
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Volver
                    </Link>
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Añadir Nuevo Doctor</CardTitle>
                    <CardDescription>
                        Añade aquí los detalles de los doctores que estarán disponibles para el agendamiento de citas. Heredarán el horario general de la clínica, que puedes editar individualmente.
                    </CardDescription>
                </CardHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)}>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <FormField control={form.control} name="name" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nombre Completo</FormLabel>
                                        <FormControl><Input placeholder="Ej: Dra. Amelia Torres" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="specialty" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Especialidad</FormLabel>
                                        <FormControl><Input placeholder="Ej: Odontología General" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="email" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Email (Opcional)</FormLabel>
                                        <FormControl><Input type="email" placeholder="ejemplo@correo.com" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                                <FormField control={form.control} name="phone" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Teléfono (Opcional)</FormLabel>
                                        <FormControl><Input placeholder="Ej: 3001234567" {...field} /></FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )} />
                            </div>
                        </CardContent>
                        <CardFooter>
                             <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
                                Añadir Doctor
                            </Button>
                        </CardFooter>
                    </form>
                </Form>
            </Card>
            
            <Separator />

            <Card>
                <CardHeader>
                    <CardTitle>Lista de Doctores</CardTitle>
                    <CardDescription>Estos son los doctores actualmente registrados en tu clínica.</CardDescription>
                </CardHeader>
                <CardContent className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Especialidad</TableHead>
                                <TableHead>Contacto</TableHead>
                                <TableHead className="text-right">Acciones</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow><TableCell colSpan={4} className="text-center h-24">Cargando doctores...</TableCell></TableRow>
                            ) : doctors.length === 0 ? (
                                 <TableRow><TableCell colSpan={4} className="text-center h-24">No hay doctores registrados.</TableCell></TableRow>
                            ) : (
                                doctors.map(doctor => (
                                    <TableRow key={doctor.id}>
                                        <TableCell className="font-medium">{doctor.name}</TableCell>
                                        <TableCell>{doctor.specialty}</TableCell>
                                        <TableCell>
                                            <div className="text-sm break-words">{doctor.email || ''}</div>
                                            <div className="text-xs text-muted-foreground">{doctor.phone || ''}</div>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex justify-end items-center gap-2 flex-wrap">
                                                <Button variant="outline" size="sm" asChild>
                                                    <Link href={`/dashboard/settings/doctors/${doctor.id}/hours`}>
                                                        <Clock className="mr-1 h-4 w-4" /> Editar Horario
                                                    </Link>
                                                </Button>
                                                <Button variant="ghost" size="icon" disabled>
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
