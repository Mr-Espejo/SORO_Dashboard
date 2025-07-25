
"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getStaffAction, updateStaffInfoAction } from '@/app/actions/userActions';
import type { UserProfileClient } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Loader2, ArrowLeft, Users, Save, ShieldCheck } from 'lucide-react';

type StaffMember = UserProfileClient & {
  isModified?: boolean;
};

export default function StaffManagementPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const fetchStaff = React.useCallback(async (uid: string) => {
    setIsLoading(true);
    try {
      const staffResult = await getStaffAction(uid);

      if (staffResult.success && staffResult.staff) {
        setStaffList(staffResult.staff.map(s => ({ ...s, isModified: false })));
      } else {
        toast({ title: "Error al cargar personal", description: staffResult.error, variant: "destructive" });
      }
    } catch (error) {
       toast({ title: "Error", description: "Ocurrió un error al cargar los datos.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (user?.uid) {
      fetchStaff(user.uid);
    }
  }, [user, fetchStaff]);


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


  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <Users className="mr-3 h-7 w-7 text-primary" /> Gestión de Personal del Panel
        </h2>
        <Button variant="outline" asChild>
          <Link href="/dashboard/settings">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Configuración
          </Link>
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Miembros de la Clínica</CardTitle>
          <CardDescription>
            Usuarios que tienen acceso a este panel de control. Aquí puedes designar sus roles. 
            Para añadir nuevos doctores para el bot (sin acceso al panel), ve a "Gestionar Doctores del Bot".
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
