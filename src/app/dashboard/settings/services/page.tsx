
"use client";

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { createServiceAction, getServicesAction, deleteServiceAction, updateServiceAction } from '@/app/actions/serviceActions';
import type { ServiceClient, ServiceUpdateInput } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Separator } from '@/components/ui/separator';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Loader2, ArrowLeft, Stethoscope, PlusCircle, Trash2, Clock, Edit } from 'lucide-react';

const commonServices = [
    "Cirugía Cardiovascular",
    "Cirugía General y del Aparato Digestivo",
    "Cirugía Maxilofacial y Oral",
    "Cirugía Oral",
    "Cirugía Pediátrica",
    "Cirugía Plástica y Reparadora",
    "Cirugía Torácica",
    "Clínica del Dolor",
    "Dermatología Médica – Quirúrgica y Venereol.",
    "Endocrinología y Nutrición",
    "Endodoncia",
    "Estética Dental",
    "Odontología General",
    "Ortodoncia y Ortopedia Maxilar",
    "Odontología Digital (CAD/CAM, planificación 3D)",
];

const BaseServiceSchema = z.object({
    name: z.string().min(3, "El nombre es requerido (mín. 3 caracteres).").max(100),
    customName: z.string().optional(),
    description: z.string().max(300, "La descripción no puede exceder 300 caracteres.").optional(),
    duration: z.coerce.number().positive().optional(),
});

const ServiceSchema = BaseServiceSchema.refine(data => data.name !== 'Otro' || (data.customName && data.customName.length >= 3), {
    message: "El nombre del servicio personalizado es requerido (mín. 3 caracteres).",
    path: ["customName"],
});


type ServiceFormValues = z.infer<typeof ServiceSchema>;

// --- Edit Dialog Component ---
function EditServiceDialog({ service, onUpdate }: { service: ServiceClient, onUpdate: () => void }) {
    const { user } = useAuth();
    const { toast } = useToast();
    const [isOpen, setIsOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<Omit<ServiceFormValues, 'customName'>>({
        resolver: zodResolver(BaseServiceSchema.omit({ customName: true })),
        defaultValues: {
            name: service.name,
            description: service.description || '',
            duration: service.duration || 30,
        },
    });

    const onSubmit = async (data: Omit<ServiceFormValues, 'customName'>) => {
        if (!user?.uid) return;
        setIsSubmitting(true);
        const result = await updateServiceAction(service.id, data, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Servicio actualizado." });
            setIsOpen(false);
            onUpdate();
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
        setIsSubmitting(false);
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="hidden md:inline-flex">
                    <Edit className="mr-1 h-4 w-4" /> Editar
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Editar Servicio</DialogTitle>
                    <DialogDescription>Modifica los detalles del servicio "{service.name}".</DialogDescription>
                </DialogHeader>
                 <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <FormField control={form.control} name="name" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Nombre del Servicio</FormLabel>
                                <FormControl><Input {...field} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="duration" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Duración Estimada</FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={String(field.value)}>
                                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                    <SelectContent>
                                        <SelectItem value="15">15 minutos</SelectItem>
                                        <SelectItem value="30">30 minutos</SelectItem>
                                        <SelectItem value="45">45 minutos</SelectItem>
                                        <SelectItem value="60">60 minutos</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <FormField control={form.control} name="description" render={({ field }) => (
                            <FormItem>
                                <FormLabel>Descripción Breve</FormLabel>
                                <FormControl><Textarea {...field} rows={3} /></FormControl>
                                <FormMessage />
                            </FormItem>
                        )} />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsOpen(false)} disabled={isSubmitting}>Cancelar</Button>
                            <Button type="submit" disabled={isSubmitting}>
                                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Guardar Cambios
                            </Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}


export default function ManageServicesPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [services, setServices] = useState<ServiceClient[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreateSubmitting, setIsCreateSubmitting] = useState(false);

    const form = useForm<ServiceFormValues>({
        resolver: zodResolver(ServiceSchema),
        defaultValues: { name: '', customName: '', description: '', duration: 30 },
    });
    
    const selectedServiceName = form.watch("name");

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

    const onCreateSubmit = async (data: ServiceFormValues) => {
        if (!user?.uid) return;
        setIsCreateSubmitting(true);
        
        const serviceData = {
            name: data.name === 'Otro' ? data.customName! : data.name,
            description: data.description,
            duration: data.duration,
        };

        const result = await createServiceAction(serviceData, user.uid);
        if (result.success) {
            toast({ title: "Éxito", description: "Servicio añadido correctamente." });
            form.reset({ name: '', customName: '', description: '', duration: 30 });
            await fetchServices();
        } else {
            toast({ title: "Error", description: result.error, variant: "destructive" });
        }
        setIsCreateSubmitting(false);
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
                        Selecciona un servicio de la lista o añade uno personalizado. Estos aparecerán en el bot y en el agendamiento.
                    </CardDescription>
                </CardHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onCreateSubmit)}>
                        <CardContent className="space-y-4">
                            <FormField
                                control={form.control}
                                name="name"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel>Nombre del Servicio</FormLabel>
                                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Selecciona un servicio o elige 'Otro'" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {commonServices.map(service => (
                                                    <SelectItem key={service} value={service}>{service}</SelectItem>
                                                ))}
                                                <SelectItem value="Otro">Otro servicio...</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />

                            {selectedServiceName === 'Otro' && (
                                <FormField
                                    control={form.control}
                                    name="customName"
                                    render={({ field }) => (
                                        <FormItem>
                                            <FormLabel>Nombre del Servicio Personalizado</FormLabel>
                                            <FormControl>
                                                <Input placeholder="Ej: Diseño de Sonrisa Digital" {...field} />
                                            </FormControl>
                                            <FormMessage />
                                        </FormItem>
                                    )}
                                />
                            )}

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
                            <Button type="submit" disabled={isCreateSubmitting}>
                                {isCreateSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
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
                                        <CardHeader className="pb-2">
                                            <CardTitle className="text-base">{service.name}</CardTitle>
                                            {service.duration && <CardDescription>{service.duration} min</CardDescription>}
                                        </CardHeader>
                                        <CardContent>
                                            <p className="text-sm text-muted-foreground">{service.description || 'Sin descripción.'}</p>
                                        </CardContent>
                                        <CardFooter className="flex justify-end gap-2">
                                            <EditServiceDialog service={service} onUpdate={fetchServices} />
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
                                                            Esta acción eliminará permanentemente el servicio "{service.name}".
                                                        </AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDelete(service.id)} className="bg-destructive hover:bg-destructive/90">Eliminar</AlertDialogAction>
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
                                                <TableCell className="text-right space-x-2">
                                                    <EditServiceDialog service={service} onUpdate={fetchServices} />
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

    