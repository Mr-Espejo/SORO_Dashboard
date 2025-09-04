
"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, Bot, Settings, BarChart3, QrCode, CheckCircle, XCircle, LinkIcon, Info, Zap } from "lucide-react";
import QRCodeStyling from "qrcode.react";
import Image from "next/image";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  startWhatsappConnectionAction,
  disconnectWhatsappAction,
  getWhatsappConnectionStatusAction,
  resetWhatsappSessionAction, // Importar la nueva acción
} from '@/app/actions/whatsappActions';
import { getTodayChatbotStatsAction } from '@/app/actions/chatbotActions';
import type { WhatsappStatus, ChatbotDailyStatsClient } from '@/types/firestore';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

const POLLING_INTERVAL = 5000; // 5 seconds for status
const STATS_POLLING_INTERVAL = 10000; // 10 seconds for stats

export default function ChatbotPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [status, setStatus] = useState<WhatsappStatus>('LOADING');
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pollingIntervalId, setPollingIntervalId] = useState<NodeJS.Timeout | null>(null);
  
  const [stats, setStats] = useState<ChatbotDailyStatsClient | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const [statsPollingIntervalId, setStatsPollingIntervalId] = useState<NodeJS.Timeout | null>(null);

  const fetchStatus = useCallback(async (showLoadingSpinner = false) => {
    if (!user?.uid) {
      setStatus('DISCONNECTED');
      setPageError("Usuario no autenticado.");
      return;
    }
    if (showLoadingSpinner) setIsLoading(true);

    try {
      const result = await getWhatsappConnectionStatusAction(user.uid);
      
      if (result.success) {
        const newStatus = result.status || 'DISCONNECTED';
        setStatus(newStatus);
        setQrCodeData(result.qrData || null);
        
        const errorMessage = result.sessionClient?.errorMessage || null;
        if (newStatus === 'ERROR' && errorMessage) {
            setPageError(errorMessage);
        } else {
             setPageError(null);
        }
        
        if (newStatus !== 'PENDING_QR_SCAN' && newStatus !== 'LOADING' && pollingIntervalId) {
          clearInterval(pollingIntervalId);
          setPollingIntervalId(null);
        }
      } else {
        setPageError(result.error || "Error al obtener estado de WhatsApp.");
        setStatus('ERROR');
         if (pollingIntervalId) clearInterval(pollingIntervalId);
         setPollingIntervalId(null);
      }
    } catch (err) {
      setPageError("Error de red al obtener estado.");
      setStatus('ERROR');
      if (pollingIntervalId) clearInterval(pollingIntervalId);
      setPollingIntervalId(null);
    } finally {
      if (showLoadingSpinner) setIsLoading(false);
    }
  }, [user?.uid, pollingIntervalId]);

  const fetchStats = useCallback(async (showLoadingSpinner = false) => {
      if (!user?.uid) return;
      if (showLoadingSpinner) setIsLoadingStats(true);

      try {
          const result = await getTodayChatbotStatsAction(user.uid);
          if (result.success) {
              setStats(result.stats || null);
          } else {
              console.error("Failed to load chatbot stats:", result.error);
              setStats(null);
          }
      } catch (err) {
          console.error("Network error fetching stats:", err);
      } finally {
          if (showLoadingSpinner) setIsLoadingStats(false);
      }
  }, [user?.uid]);
  
  // Effect for fetching connection status
  useEffect(() => {
    if(user?.uid) {
      fetchStatus(true);
    }
  }, [user?.uid]);

  useEffect(() => {
    if ((status === 'PENDING_QR_SCAN' || status === 'LOADING') && !pollingIntervalId && user?.uid) {
      const intervalId = setInterval(() => fetchStatus(false), POLLING_INTERVAL);
      setPollingIntervalId(intervalId);
    } else if (status !== 'PENDING_QR_SCAN' && status !== 'LOADING' && pollingIntervalId) {
      clearInterval(pollingIntervalId);
      setPollingIntervalId(null);
    }
    return () => {
      if (pollingIntervalId) clearInterval(pollingIntervalId);
    };
  }, [status, user?.uid, fetchStatus, pollingIntervalId]);

  // Effect for fetching stats
  useEffect(() => {
    if (status === 'CONNECTED' && user?.uid && !statsPollingIntervalId) {
        fetchStats(true); // Fetch immediately on connect
        const intervalId = setInterval(() => fetchStats(false), STATS_POLLING_INTERVAL);
        setStatsPollingIntervalId(intervalId);
    } else if (status !== 'CONNECTED' && statsPollingIntervalId) {
        clearInterval(statsPollingIntervalId);
        setStatsPollingIntervalId(null);
        setStats(null); // Clear stats when disconnected
    }
    return () => {
        if (statsPollingIntervalId) clearInterval(statsPollingIntervalId);
    };
  }, [status, user?.uid, fetchStats, statsPollingIntervalId]);

  const handleConnect = async () => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    setPageError(null);
    setStatus('LOADING');
    try {
      const result = await startWhatsappConnectionAction(user.uid);
      if (result.success) {
        toast({ title: "Comando Enviado", description: result.message });
        await fetchStatus(false); // Immediately fetch status
      } else {
        setPageError(result.error || "No se pudo enviar el comando de inicio.");
        setStatus('ERROR');
        toast({ title: "Error al Conectar", description: result.error, variant: "destructive" });
      }
    } catch (error) {
      setPageError("Error de red al intentar conectar.");
      setStatus('ERROR');
      toast({ title: "Error de Red", description: "No se pudo conectar.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    setPageError(null);
    try {
      const result = await disconnectWhatsappAction(user.uid);
      if (result.success) {
        setStatus('DISCONNECTED');
        setQrCodeData(null);
        toast({ title: "Desconectado", description: "La sesión ha sido terminada." });
      } else {
        setPageError(result.error || "No se pudo desconectar.");
        toast({ title: "Error al Desconectar", description: result.error, variant: "destructive" });
      }
    } catch (error) {
      setPageError("Error de red al intentar desconectar.");
      toast({ title: "Error de Red", description: "No se pudo desconectar.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForceReset = async () => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    setPageError(null);
    try {
      const result = await resetWhatsappSessionAction(user.uid);
      if (result.success) {
        setStatus('DISCONNECTED');
        setQrCodeData(null);
        toast({ title: "Sesión Reseteada", description: "La sesión ha sido limpiada. Puedes intentar conectar de nuevo.", variant: "default" });
      } else {
        setPageError(result.error || "No se pudo resetear la sesión.");
        toast({ title: "Error al Resetear", description: result.error, variant: "destructive" });
        setStatus('ERROR');
      }
    } catch (error) {
      setPageError("Error de red al resetear la sesión.");
      toast({ title: "Error de Red", description: "No se pudo resetear la sesión.", variant: "destructive" });
      setStatus('ERROR');
    } finally {
      setIsLoading(false);
    }
  };
  
  const renderStatusIndicator = () => {
    switch (status) {
      case 'CONNECTED':
        return <><CheckCircle className="h-5 w-5 text-green-500 mr-2" /> Chatbot Activo</>;
      case 'PENDING_QR_SCAN':
        return <><QrCode className="h-5 w-5 text-yellow-500 mr-2 animate-pulse" /> Esperando Escaneo QR</>;
      case 'DISCONNECTED':
        return <><XCircle className="h-5 w-5 text-muted-foreground mr-2" /> Chatbot Desconectado</>;
      case 'LOADING':
        return <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Solicitando conexión...</>;
      case 'ERROR':
        return <><XCircle className="h-5 w-5 text-red-500 mr-2" /> Error de Conexión</>;
      default:
        return <><Info className="h-5 w-5 text-muted-foreground mr-2" /> Desconocido</>;
    }
  };

  const renderStatValue = (value: number | undefined | null) => {
    if (isLoadingStats && stats === null) return <Loader2 className="h-5 w-5 animate-spin" />;
    if (value === undefined || value === null) return <p className="font-semibold text-lg">0</p>;
    return <p className="font-semibold text-lg">{value}</p>;
  };

  return (
    <TooltipProvider>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h2 className="text-2xl font-semibold font-headline">IA Conversacional SORO™</h2>
        </div>

        <Card className="shadow-lg">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="flex items-center"><LinkIcon className="mr-2 h-6 w-6 text-primary" /> Conexión de WhatsApp</CardTitle>
                <CardDescription>Conecta tu número de WhatsApp para activar el chatbot para tu clínica.</CardDescription>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="ghost" size="icon" onClick={handleForceReset} disabled={isLoading}>
                    <Zap className="h-5 w-5 text-yellow-500" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Forzar Reseteo de Sesión</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center p-3 rounded-md bg-muted">
              <p className="font-semibold text-lg">{renderStatusIndicator()}</p>
            </div>

            {pageError && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertTitle>Error de Conexión del Bot</AlertTitle>
                <AlertDescription>
                  {pageError}
                </AlertDescription>
              </Alert>
            )}

            {(status === 'DISCONNECTED' || status === 'ERROR') && (
              <Button onClick={handleConnect} disabled={isLoading || status === 'LOADING'} className="w-full md:w-auto">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bot className="mr-2 h-4 w-4" />}
                Conectar WhatsApp
              </Button>
            )}

            {status === 'PENDING_QR_SCAN' && qrCodeData && (
              <div className="flex flex-col items-center space-y-4 p-4 border rounded-md">
                <h3 className="text-lg font-semibold">Escanea este Código QR</h3>
                <p className="text-sm text-muted-foreground text-center">
                  Abre WhatsApp en tu teléfono, ve a <span className="font-semibold">Ajustes &gt; Dispositivos Vinculados</span> y presiona <span className="font-semibold">"Vincular un dispositivo"</span>.
                </p>
                <div className="p-2 bg-white rounded-md shadow-md inline-block">
                  <QRCodeStyling value={qrCodeData} size={256} level="H" />
                </div>
                <p className="text-xs text-muted-foreground">El chatbot se activará automáticamente una vez escaneado.</p>
                <Button onClick={handleConnect} variant="outline" disabled={isLoading}>
                  {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Regenerar QR
                </Button>
              </div>
            )}
            
            {status === 'CONNECTED' && (
              <Button onClick={handleDisconnect} variant="destructive" disabled={isLoading} className="w-full md:w-auto">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <XCircle className="mr-2 h-4 w-4" />}
                Desconectar WhatsApp
              </Button>
            )}
          </CardContent>
          <CardFooter>
              <p className="text-xs text-muted-foreground">
                  Nota: La conexión es gestionada por un servicio de backend separado. El estado se actualiza periódicamente.
              </p>
          </CardFooter>
        </Card>

        {status === 'CONNECTED' && (
          <Card className="shadow-lg">
              <CardHeader>
              <CardTitle className="flex items-center"><Bot className="mr-2 h-6 w-6 text-primary" /> Resumen del Chatbot</CardTitle>
              <CardDescription>El chatbot está activo y ayudando a los pacientes.</CardDescription>
              </CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                  <div className="space-y-2">
                  <Button className="w-full md:w-auto" disabled>
                      <BarChart3 className="mr-2 h-4 w-4" /> Ver Analíticas (Próximamente)
                  </Button>
                  <Button variant="secondary" className="w-full md:w-auto ml-0 md:ml-2 mt-2 md:mt-0" disabled>
                      Probar Flujo del Chatbot (Próximamente)
                  </Button>
                  </div>
                  <Card className="mt-4 bg-card/30">
                  <CardHeader>
                      <CardTitle className="text-base">Estadísticas Rápidas (Hoy)</CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-2 gap-2 text-sm">
                      <div>
                          <p className="text-muted-foreground">Mensajes Gestionados:</p>
                          {renderStatValue(stats?.messagesHandled)}
                      </div>
                      <div>
                          <p className="text-muted-foreground">Citas Agendadas:</p>
                          {renderStatValue(stats?.appointmentsScheduled)}
                      </div>
                      <div>
                          <p className="text-muted-foreground">FAQs Respondidas:</p>
                          {renderStatValue(stats?.faqsAnswered)}
                      </div>
                      <div>
                          <p className="text-muted-foreground">Escalaciones al Personal:</p>
                          {renderStatValue(stats?.escalations)}
                      </div>
                  </CardContent>
                  </Card>
              </div>
              <div>
                  <Image 
                  src="https://placehold.co/600x450.png" 
                  alt="Vista Previa del Chatbot de WhatsApp" 
                  width={600} 
                  height={450} 
                  className="rounded-lg shadow-md border border-border"
                  data-ai-hint="chatbot telefono"
                  />
                  <p className="text-xs text-muted-foreground text-center mt-2">Representación visual de la interacción del chatbot.</p>
              </div>
              </CardContent>
          </Card>
        )}
      </div>
    </TooltipProvider>
  );
}
