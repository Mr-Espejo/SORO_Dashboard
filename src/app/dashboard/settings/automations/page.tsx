
"use client";

import React, { useState, useEffect, useTransition } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, ArrowLeft, Bell, Star, Sparkles } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getMessageTemplatesAction, saveMessageTemplateAction } from '@/app/actions/messageTemplateActions';
import { updateClinicProfileInfoAction } from '@/app/actions/userActions';
import type { MessageTemplateType, AutomationsConfig } from '@/types/firestore';

type TemplateState = {
  [key in 'reminder' | 'review']?: string;
};

export default function AutomationsPage() {
  const { user, userProfile, loading: authLoading } = useAuth();
  const { toast } = useToast();
  
  const [templates, setTemplates] = useState<TemplateState>({});
  const [automationsConfig, setAutomationsConfig] = useState<AutomationsConfig>({
    remindersEnabled: false,
    reviewsEnabled: false,
    googleReviewLink: '',
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, startSavingTransition] = useTransition();

  const clinicName = userProfile?.clinicProfile?.name || "tu clínica";

  const templateInfo: Record<'reminder' | 'review', { title: string; description: string; placeholder: string; }> = {
    reminder: {
      title: "Recordatorio de Cita (24h antes)",
      description: "Envía un recordatorio automático a los pacientes 24 horas antes de su cita.",
      placeholder: `¡Hola, {paciente}! Te recordamos tu cita para {servicio} mañana a las {hora} con {doctor} en ${clinicName}. ¡No faltes!`
    },
    review: {
      title: "Solicitud de Reseña (24h después)",
      description: "Pide a tus pacientes que dejen una reseña en Google 24 horas después de haber completado su cita.",
      placeholder: `¡Hola, {paciente}! Gracias por tu visita a ${clinicName}. ¿Podrías dejarnos una reseña en Google? Significaría mucho para nosotros: {enlace_reseña}`
    }
  };

  useEffect(() => {
    async function fetchData() {
      if (!user?.uid) return;
      
      setIsLoading(true);
      // Fetch templates
      const templatesResult = await getMessageTemplatesAction(user.uid);
      const initialTemplates: TemplateState = {};
      if (templatesResult.success && templatesResult.templates) {
        initialTemplates.reminder = templatesResult.templates.find(t => t.type === 'reminder')?.content || templateInfo.reminder.placeholder;
        initialTemplates.review = templatesResult.templates.find(t => t.type === 'review')?.content || templateInfo.review.placeholder;
      } else {
        initialTemplates.reminder = templateInfo.reminder.placeholder;
        initialTemplates.review = templateInfo.review.placeholder;
      }
      setTemplates(initialTemplates);

      // Fetch automations config from userProfile
      if (userProfile?.clinicProfile?.automations) {
        setAutomationsConfig(userProfile.clinicProfile.automations);
      }
      setIsLoading(false);
    }

    if(user && userProfile) {
        fetchData();
    }
  }, [user, userProfile, clinicName]); // Rerun when userProfile is available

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
      // Save templates
      const reminderContent = templates.reminder;
      const reviewContent = templates.review;
      if(reminderContent) await saveMessageTemplateAction({ type: 'reminder', content: reminderContent }, user.uid);
      if(reviewContent) await saveMessageTemplateAction({ type: 'review', content: reviewContent }, user.uid);

      // Save automations config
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
          <AlertTitle>Configura tus Mensajes Automáticos</AlertTitle>
          <AlertDescription>
              Activa y personaliza los mensajes de recordatorio de citas y solicitud de reseñas. El sistema buscará citas para procesar cada día a las 9 AM.
          </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 text-primary" /> {templateInfo.reminder.title}</CardTitle>
          <CardDescription>{templateInfo.reminder.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Switch id="reminder-switch" checked={automationsConfig.remindersEnabled} onCheckedChange={(c) => setAutomationsConfig(p => ({...p, remindersEnabled: c}))} disabled={isSaving} />
            <Label htmlFor="reminder-switch">
              {automationsConfig.remindersEnabled ? "Recordatorios Activados" : "Recordatorios Desactivados"}
            </Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reminder-template">Plantilla del Mensaje de Recordatorio</Label>
            <Textarea
              id="reminder-template"
              value={templates.reminder || ''}
              onChange={(e) => setTemplates(p => ({...p, reminder: e.target.value}))}
              rows={4}
              disabled={isSaving || !automationsConfig.remindersEnabled}
            />
            <p className="text-xs text-muted-foreground">
              Variables disponibles: {`{paciente}, {servicio}, {fecha}, {hora}, {doctor}`}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center"><Star className="mr-2 text-primary" /> {templateInfo.review.title}</CardTitle>
          <CardDescription>{templateInfo.review.description}</CardDescription>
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
          <div className="space-y-2">
            <Label htmlFor="review-template">Plantilla del Mensaje de Solicitud</Label>
            <Textarea
              id="review-template"
              value={templates.review || ''}
              onChange={(e) => setTemplates(p => ({...p, review: e.target.value}))}
              rows={4}
              disabled={isSaving || !automationsConfig.reviewsEnabled}
            />
            <p className="text-xs text-muted-foreground">
              Variables disponibles: {`{paciente}, {clinica}, {enlace_reseña}`}
            </p>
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
