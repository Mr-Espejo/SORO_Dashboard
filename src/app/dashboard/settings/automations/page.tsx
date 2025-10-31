"use client";

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, ArrowLeft, Bell, Star, Sparkles } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { updateClinicProfileInfoAction } from '@/app/actions/userActions';
import type { AutomationsConfig } from '@/types/firestore';

export default function AutomationsPage() {
  const { user, userProfile, loading: authLoading } = useAuth();
  const { toast } = useToast();
  
  const [automationsConfig, setAutomationsConfig] = useState<AutomationsConfig>({
    remindersEnabled: false,
    reviewsEnabled: false,
    googleReviewLink: '',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, startSavingTransition] = useTransition();

  useEffect(() => {
    if (userProfile?.clinicProfile?.automations) {
        setAutomationsConfig(userProfile.clinicProfile.automations);
    }
    setIsLoading(false); // Data is loaded (or not present)
  }, [userProfile]);

  const handleReviewSwitchChange = (checked: boolean) => {
    if (checked && (!automationsConfig.googleReviewLink || automationsConfig.googleReviewLink.trim() === '')) {
      toast({
        title: "Enlace de Reseña Requerido",
        description: "Por favor, añade un enlace de Google Reviews antes de activar esta automatización.",
        variant: "destructive",
      });
      return; // Prevent switch from turning on
    }
    setAutomationsConfig(p => ({...p, reviewsEnabled: checked}));
  };

  const handleSave = () => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    
    startSavingTransition(async () => {
      const result = await updateClinicProfileInfoAction({ automations: automationsConfig }, user.uid);
      
      if(result.success) {
        toast({ title: "Éxito", description: "Configuración de automatizaciones guardada." });
      } else {
        toast({ title: "Error al Guardar", description: result.error, variant: "destructive" });
      }
    });
  };

  if(isLoading || authLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="ml-2">Cargando configuración...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <Sparkles className="mr-3 h-7 w-7 text-primary" /> Gestionar Automatizaciones
        </h2>
        <Button variant="outline" asChild>
          <Link href="/dashboard/settings">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Configuración
          </Link>
        </Button>
      </div>
      
      <Alert>
          <Sparkles className="h-4 w-4" />
          <AlertTitle>Configura tus Envíos Automáticos</AlertTitle>
          <AlertDescription>
              Activa o desactiva el envío de recordatorios de citas y solicitudes de reseñas. El sistema buscará citas para procesar cada día a las 9 AM. Las plantillas de estos mensajes se editan en la sección "Plantillas".
          </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 text-primary" /> Recordatorios de Cita (24h antes)</CardTitle>
          <CardDescription>Envía un recordatorio automático a los pacientes un día antes de su cita.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Switch id="reminder-switch" checked={automationsConfig.remindersEnabled} onCheckedChange={(c) => setAutomationsConfig(p => ({...p, remindersEnabled: c}))} disabled={isSaving} />
            <Label htmlFor="reminder-switch">
              {automationsConfig.remindersEnabled ? "Recordatorios Activados" : "Recordatorios Desactivados"}
            </Label>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center"><Star className="mr-2 text-primary" /> Solicitudes de Reseña (24h después)</CardTitle>
          <CardDescription>Pide a tus pacientes que dejen una reseña 24 horas después de su cita completada.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Switch id="review-switch" checked={automationsConfig.reviewsEnabled} onCheckedChange={handleReviewSwitchChange} disabled={isSaving} />
            <Label htmlFor="review-switch">
              {automationsConfig.reviewsEnabled ? "Solicitudes Activadas" : "Solicitudes Desactivadas"}
            </Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-link">Enlace para Reseñas de Google</Label>
            <Input
              id="review-link"
              placeholder="Pega aquí tu enlace de Google Reviews"
              value={automationsConfig.googleReviewLink || ''}
              onChange={(e) => setAutomationsConfig(p => ({...p, googleReviewLink: e.target.value}))}
              disabled={isSaving}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
          Guardar Cambios
        </Button>
      </div>
    </div>
  );
}
