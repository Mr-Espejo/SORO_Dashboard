
"use client";

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getStaffAction, updateStaffInfoAction, inviteUserAction } from '@/app/actions/userActions';
import { getServicesAction } from '@/app/actions/serviceActions';
import type { UserProfileClient, ServiceClient, UserRole } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2, ArrowLeft, Users, Save, ShieldCheck, Stethoscope, UserPlus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type StaffMember = UserProfileClient & {
  isModified?: boolean;
};

const InviteUserSchema = z.object({
  email: z.string().email("Por favor, introduce un correo electrónico válido."),
  role: z.enum(['admin', 'staff', 'patient_manager'], {
    required_error: "Debes seleccionar un rol.",
  }),
});

type InviteUserFormValues = z.infer<typeof InviteUserSchema>;

// --- Invitation Form Component ---
function InviteUserForm({ onInvitationSent }: { onInvitationSent: () => void }) {
    const { user } = useAuth();
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<InviteUserFormValues>({
        resolver: zodResolver(InviteUserSchema),
        defaultValues: { email: "", role: "staff" },
    });

    const onSubmit = async (data: InviteUserFormValues) => {
        if (!user?.uid) return;
        setIsSubmitting(true);
        const result = await inviteUserAction(data, user.uid);
        if (result.success) {
            toast({ title: "Invitación Enviada", description: `Se ha enviado una invitación a ${data.email}.` });
            form.reset();
            onInvitationSent();
        } else {
            toast({ title: "Error al invitar", description: result.error, variant: "destructive" });
        }
        setIsSubmitting(false);
    };

    return (
        <Card className="mt-6">
            <CardHeader>
                <CardTitle className="flex items-center"><UserPlus className="mr-2 h-6 w-6 text-primary" /> Invitar Nuevo Miembro</CardTitle>
                <CardDescription>
                    El nuevo miembro recibirá un enlace para unirse a tu clínica. Deberán registrarse con el mismo correo electrónico al que enviaste la invitación.
                </CardDescription>
            </CardHeader>
            <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)}>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <FormField control={form.control} name="email" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Correo Electrónico</FormLabel>
                                    <FormControl><Input placeholder="correo@ejemplo.com" {...field} /></FormControl>
                                    <FormMessage />
                                </FormItem>
                            )} />
                            <FormField control={form.control} name="role" render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Rol Asignado</FormLabel>
                                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                        <SelectContent>
                                            <SelectItem value="staff">Personal (Staff)</SelectItem>
                                            <SelectItem value="patient_manager">Gestor de Pacientes</SelectItem>
                                            <SelectItem value="admin">Administrador</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <FormMessage />
                                </FormItem>
                            )} />
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                            Enviar Invitación
                        </Button>
                    </CardFooter>
                </form>
            </Form>
        </Card>
    );
}

// --- Main Page Component ---
export default function StaffManagementPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [services, setServices] = useState<ServiceClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchStaffAndServices = React.useCallback(async (uid: string) => {
    setIsLoading(true);
    try {
      const [staffResult, servicesResult] = await Promise.all([
        getStaffAction(uid),
        getServicesAction(uid),
      ]);

      if (staffResult.success && staffResult.staff) {
        setStaffList(staffResult.staff.map(s => ({ ...s, isModified: false })));
      } else {
        toast({ title: "Error al cargar personal", description: staffResult.error, variant: "destructive" });
      }
      
      if (servicesResult.success && servicesResult.services) {
        setServices(servicesResult.services);
      } else {
        toast({ title: "Error al cargar servicios", description: servicesResult.error, variant: "destructive" });
      }

    } catch (error) {
       toast({ title: "Error", description: "Ocurrió un error al cargar los datos.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.uid) {
      fetchStaffAndServices(user.uid);
    }
  }, [user, fetchStaffAndServices]);

  const handleStaffChange = (userId: string, field: 'isDoctor' | 'specialties', value: any) => {
    setStaffList(prevList =>
      prevList.map(staff => {
        if (staff.id === userId) {
          const newStaffInfo = { ...(staff.staffInfo || { isDoctor: false, specialties: [] }), [field]: value };
          if (field === 'isDoctor' && !value) {
            newStaffInfo.specialties = []; // Clear specialties if not a doctor
          }
          return { ...staff, staffInfo: newStaffInfo, isModified: true };
        }
        return staff;
      })
    );
  };
  
  const handleSpecialtyCheckboxChange = (userId: string, specialtyName: string, checked: boolean) => {
    setStaffList(prevList =>
      prevList.map(staff => {
        if (staff.id === userId) {
          const currentSpecialties = staff.staffInfo?.specialties || [];
          const newSpecialties = checked
            ? [...currentSpecialties, specialtyName]
            : currentSpecialties.filter(s => s !== specialtyName);
          const newStaffInfo = { ...staff.staffInfo, isDoctor: staff.staffInfo?.isDoctor || false, specialties: newSpecialties };
          return { ...staff, staffInfo: newStaffInfo, isModified: true };
        }
        return staff;
      })
    );
  };

  const handleSaveChanges = async () => {
    if (!user?.uid) return;
    
    const modifiedStaff = staffList.filter(s => s.isModified);
    if (modifiedStaff.length === 0) {
      toast({ title: "Sin cambios", description: "No hay cambios para guardar." });
      return;
    }

    setIsSaving(true);
    let successCount = 0;
    let errorCount = 0;

    for (const staff of modifiedStaff) {
      try {
        const result = await updateStaffInfoAction(
          staff.id,
          {
            isDoctor: staff.staffInfo?.isDoctor || false,
            specialties: staff.staffInfo?.specialties || [],
          },
          user.uid
        );
        if (result.success) {
          successCount++;
        } else {
          errorCount++;
          console.error(`Error al actualizar a ${staff.displayName}:`, result.error);
        }
      } catch (e) {
        errorCount++;
         console.error(`Excepción al actualizar a ${staff.displayName}:`, e);
      }
    }
    
    setIsSaving(false);

    if (errorCount > 0) {
      toast({
        title: "Error Parcial al Guardar",
        description: `Se guardaron ${successCount} registros, pero fallaron ${errorCount}. Revisa la consola para más detalles.`,
        variant: "destructive",
      });
    } else {
      toast({
        title: "¡Éxito!",
        description: `Se guardaron los cambios para ${successCount} miembro(s) del personal.`,
      });
    }
    setStaffList(prev => prev.map(s => ({...s, isModified: false})));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <Users className="mr-3 h-7 w-7 text-primary" /> Gestión de Personal
        </h2>
        <Button variant="outline" asChild>
          <Link href="/dashboard/settings">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver
          </Link>
        </Button>
      </div>
      
      <InviteUserForm onInvitationSent={() => user?.uid && fetchStaffAndServices(user.uid)} />

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Miembros de la Clínica</CardTitle>
          <CardDescription>
            Usuarios con acceso a este panel. Designa sus roles y especialidades para el bot.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center h-40">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="ml-2">Cargando personal...</p>
            </div>
          ) : (
            <div className="space-y-4">
              {staffList.map(staff => (
                <div key={staff.id} className="flex flex-col md:flex-row items-start md:items-center justify-between p-4 border rounded-lg gap-4">
                  <div className="flex items-center gap-4">
                     <Avatar className="h-12 w-12">
                        <AvatarImage src={staff.photoURL || undefined} alt={staff.displayName || 'Avatar'} data-ai-hint="user avatar" />
                        <AvatarFallback>{staff.displayName?.substring(0, 2).toUpperCase() || staff.email.substring(0, 2).toUpperCase() || 'U'}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold break-all">{staff.displayName || staff.email}</p>
                      <p className="text-sm text-muted-foreground flex items-center">
                        <ShieldCheck className="mr-1.5 h-4 w-4 text-amber-500" />
                        {staff.role}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full md:w-auto">
                    <div className="flex items-center space-x-2">
                      <Switch
                        id={`isDoctor-${staff.id}`}
                        checked={staff.staffInfo?.isDoctor || false}
                        onCheckedChange={(checked) => handleStaffChange(staff.id, 'isDoctor', checked)}
                        disabled={isSaving}
                      />
                      <Label htmlFor={`isDoctor-${staff.id}`}>Es Doctor/a</Label>
                    </div>
                    {staff.staffInfo?.isDoctor && (
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button variant="outline" disabled={isSaving}>
                                    <Stethoscope className="mr-2 h-4 w-4" />
                                    Asignar Especialidades ({staff.staffInfo?.specialties?.length || 0})
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-80">
                                <div className="grid gap-4">
                                    <div className="space-y-2">
                                        <h4 className="font-medium leading-none">Especialidades</h4>
                                        <p className="text-sm text-muted-foreground">
                                            Selecciona los servicios que realiza este doctor.
                                        </p>
                                    </div>
                                    <div className="grid gap-2 max-h-60 overflow-y-auto p-1">
                                        {services.length > 0 ? services.map(service => (
                                            <div key={service.id} className="flex items-center space-x-2">
                                                <Checkbox
                                                    id={`${staff.id}-${service.id}`}
                                                    checked={staff.staffInfo?.specialties?.includes(service.name)}
                                                    onCheckedChange={(checked) => handleSpecialtyCheckboxChange(staff.id, service.name, !!checked)}
                                                />
                                                <label
                                                    htmlFor={`${staff.id}-${service.id}`}
                                                    className="text-sm font-normal leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                                                >
                                                    {service.name}
                                                </label>
                                            </div>
                                        )) : <p className="text-xs text-muted-foreground text-center">No hay servicios definidos.</p>}
                                    </div>
                                </div>
                            </PopoverContent>
                        </Popover>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex justify-end">
          <Button onClick={handleSaveChanges} disabled={isSaving || isLoading || !staffList.some(s => s.isModified)}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Guardar Cambios
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
