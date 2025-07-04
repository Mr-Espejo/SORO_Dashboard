"use client";

import React, { useState, useTransition, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { getChatbotResponse } from '@/ai/flows/chatbot-flow';
import type { ChatbotInput, ChatbotResponse } from '@/types/ai';
import { saveKnowledgeBaseAction } from '@/app/actions/knowledgeBaseActions';
import { Loader2, Wand2, BookOpen, Lightbulb, Save, Bot } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { useAuth } from '@/contexts/AuthContext';
import { getKnowledgeBase as getKnowledgeBaseService } from '@/services/firestoreService';

const initialKnowledgeBaseText = `
- El horario de nuestra clínica es de lunes a viernes, de 9 AM a 6 PM. Cerramos los fines de semana.
- Aceptamos los planes de seguro Delta Dental, MetLife y Cigna.
- Para emergencias fuera del horario de atención, llame al 911 o diríjase a la sala de emergencias más cercana.
- Las citas estándar de revisión y limpieza suelen durar aproximadamente 1 hora.
- Los pacientes nuevos deben llegar 15 minutos antes para completar el papeleo.
- Ofrecemos servicios de blanqueamiento dental, Invisalign e implantes dentales.
- Hay estacionamiento disponible detrás del edificio de la clínica.
`.trim();

export default function ChatbotManagerPage() {
  const { user } = useAuth();
  const [knowledgeBase, setKnowledgeBase] = useState<string>("");
  const [isLoadingKB, setIsLoadingKB] = useState<boolean>(true);
  const [question, setQuestion] = useState<string>("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAiPending, startAiTransition] = useTransition();
  const [isSavePending, startSaveTransition] = useTransition();
  const { toast } = useToast();

  useEffect(() => {
    async function fetchKnowledgeBase() {
      if (user && user.uid) {
        setIsLoadingKB(true);
        try {
          const kbData = await getKnowledgeBaseService(user.uid);
          if (kbData && kbData.content) {
            setKnowledgeBase(kbData.content);
          } else {
            setKnowledgeBase(initialKnowledgeBaseText);
            toast({
              title: "Base de Conocimientos Inicial",
              description: "Se ha cargado una base de conocimientos de ejemplo. Edítala y guárdala.",
              variant: "default",
            });
          }
        } catch (e) {
          console.error("Error al cargar la base de conocimientos:", e);
          setKnowledgeBase(initialKnowledgeBaseText);
          toast({
            title: "Error de Carga",
            description: "No se pudo cargar la base de conocimientos. Se usará el texto inicial.",
            variant: "destructive",
          });
        } finally {
          setIsLoadingKB(false);
        }
      } else if (!user) {
        setKnowledgeBase(initialKnowledgeBaseText);
        setIsLoadingKB(false);
      }
    }
    fetchKnowledgeBase();
  }, [user, toast]);

  const handleGetAnswer = async () => {
    if (!user || !user.uid) {
      toast({ title: "Error de autenticación", description: "Debes iniciar sesión para probar la IA.", variant: "destructive" });
      return;
    }
    if (!question.trim()) {
      setError("Por favor, ingrese una pregunta o un saludo.");
      return;
    }

    setError(null);
    setAnswer(null);

    startAiTransition(async () => {
      try {
        const input: ChatbotInput = {
          question,
          clinicId: user.uid,
          // En una conversación real, pasaríamos el historial
          // conversationHistory: [], 
        };
        const result: ChatbotResponse = await getChatbotResponse(input);
        setAnswer(result.answer);
      } catch (e) {
        console.error("Error al obtener respuesta:", e);
        setError("No se pudo obtener una respuesta. Por favor, inténtelo de nuevo.");
        toast({
          title: "Error de IA",
          description: "No se pudo obtener la respuesta de la IA.",
          variant: "destructive",
        });
      }
    });
  };

  const handleSaveKnowledgeBase = () => {
    if (!user || !user.uid) {
      toast({ title: "Error", description: "Debes iniciar sesión para guardar.", variant: "destructive" });
      return;
    }
    if (!knowledgeBase.trim()) {
      toast({ title: "Error", description: "La base de conocimientos no puede estar vacía.", variant: "destructive" });
      return;
    }

    startSaveTransition(async () => {
      const result = await saveKnowledgeBaseAction({ content: knowledgeBase }, user.uid);
      if (result.success) {
        toast({
          title: "Éxito",
          description: result.message || "Base de Conocimientos actualizada.",
        });
      } else {
        toast({
          title: "Error al Guardar",
          description: result.error || "No se pudo guardar la base de conocimientos.",
          variant: "destructive",
        });
      }
    });
  };

  if (isLoadingKB && user) {
     return (
        <div className="flex items-center justify-center space-x-2 h-60">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p>Cargando base de conocimientos...</p>
        </div>
      );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Configuración y Prueba del Chatbot</h2>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><BookOpen className="mr-2 h-6 w-6 text-primary" /> Base de Conocimientos de la Clínica</CardTitle>
          <CardDescription>
            La IA usará esta información para responder preguntas específicas de tu clínica.
            Guarda los cambios antes de probar el bot.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Ingrese aquí la información de FAQ de su clínica..."
            value={knowledgeBase}
            onChange={(e) => setKnowledgeBase(e.target.value)}
            rows={10}
            className="min-h-[200px] bg-card/50"
            disabled={isSavePending || !user}
          />
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveKnowledgeBase} disabled={isSavePending || !user || isLoadingKB}>
            {isSavePending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            Guardar Base de Conocimientos
          </Button>
        </CardFooter>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bot className="mr-2 h-6 w-6 text-primary" /> Probar el Chatbot</CardTitle>
          <CardDescription>
            Simula una conversación con el bot. Usará la última base de conocimientos guardada.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="question">Mensaje del Paciente</Label>
            <Input
              id="question"
              type="text"
              placeholder="Ej: Hola, ¿qué tal? o ¿Cuál es su horario?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="bg-card/50"
              disabled={isAiPending || !user}
            />
          </div>
          <Button onClick={handleGetAnswer} disabled={isAiPending || !question.trim() || !user || isLoadingKB} className="w-full md:w-auto">
            {isAiPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Lightbulb className="mr-2 h-4 w-4" />
            )}
            Obtener Respuesta
          </Button>
        </CardContent>
      </Card>

      {isAiPending && (
        <Alert>
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <AlertTitle>Generando Respuesta...</AlertTitle>
          <AlertDescription>
            La IA está procesando tu mensaje. Por favor espere un momento.
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {answer && (
        <Card className="shadow-lg bg-primary/10 border-primary">
          <CardHeader>
            <CardTitle className="text-primary">Respuesta del Chatbot</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground">{answer}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
