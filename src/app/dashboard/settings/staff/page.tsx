
"use client";

import React, { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getStaffAction, updateStaffInfoAction, inviteUserAction, getPendingInvitesAction } from '@/app/actions/userActions';
import type { UserProfileClient, UserInvitationClient, UserRole } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2, ArrowLeft, Users, Save, ShieldCheck, UserPlus, Mail, Clock } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

type StaffMember = UserProfileClient & {
  isModified?: boolean;
};

export default function StaffManagementPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [invitations, setInvitations] = useState<UserInvitationClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('staff');
  const [isInviting, startInviteTransition] = useTransition();

  const fetchStaffAndInvites = React.useCallback(async (uid: string) => {
    setIsLoading(true);
    try {
      const [staffResult, invitesResult] = await Promise.all([
        getStaffAction(uid),
        getPendingInvitesAction(uid)
      ]);

      if (staffResult.success && staffResult.staff) {
        setStaffList(staffResult.staff.map(s => ({ ...s, isModified: false })));
      } else {
        toast({ title: "Error al cargar personal", description: staffResult.error, variant: "destructive" });
      }

      if (invitesResult.success && invitesResult.invitations) {
        setInvitations(invitesResult.invitations);
      } else {
        toast({ title: "Error al cargar invitaciones", description: invitesResult.error, variant: "destructive" });
      }
    } catch (error) {
       toast({ title: "Error", description: "Ocurrió un error al cargar los datos.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.uid) {
      fetchStaffAndInvites(user.uid);
    }
  }, [user, fetchStaffAndInvites]);


  const handleStaffChange = (userId: string, field: 'isDoctor' | 'specialty', value: any) => {
    setStaffList(prevList =>
      prevList.map(staff => {
        if (staff.id === userId) {
          const newStaffInfo = { ...staff.staffInfo, [field]: value };
          if (field === 'isDoctor' && !value) {
            newStaffInfo.specialty = '';
          }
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
            specialty: staff.staffInfo?.specialty || '',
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

  const handleInviteUser = () => {
    if (!user?.uid || !inviteEmail) return;

    startInviteTransition(async () => {
        const result = await inviteUserAction(inviteEmail, inviteRole, user.uid);
        if(result.success) {
            toast({
                title: 'Invitación Enviada',
                description: `${inviteEmail} ha sido invitado a unirse a tu clínica.`,
            });
            setInviteEmail('');
            if (user?.uid) await fetchStaffAndInvites(user.uid);
        } else {
            toast({
                title: 'Error al Invitar',
                description: result.error,
                variant: 'destructive',
            });
        }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <Users className="mr-3 h-7 w-7 text-primary" /> Gestión de Personal
        </h2>
        <Button variant="outline" asChild>
          <Link href="/dashboard/settings">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Configuración
          </Link>
        </Button>
      </div>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><UserPlus className="mr-2 h-6 w-6 text-primary" /> Invitar Nuevo Personal</CardTitle>
          <CardDescription>
            Invita a nuevos miembros a tu clínica. Se les pedirá que inicien sesión con su cuenta de Google.
          </CardDescription>
        </CardHeader>
        <CardContent>
            <div className="flex flex-col sm:flex-row items-end gap-4">
                <div className="w-full sm:flex-grow">
                    <Label htmlFor="inviteEmail">Correo Electrónico</Label>
                    <Input id="inviteEmail" type="email" placeholder="email@ejemplo.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} disabled={isInviting} />
                </div>
                <div className="w-full sm:w-auto">
                    <Label htmlFor="inviteRole">Rol</Label>
                     <Select onValueChange={(value: UserRole) => setInviteRole(value)} defaultValue={inviteRole} disabled={isInviting}>
                      <SelectTrigger id="inviteRole" className="w-full sm:w-[180px]">
                        <SelectValue placeholder="Seleccionar rol" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="staff">Personal</SelectItem>
                        <SelectItem value="admin">Admin</SelectItem>
                      </SelectContent>
                    </Select>
                </div>
                <Button onClick={handleInviteUser} disabled={isInviting || !inviteEmail}>
                    {isInviting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                    Enviar Invitación
                </Button>
            </div>
        </CardContent>
         {invitations.length > 0 && (
            <>
            <Separator className="my-4" />
            <CardContent>
                 <h3 className="text-lg font-medium mb-2">Invitaciones Pendientes</h3>
                 <div className="space-y-2">
                    {invitations.map(invite => (
                        <div key={invite.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-md">
                            <div className="flex items-center gap-2">
                                <Clock className="h-4 w-4 text-muted-foreground"/>
                                <div>
                                    <p className="text-sm font-medium">{invite.email}</p>
                                    <p className="text-xs text-muted-foreground">Rol Asignado: {invite.role}</p>
                                </div>
                            </div>
                            <span className="text-xs text-muted-foreground">Pendiente</span>
                        </div>
                    ))}
                 </div>
            </CardContent>
            </>
         )}
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Miembros de la Clínica</CardTitle>
          <CardDescription>
            Designa qué miembros del personal son doctores y especifica sus especialidades.
            Estos doctores aparecerán como opción en el bot de agendamiento.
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
                        <AvatarFallback>{staff.displayName?.substring(0, 2).toUpperCase() || staff.email.substring(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-semibold">{staff.displayName || staff.email}</p>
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
                      <div className="w-full sm:w-auto">
                        <Label htmlFor={`specialty-${staff.id}`} className="sr-only">Especialidad</Label>
                        <Input
                          id={`specialty-${staff.id}`}
                          placeholder="Especialidad (Ej: Ortodoncia)"
                          value={staff.staffInfo?.specialty || ''}
                          onChange={(e) => handleStaffChange(staff.id, 'specialty', e.target.value)}
                          disabled={!staff.staffInfo?.isDoctor || isSaving}
                          className="w-full sm:w-64"
                        />
                      </div>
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
