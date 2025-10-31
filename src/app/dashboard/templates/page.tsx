
"use client";

import React, { useState, useEffect, useTransition } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { getMessageTemplatesAction, saveMessageTemplateAction } from '@/app/actions/messageTemplateActions';
import { Loader2, Save, Bot, BookOpen, MessageSquare, CalendarCheck, Star, Sparkles, ListChecks } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/contexts/AuthContext';
import { getKnowledgeBase as getKnowledgeBaseService } from '@/services/firestoreService';
import { saveKnowledgeBaseAction } from '@/app/actions/knowledgeBaseActions';
import type { MessageTemplateType } from '@/types/firestore';

type TemplateState = {
  [key in MessageTemplateType]?: string;
};

export default function TemplatesPage() {
  const { user, userProfile } = useAuth();
  const { toast } = useToast();
  
  const [knowledgeBase, setKnowledgeBase] = useState<string>("");
  const [templates, setTemplates] = useState<TemplateState>({});
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingKB, startSaveKBTransition] = useTransition();
  const [isSavingTemplate, setIsSavingTemplate] = useState<MessageTemplateType | null>(null);

  const clinicName = userProfile?.clinicProfile?.name || "tu clínica";

  const templateInfo: Record<MessageTemplateType, { title: string; description: string; icon: React.ReactNode; placeholder: string; }> = {
    greeting: {
      title: "Mensaje de Saludo",
      description: "El primer mensaje que el bot envía cuando un nuevo usuario inicia una conversación.",
      icon: <Sparkles className="h-6 w-6 text-primary" />,
      placeholder: `¡Hola, {paciente}! Soy SORO™, tu asistente virtual de ${clinicName}. ¿Cómo puedo ayudarte hoy? (Puedes pedirme agendar una cita o preguntar sobre nuestros servicios).`
    },
    confirmation: {
      title: "Confirmación de Cita",
      description: "Se envía inmediatamente después de que una cita es agendada exitosamente por el bot.",
      icon: <CalendarCheck className="h-6 w-6 text-primary" />,
      placeholder: `¡Listo, {paciente}! Tu cita para {servicio} en ${clinicName} ha sido agendada con {doctor} el {fecha} a las {hora}. ¡Te esperamos!`
    },
    reminder: {
      title: "Recordatorio de Cita",
      description: "Mensaje enviado 24 horas antes de la cita programada.",
      icon: <MessageSquare className="h-6 w-6 text-primary" />,
      placeholder: `¡Hola, {paciente}! Te recordamos tu cita para {servicio} en ${clinicName} mañana a las {hora} con {doctor}. ¡No faltes!`
    },
    review: {
      title: "Solicitud de Reseña",
      description: "Se envía 24 horas después de una cita completada para solicitar una reseña.",
      icon: <Star className="h-6 w-6 text-primary" />,
      placeholder: `¡Hola, {paciente}! Esperamos que tu visita a ${clinicName} haya sido excelente. ¿Podrías dejarnos una reseña en este enlace? {enlace_reseña}. ¡Gracias!`
    },
    waiting_list: {
        title: "Notificación de Lista de Espera",
        description: "Mensaje para notificar a pacientes en espera que se han liberado cupos.",
        icon: <ListChecks className="h-6 w-6 text-primary" />,
        placeholder: `¡Hola, {paciente}! Te informamos que hemos liberado nuevos espacios en nuestra agenda. Puedes agendar tu cita para continuar tu tratamiento directamente aquí: {enlace_agendamiento}. ¡No dejes pasar la oportunidad!`
    }
  };


  // Fetch all data on component mount
  useEffect(() => {
    async function fetchData() {
      if (!user?.uid) return;
      setIsLoading(true);
      try {
        const [kbResult, templatesResult] = await Promise.all([
          getKnowledgeBaseService(user.uid),
          getMessageTemplatesAction(user.uid)
        ]);

        if (kbResult?.content) {
          setKnowledgeBase(kbResult.content);
        } else {
          setKnowledgeBase(`- El horario de nuestra clínica es de lunes a viernes, de 9 AM a 6 PM.\n- Aceptamos los planes de seguro Delta Dental, MetLife y Cigna.`);
        }

        const initialTemplates: TemplateState = {};
        const allTemplateTypes = Object.keys(templateInfo) as MessageTemplateType[];

        if (templatesResult.success && templatesResult.templates) {
          const fetchedTemplates = templatesResult.templates.reduce((acc, template) => {
            acc[template.type] = template.content;
            return acc;
          }, {} as TemplateState);

          allTemplateTypes.forEach(type => {
            initialTemplates[type] = fetchedTemplates[type] || templateInfo[type].placeholder;
          });
        } else {
          allTemplateTypes.forEach(type => {
            initialTemplates[type] = templateInfo[type].placeholder;
          });
        }
        setTemplates(initialTemplates);

      } catch (e) {
        console.error("Error al cargar datos:", e);
        toast({ title: "Error de Carga", description: "No se pudieron cargar las plantillas o la base de conocimientos.", variant: "destructive" });
      } finally {
        setIsLoading(false);
      }
    }
    fetchData();
  }, [user, toast, clinicName]); // Add clinicName to dependencies

  const handleTemplateChange = (type: MessageTemplateType, content: string) => {
    setTemplates(prev => ({ ...prev, [type]: content }));
  };

  const handleSaveTemplate = async (type: MessageTemplateType) => {
    if (!user?.uid) return;
    const content = templates[type];
    if (typeof content !== 'string') return;
    
    setIsSavingTemplate(type);
    const result = await saveMessageTemplateAction({ type, content }, user.uid);
    if (result.success) {
      toast({ title: "Éxito", description: `Plantilla de "${templateInfo[type].title}" guardada.` });
    } else {
      toast({ title: "Error al Guardar", description: result.error, variant: "destructive" });
    }
    setIsSavingTemplate(null);
  };
  
  const handleSaveKnowledgeBase = () => {
    if (!user || !user.uid) {
      toast({ title: "Error", description: "Debes iniciar sesión para guardar.", variant: "destructive" });
      return;
    }
    startSaveKBTransition(async () => {
      const result = await saveKnowledgeBaseAction({ content: knowledgeBase }, user.uid);
      if (result.success) {
        toast({ title: "Éxito", description: "Base de Conocimientos actualizada." });
      } else {
        toast({ title: "Error al Guardar", description: result.error, variant: "destructive" });
      }
    });
  };

  if (isLoading) {
     return (
        <div className="flex items-center justify-center h-60">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p>Cargando editor de mensajes...</p>
        </div>
      );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold font-headline">Editor de Mensajes del Bot</h2>
      
        <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><BookOpen className="mr-2 h-6 w-6 text-primary" /> Base de Conocimientos de la Clínica</CardTitle>
          <CardDescription>
            La IA usará esta información para responder preguntas generales de tus pacientes (FAQs).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Ingrese aquí la información de FAQ de su clínica..."
            value={knowledgeBase}
            onChange={(e) => setKnowledgeBase(e.target.value)}
            rows={10}
            className="min-h-[200px] bg-card/50"
            disabled={isSavingKB}
          />
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveKnowledgeBase} disabled={isSavingKB}>
            {isSavingKB ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Guardar Base de Conocimientos
          </Button>
        </CardFooter>
      </Card>

      <div className="grid md:grid-cols-2 gap-6">
        {(Object.keys(templateInfo) as MessageTemplateType[]).map(type => (
          <Card key={type}>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                {templateInfo[type].icon}
                {templateInfo[type].title}
              </CardTitle>
              <CardDescription>{templateInfo[type].description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder={templateInfo[type].placeholder}
                value={templates[type] || ''}
                onChange={(e) => handleTemplateChange(type, e.target.value)}
                rows={6}
                className="bg-card/50"
                disabled={isSavingTemplate === type}
              />
              <p className="text-xs text-muted-foreground mt-2">
                Variables disponibles: {`{paciente}, {clinica}, {doctor}, {fecha}, {hora}, {servicio}, {enlace_reseña}, {enlace_agendamiento}`}
              </p>
            </CardContent>
            <CardFooter>
              <Button onClick={() => handleSaveTemplate(type)} disabled={isSavingTemplate === type || !templates[type]}>
                {isSavingTemplate === type ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Guardar Plantilla
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
