

"use client";

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, UserPlus, Trash2, Users, Clock, Mail, Phone, ArrowLeft, Stethoscope } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { createDoctorAction, getDoctorsAction, deleteDoctorAction } from '@/app/actions/doctorActions';
import { getServicesAction } from '@/app/actions/serviceActions';
import type { DoctorClient, ServiceClient } from '@/types/firestore';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";


const DoctorCreateSchema = z.object({
    name: z.string().min(3, "El nombre es requerido."),
    specialties: z.array(z.string()).min(1, "Debe seleccionar al menos una especialidad."),
    email: z.string().email("El correo no es válido.").optional().or(z.literal('')),
    phone: z.string().optional(),
});

type DoctorFormValues = z.infer<typeof DoctorCreateSchema>;

export default function ManageDoctorsPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [doctors, setDoctors] = useState<DoctorClient[]>([]);
    const [services, setServices] = useState<ServiceClient[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);

    const form = useForm<DoctorFormValues>({
        resolver: zodResolver(DoctorCreateSchema),
        defaultValues: { name: '', specialties: [], email: '', phone: '' },
    });

    const fetchData = React.useCallback(async () => {
        if (!user?.uid) return;
        setIsLoading(true);
        try {
            const [doctorsResult, servicesResult] = await Promise.all([
                getDoctorsAction(user.uid),
                getServicesAction(user.uid)
            ]);

            if (doctorsResult.success && doctorsResult.doctors) {
                setDoctors(doctorsResult.doctors);
            } else {
                toast({ title: "Error", description: doctorsResult.error || "No se pudieron cargar los doctores.", variant: "destructive" });
            }

            if (servicesResult.success && servicesResult.services) {
                setServices(servicesResult.services);
            } else {
                 toast({ title: "Error", description: servicesResult.error || "No se pudieron cargar los servicios.", variant: "destructive" });
            }
        } catch (e) {
            toast({ title: "Error de red", description: "No se pudieron cargar los datos iniciales.", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }, [user?.uid, toast]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const onSubmit = async (data: DoctorFormValues) => {
        if (!user?.uid) return;
        setIsSubmitting(true);
        const result = await createDoctorAction(data, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Doctor añadido correctamente." });
            form.reset();
            await fetchData(); // Refresh the list
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
        setIsSubmitting(false);
    };

    const handleDelete = async (doctorId: string) => {
        if (!user?.uid) return;
        setIsDeleting(doctorId);
        const result = await deleteDoctorAction(doctorId, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: result.message });
            await fetchData();
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
        setIsDeleting(null);
    }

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
                        Añade los detalles de los doctores. Heredarán el horario general de la clínica, que puedes editar individualmente.
                    </CardDescription>
                </CardHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)}>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <FormField control={form.control} name="name" render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nombre Completo</FormLabel>
                                        <FormControl><Input placeholder="Ej: Dra. Amelia Torres" {...field} /></FormControl>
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
                            <FormField
                                control={form.control}
                                name="specialties"
                                render={() => (
                                <FormItem>
                                    <div className="mb-4">
                                        <FormLabel className="text-base flex items-center"><Stethoscope className="mr-2 h-4 w-4" /> Especialidades / Servicios</FormLabel>
                                        <p className="text-sm text-muted-foreground">
                                           Selecciona todos los servicios que realiza este doctor.
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 rounded-lg border p-4">
                                    {services.length > 0 ? services.map((item) => (
                                        <FormField
                                        key={item.id}
                                        control={form.control}
                                        name="specialties"
                                        render={({ field }) => {
                                            return (
                                            <FormItem
                                                key={item.id}
                                                className="flex flex-row items-center space-x-3 space-y-0"
                                            >
                                                <FormControl>
                                                <Checkbox
                                                    checked={field.value?.includes(item.name)}
                                                    onCheckedChange={(checked) => {
                                                    return checked
                                                        ? field.onChange([...(field.value || []), item.name])
                                                        : field.onChange(
                                                            field.value?.filter(
                                                            (value) => value !== item.name
                                                            )
                                                        )
                                                    }}
                                                />
                                                </FormControl>
                                                <FormLabel className="font-normal">
                                                {item.name}
                                                </FormLabel>
                                            </FormItem>
                                            )
                                        }}
                                        />
                                    )) : <p className="text-muted-foreground col-span-full text-center">No hay servicios configurados. Por favor, añádelos en "Gestionar Servicios".</p>}
                                    </div>
                                    <FormMessage />
                                </FormItem>
                                )}
                            />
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
                <CardContent>
                    {isLoading ? (
                        <div className="text-center h-24 flex items-center justify-center">
                            <Loader2 className="h-6 w-6 animate-spin mr-2" /> Cargando doctores...
                        </div>
                    ) : doctors.length === 0 ? (
                        <div className="text-center h-24 flex items-center justify-center text-muted-foreground">
                            No hay doctores registrados.
                        </div>
                    ) : (
                        <div>
                            {/* Mobile Card View */}
                            <div className="grid grid-cols-1 gap-4 md:hidden">
                                {doctors.map(doctor => (
                                    <Card key={doctor.id} className="w-full">
                                        <CardHeader>
                                            <CardTitle>{doctor.name}</CardTitle>
                                            <div className="flex flex-wrap gap-1 pt-1">
                                                {doctor.specialties?.map(spec => <Badge key={spec} variant="secondary">{spec}</Badge>)}
                                            </div>
                                        </CardHeader>
                                        <CardContent className="space-y-2 text-sm">
                                            {doctor.email && (
                                                <div className="flex items-center gap-2">
                                                    <Mail className="h-4 w-4 text-muted-foreground" />
                                                    <span>{doctor.email}</span>
                                                </div>
                                            )}
                                            {doctor.phone && (
                                                <div className="flex items-center gap-2">
                                                    <Phone className="h-4 w-4 text-muted-foreground" />
                                                    <span>{doctor.phone}</span>
                                                </div>
                                            )}
                                        </CardContent>
                                        <CardFooter className="flex justify-end gap-2">
                                            <Button variant="outline" size="sm" asChild>
                                                <Link href={`/dashboard/settings/doctors/${doctor.id}/hours`}>
                                                    <Clock className="mr-1 h-4 w-4" /> Horario
                                                </Link>
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon" disabled={isDeleting === doctor.id}>
                                                        {isDeleting === doctor.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4 text-destructive" />}
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>¿Eliminar a {doctor.name}?</AlertDialogTitle>
                                                        <AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDelete(doctor.id)} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </CardFooter>
                                    </Card>
                                ))}
                            </div>
                            
                            {/* Desktop Table View */}
                            <div className="hidden md:block overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nombre</TableHead>
                                            <TableHead>Especialidades</TableHead>
                                            <TableHead>Contacto</TableHead>
                                            <TableHead className="text-right">Acciones</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {doctors.map(doctor => (
                                            <TableRow key={doctor.id}>
                                                <TableCell className="font-medium">{doctor.name}</TableCell>
                                                <TableCell className="max-w-xs">
                                                    <div className="flex flex-wrap gap-1">
                                                        {doctor.specialties?.map(spec => <Badge key={spec} variant="secondary">{spec}</Badge>)}
                                                    </div>
                                                </TableCell>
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
                                                        <AlertDialog>
                                                            <AlertDialogTrigger asChild>
                                                                <Button variant="ghost" size="icon" disabled={isDeleting === doctor.id}>
                                                                    {isDeleting === doctor.id ? <Loader2 className="h-4 w-4 animate-spin"/> : <Trash2 className="h-4 w-4 text-destructive" />}
                                                                </Button>
                                                            </AlertDialogTrigger>
                                                            <AlertDialogContent>
                                                                <AlertDialogHeader>
                                                                    <AlertDialogTitle>¿Eliminar a {doctor.name}?</AlertDialogTitle>
                                                                    <AlertDialogDescription>Esta acción no se puede deshacer.</AlertDialogDescription>
                                                                </AlertDialogHeader>
                                                                <AlertDialogFooter>
                                                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                                    <AlertDialogAction onClick={() => handleDelete(doctor.id)} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                                                </AlertDialogFooter>
                                                            </AlertDialogContent>
                                                        </AlertDialog>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}

    
