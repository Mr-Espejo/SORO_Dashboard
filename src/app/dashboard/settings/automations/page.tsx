
"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Save, ArrowLeft, Bell, Star, AlertCircle } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';

export default function AutomationsPage() {
  const [isSaving, setIsSaving] = useState(false);
  
  // Placeholder state
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reviewEnabled, setReviewEnabled] = useState(false);
  const [reminderTemplate, setReminderTemplate] = useState("¡Hola, {paciente}! Te recordamos tu cita para {servicio} mañana a las {hora}. ¡Te esperamos!");
  const [reviewTemplate, setReviewTemplate] = useState("¡Hola, {paciente}! Gracias por tu visita. ¿Podrías dejarnos una reseña en Google? Significaría mucho para nosotros: {enlace_reseña}");
  const [reviewLink, setReviewLink] = useState("");

  const handleSave = () => {
    setIsSaving(true);
    // Simulate saving
    setTimeout(() => {
      setIsSaving(false);
      // Here you would call a server action
    }, 1500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          Gestionar Automatizaciones
        </h2>
        <Button variant="outline" asChild>
          <Link href="/dashboard/settings">
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Configuración
          </Link>
        </Button>
      </div>

      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertTitle>Funcionalidad en Desarrollo</AlertTitle>
        <AlertDescription>
          Esta sección es una vista previa. La lógica para el envío automático de mensajes se implementará en los siguientes pasos.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 text-primary" /> Recordatorio de Cita (24h antes)</CardTitle>
          <CardDescription>
            Activa esta opción para enviar un recordatorio automático a los pacientes 24 horas antes de su cita.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Switch id="reminder-switch" checked={reminderEnabled} onCheckedChange={setReminderEnabled} disabled={isSaving} />
            <Label htmlFor="reminder-switch">
              {reminderEnabled ? "Recordatorios Activados" : "Recordatorios Desactivados"}
            </Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="reminder-template">Plantilla del Mensaje de Recordatorio</Label>
            <Textarea
              id="reminder-template"
              value={reminderTemplate}
              onChange={(e) => setReminderTemplate(e.target.value)}
              rows={4}
              disabled={isSaving || !reminderEnabled}
            />
            <p className="text-xs text-muted-foreground">
              Variables disponibles: {`{paciente}, {servicio}, {fecha}, {hora}, {doctor}`}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center"><Star className="mr-2 text-primary" /> Solicitud de Reseña (24h después)</CardTitle>
          <CardDescription>
            Pide a tus pacientes que dejen una reseña en Google 24 horas después de haber completado su cita.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center space-x-2">
            <Switch id="review-switch" checked={reviewEnabled} onCheckedChange={setReviewEnabled} disabled={isSaving} />
            <Label htmlFor="review-switch">
              {reviewEnabled ? "Solicitudes Activadas" : "Solicitudes Desactivadas"}
            </Label>
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-link">Enlace para Reseñas de Google</Label>
            <Input
              id="review-link"
              placeholder="Pega aquí tu enlace de Google Reviews"
              value={reviewLink}
              onChange={(e) => setReviewLink(e.target.value)}
              disabled={isSaving || !reviewEnabled}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-template">Plantilla del Mensaje de Solicitud</Label>
            <Textarea
              id="review-template"
              value={reviewTemplate}
              onChange={(e) => setReviewTemplate(e.target.value)}
              rows={4}
              disabled={isSaving || !reviewEnabled}
            />
            <p className="text-xs text-muted-foreground">
              Variables disponibles: {`{paciente}, {enlace_reseña}`}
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
