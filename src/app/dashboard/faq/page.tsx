
"use client";

import React, { useState, useTransition, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { answerFAQ, type AnswerFAQInput, type AnswerFAQOutput } from '@/ai/flows/answer-faq';
import { saveKnowledgeBaseAction } from '@/app/actions/knowledgeBaseActions';
import { createFaqAction, type FaqCreateInput } from '@/app/actions/faqActions'; // Import new action
import { Loader2, Wand2, BookOpen, Lightbulb, Save, PlusCircle } from 'lucide-react';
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

export default function FaqHandlerPage() {
  const { user } = useAuth(); // userProfile no es necesario aquí directamente si usamos user.uid
  const [knowledgeBase, setKnowledgeBase] = useState<string>("");
  const [isLoadingKB, setIsLoadingKB] = useState<boolean>(true);
  const [question, setQuestion] = useState<string>("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isAiPending, startAiTransition] = useTransition();
  const [isSavePending, startSaveTransition] = useTransition();
  const [isSavingFaq, startSavingFaqTransition] = useTransition(); // New state for saving FAQ
  const { toast } = useToast();

  useEffect(() => {
    async function fetchKnowledgeBase() {
      if (user && user.uid) {
        setIsLoadingKB(true);
        const clinicIdForKB = user.uid; 
        try {
          const kbData = await getKnowledgeBaseService(clinicIdForKB);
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
    if (!question.trim()) {
      setError("Por favor, ingrese una pregunta.");
      return;
    }
    if (!knowledgeBase.trim()) {
      setError("La base de conocimientos no puede estar vacía.");
      return;
    }

    setError(null);
    setAnswer(null);

    startAiTransition(async () => {
      try {
        const input: AnswerFAQInput = {
          question,
          knowledgeBase,
        };
        const result: AnswerFAQOutput = await answerFAQ(input);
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

  const handleSaveFaq = () => {
    if (!user || !user.uid) {
      toast({ title: "Error de Autenticación", description: "Debes iniciar sesión para guardar una FAQ.", variant: "destructive" });
      return;
    }
    if (!question.trim() || !answer) {
      toast({ title: "Error de Datos", description: "Se necesita una pregunta y una respuesta generada para guardar la FAQ.", variant: "destructive" });
      return;
    }

    startSavingFaqTransition(async () => {
      const faqInput: FaqCreateInput = {
        question: question,
        answer: answer,
      };
      const result = await createFaqAction(faqInput, user.uid);
      if (result.success) {
        toast({
          title: "FAQ Guardada",
          description: result.message || "La pregunta y respuesta han sido guardadas como FAQ.",
        });
        // Optionally clear question/answer or disable button further
        // setQuestion(""); 
        // setAnswer(null);
      } else {
        toast({
          title: "Error al Guardar FAQ",
          description: result.error || "No se pudo guardar la FAQ.",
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
        <h2 className="text-2xl font-semibold font-headline">Gestor de FAQ</h2>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><BookOpen className="mr-2 h-6 w-6 text-primary" /> Base de Conocimientos de la Clínica</CardTitle>
          <CardDescription>
            Actualice esta base de conocimientos con la información que sus pacientes preguntan con frecuencia.
            La IA usará esto para responder preguntas.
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
          <CardTitle className="flex items-center"><Wand2 className="mr-2 h-6 w-6 text-primary" /> Preguntar a la IA</CardTitle>
          <CardDescription>
            Pruebe el gestor de FAQ haciendo una pregunta basada en la base de conocimientos anterior.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="question">Pregunta del Paciente</Label>
            <Input
              id="question"
              type="text"
              placeholder="Ej: ¿Cuál es su horario de atención?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="bg-card/50"
              disabled={isAiPending || !user}
            />
          </div>
          <Button onClick={handleGetAnswer} disabled={isAiPending || !knowledgeBase.trim() || !user || isLoadingKB} className="w-full md:w-auto">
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
            La IA está procesando su pregunta. Por favor espere un momento.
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
            <CardTitle className="text-primary">Respuesta Generada por IA</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground">{answer}</p>
          </CardContent>
          <CardFooter>
            <Button onClick={handleSaveFaq} disabled={isSavingFaq || !user}>
              {isSavingFaq ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlusCircle className="mr-2 h-4 w-4" />}
              Guardar como FAQ
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}
