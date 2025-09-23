
"use client";

import React, { useEffect, use } from 'react';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getDoctorAction, updateDoctorHoursAction } from '@/app/actions/doctorActions';
import type { ClinicHours, DoctorClient } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Loader2, Save, PlusCircle, Trash2, ArrowLeft, Clock } from 'lucide-react';
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';

// Zod Schema for validation - can be shared or defined here
const TimeSlotSchema = z.object({
  start: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Formato de hora inválido (HH:mm)."),
  end: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Formato de hora inválido (HH:mm)."),
}).refine(data => data.start < data.end, {
  message: "La hora de fin debe ser posterior a la de inicio.",
  path: ['end'],
});

const DaySchema = z.object({
  active: z.boolean(),
  slots: z.array(TimeSlotSchema),
});

const ClinicHoursSchema = z.object({
  monday: DaySchema,
  tuesday: DaySchema,
  wednesday: DaySchema,
  thursday: DaySchema,
  friday: DaySchema,
  saturday: DaySchema,
  sunday: DaySchema,
});

const defaultHours: ClinicHours = {
  monday: { active: true, slots: [{ start: '09:00', end: '18:00' }] },
  tuesday: { active: true, slots: [{ start: '09:00', end: '18:00' }] },
  wednesday: { active: true, slots: [{ start: '09:00', end: '18:00' }] },
  thursday: { active: true, slots: [{ start: '09:00', end: '18:00' }] },
  friday: { active: true, slots: [{ start: '09:00', end: '18:00' }] },
  saturday: { active: false, slots: [] },
  sunday: { active: false, slots: [] },
};

type DayName = keyof ClinicHours;

// --- DayEditor Component ---
function DayEditor({ dayName, control, register, watch }: { dayName: DayName, control: any, register: any, watch: any }) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `${dayName}.slots`,
  });

  const isActive = watch(`${dayName}.active`);

  return (
    <div className="space-y-4 p-4 border rounded-lg">
      <div className="flex items-center justify-between">
        <Label htmlFor={`${dayName}-active`} className="text-lg font-medium capitalize">{dayName}</Label>
        <Controller
          name={`${dayName}.active`}
          control={control}
          render={({ field }) => (
            <Switch
              id={`${dayName}-active`}
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>
      {isActive && (
        <>
          <Separator />
          <div className="space-y-3">
            {fields.map((item, index) => (
              <div key={item.id} className="flex flex-col sm:flex-row items-center gap-2">
                 <div className="flex w-full items-center gap-2">
                    <Input type="time" {...register(`${dayName}.slots.${index}.start`)} className="w-full" />
                    <span className="text-muted-foreground">-</span>
                    <Input type="time" {...register(`${dayName}.slots.${index}.end`)} className="w-full" />
                 </div>
                <Button type="button" variant="ghost" size="icon" onClick={() => remove(index)} className="w-full sm:w-auto flex-shrink-0">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => append({ start: '09:00', end: '18:00' })}
              className="w-full sm:w-auto"
            >
              <PlusCircle className="mr-2 h-4 w-4" /> Añadir Intervalo
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

// --- Main Page Component ---
export default function EditDoctorHoursPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: doctorId } = use(params);
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [doctor, setDoctor] = React.useState<DoctorClient | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const { control, handleSubmit, register, watch, formState: { isSubmitting }, reset } = useForm<ClinicHours>({
    resolver: zodResolver(ClinicHoursSchema),
    defaultValues: defaultHours,
  });

  React.useEffect(() => {
    async function fetchDoctor() {
        if(!user?.uid || !doctorId) return;
        setIsLoading(true);
        const result = await getDoctorAction(doctorId, user.uid);
        if(result.success && result.doctor) {
            setDoctor(result.doctor);
            reset(result.doctor.workingHours || defaultHours);
        } else {
            setError(result.error || "No se pudo cargar la información del doctor.");
        }
        setIsLoading(false);
    }
    fetchDoctor();
  }, [doctorId, user?.uid, reset]);


  const onSubmit = async (data: ClinicHours) => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    const result = await updateDoctorHoursAction(doctorId, data, user.uid);
    if (result.success) {
      toast({ title: "Éxito", description: `Horarios de ${doctor?.name} guardados correctamente.` });
    } else {
      toast({ title: "Error al Guardar", description: result.error, variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
        <div className="flex items-center justify-center h-64">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="ml-2">Cargando horarios del doctor...</p>
        </div>
    );
  }

  if (error) {
    return (
        <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
            <div className="mt-4">
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/doctors"><ArrowLeft className="mr-2 h-4 w-4" /> Volver</Link>
                </Button>
            </div>
        </Alert>
    );
  }

  const dayNames: DayName[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  return (
    <div className="space-y-6">
       <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-semibold font-headline flex items-center">
                <Clock className="mr-3 h-7 w-7 text-primary" /> Gestionar Horarios de {doctor?.name}
            </h2>
            <Button variant="outline" asChild>
                <Link href="/dashboard/settings/doctors">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Doctores
                </Link>
            </Button>
        </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          <CardHeader>
            <CardTitle>Horas de Operación</CardTitle>
            <CardDescription>Define los días y horas en que este doctor está disponible.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {dayNames.map(day => (
              <DayEditor key={day} dayName={day} control={control} register={register} watch={watch} />
            ))}
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Guardar Horarios
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
