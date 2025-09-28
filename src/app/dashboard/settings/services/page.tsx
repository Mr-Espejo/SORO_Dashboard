
"use client";

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { createServiceAction, getServicesAction, deleteServiceAction } from '@/app/actions/serviceActions';
import type { ServiceClient } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Loader2, ArrowLeft, Stethoscope, PlusCircle, Trash2, Clock } from 'lucide-react';

const ServiceCreateSchema = z.object({
    name: z.string().min(3, "El nombre es requerido (mín. 3 caracteres).").max(100),
    description: z.string().max(300, "La descripción no puede exceder 300 caracteres.").optional(),
    duration: z.coerce.number().positive().optional(),
});

type ServiceFormValues = z.infer<typeof ServiceCreateSchema>;

export default function ManageServicesPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [services, setServices] = useState<ServiceClient[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<ServiceFormValues>({
        resolver: zodResolver(ServiceCreateSchema),
        defaultValues: { name: '', description: '', duration: 30 },
    });

    const fetchServices = React.useCallback(async () => {
        if (!user?.uid) return;
        setIsLoading(true);
        const result = await getServicesAction(user.uid);
        if (result.success && result.services) {
            setServices(result.services);
        } else {
            toast({ title: "Error", description: result.error || "No se pudieron cargar los servicios.", variant: "destructive" });
        }
        setIsLoading(false);
    }, [user?.uid, toast]);

    useEffect(() => {
        fetchServices();
    }, [fetchServices]);

    const onSubmit = async (data: ServiceFormValues) => {
        if (!user?.uid) return;
        setIsSubmitting(true);
        const result = await createServiceAction(data, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Servicio añadido correctamente." });
            form.reset();
            await fetchServices();
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
        setIsSubmitting(false);
    };

    const handleDelete = async (serviceId: string) => {
        if (!user?.uid) return;
        const result = await deleteServiceAction(serviceId, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Servicio eliminado." });
            await fetchServices();
        } else {
            toast({ title: "Error al eliminar", description: result.error, variant: "destructive" });
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="text-2xl font-semibold font-headline flex items-center">
                    <Stethoscope className="mr-3 h-7 w-7 text-primary" /> Gestionar Servicios
                </h2>
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings">
                        <ArrowLeft className="mr-2 h-4 w-4" /> Volver
                    </Link>
                </Button>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Añadir Nuevo Servicio</CardTitle>
                    <CardDescription>
                        Define los servicios que ofreces. Estos aparecerán en el formulario de agendamiento y el bot los usará.
                    </CardDescription>
                </CardHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)}>
                        <CardContent className="space-y-4">
                            <FormField control={form.control} name="name" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Nombre del Servicio</FormLabel>
                                    <FormControl><Input placeholder="Ej: Limpieza Dental Profunda" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                             <FormField
                                control={form.control}
                                name="duration"
                                render={({ field }) => (
                                    <FormItem>
                                    <FormLabel className="flex items-center"><Clock className="mr-2 h-4 w-4" />Duración Estimada</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={String(field.value)}>
                                        <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Selecciona una duración" />
                                        </SelectTrigger>
                                        </FormControl>
                                        <SelectContent>
                                            <SelectItem value="15">15 minutos</SelectItem>
                                            <SelectItem value="30">30 minutos</SelectItem>
                                            <SelectItem value="45">45 minutos</SelectItem>
                                            <SelectItem value="60">60 minutos</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                    </FormItem>
                                )}
                                />
                            <FormField control={form.control} name="description" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Descripción Breve (Opcional)</FormLabel>
                                    <FormControl><Textarea placeholder="Ej: Incluye detartraje y profilaxis." {...field} rows={2} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                        </CardContent>
                        <CardFooter>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
                                Añadir Servicio
                            </Button>
                        </CardFooter>
                    </form>
                </Form>
            </Card>
            
            <Separator />

            <Card>
                <CardHeader>
                    <CardTitle>Lista de Servicios</CardTitle>
                    <CardDescription>Estos son los servicios actualmente registrados en tu clínica.</CardDescription>
                </CardHeader>
                <CardContent>
                    {isLoading ? (
                        <div className="text-center h-24 flex items-center justify-center">
                            <Loader2 className="h-6 w-6 animate-spin mr-2" /> Cargando servicios...
                        </div>
                    ) : services.length === 0 ? (
                        <div className="text-center h-24 flex items-center justify-center text-muted-foreground">
                            No hay servicios registrados.
                        </div>
                    ) : (
                        <div>
                            {/* Mobile Card View */}
                            <div className="grid grid-cols-1 gap-4 md:hidden">
                                {services.map(service => (
                                    <Card key={service.id} className="w-full">
                                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                                            <div>
                                               <CardTitle className="text-base">{service.name}</CardTitle>
                                               {service.duration && <CardDescription>{service.duration} min</CardDescription>}
                                            </div>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="icon">
                                                        <Trash2 className="h-4 w-4 text-destructive" />
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                                                        <AlertDialogDescription>
                                                            Esta acción no se puede deshacer. Esto eliminará permanentemente el servicio "{service.name}".
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDelete(service.id)} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </CardHeader>
                                        <CardContent>
                                            <p className="text-sm text-muted-foreground">{service.description || 'Sin descripción.'}</p>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                            
                            {/* Desktop Table View */}
                            <div className="hidden md:block overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nombre</TableHead>
                                            <TableHead>Descripción</TableHead>
                                            <TableHead>Duración</TableHead>
                                            <TableHead className="text-right">Acciones</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {services.map(service => (
                                            <TableRow key={service.id}>
                                                <TableCell className="font-medium">{service.name}</TableCell>
                                                <TableCell className="min-w-[200px] max-w-xs truncate">{service.description || <span className="text-muted-foreground">N/A</span>}</TableCell>
                                                <TableCell>{service.duration ? `${service.duration} min` : <span className="text-muted-foreground">N/A</span>}</TableCell>
                                                <TableCell className="text-right">
                                                    <AlertDialog>
                                                        <AlertDialogTrigger asChild>
                                                            <Button variant="ghost" size="icon">
                                                                <Trash2 className="h-4 w-4 text-destructive" />
                                                            </Button>
                                                        </AlertDialogTrigger>
                                                        <AlertDialogContent>
                                                            <AlertDialogHeader>
                                                                <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                                                                <AlertDialogDescription>
                                                                    Esta acción no se puede deshacer. Esto eliminará permanentemente el servicio "{service.name}".
                                                                </AlertDialogDescription>
                                                            </AlertDialogHeader>
                                                            <AlertDialogFooter>
                                                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                                <AlertDialogAction onClick={() => handleDelete(service.id)} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
                                                            </AlertDialogFooter>
                                                        </AlertDialogContent>
                                                    </AlertDialog>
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
