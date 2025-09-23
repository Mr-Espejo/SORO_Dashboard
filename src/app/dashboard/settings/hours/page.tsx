
"use client";

import React, { useEffect } from 'react';
import { useForm, useFieldArray, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { updateClinicHoursAction } from '@/app/actions/userActions';
import type { ClinicHours } from '@/types/firestore';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Loader2, Save, PlusCircle, Trash2, ArrowLeft, Clock } from 'lucide-react';
import Link from 'next/link';

// Zod Schema for validation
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
          <div className="space-y-4">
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
export default function ManageHoursPage() {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();

  const { control, handleSubmit, register, watch, formState: { isSubmitting, errors }, reset } = useForm<ClinicHours>({
    resolver: zodResolver(ClinicHoursSchema),
    defaultValues: defaultHours,
  });

  useEffect(() => {
    if (userProfile?.clinicHours) {
      reset(userProfile.clinicHours);
    } else {
      reset(defaultHours);
    }
  }, [userProfile, reset]);

  const onSubmit = async (data: ClinicHours) => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    const result = await updateClinicHoursAction(data, user.uid);
    if (result.success) {
      toast({ title: "Éxito", description: "Horarios guardados correctamente." });
    } else {
      toast({ title: "Error al Guardar", description: result.error, variant: "destructive" });
    }
  };

  const dayNames: DayName[] = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  return (
    <div className="space-y-6">
       <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-semibold font-headline flex items-center">
                <Clock className="mr-3 h-7 w-7 text-primary" /> Gestionar Horarios de la Clínica
            </h2>
            <Button variant="outline" asChild>
                <Link href="/dashboard/settings">
                    <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Configuración
                </Link>
            </Button>
        </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          <CardHeader>
            <CardTitle>Horas de Operación</CardTitle>
            <CardDescription>Define los días y horas en que tu clínica está abierta.</CardDescription>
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
