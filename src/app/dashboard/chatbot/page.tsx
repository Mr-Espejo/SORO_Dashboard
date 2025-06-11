
"use client";

import React, { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, Bot, Settings, BarChart3, QrCode, CheckCircle, XCircle, LinkIcon, Info, Zap } from "lucide-react";
import QRCodeStyling from "qrcode.react"; // Changed from qrcode.react as it provides more styling options.
import Image from "next/image";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  generateWhatsappQrAction,
  disconnectWhatsappAction,
  getWhatsappConnectionStatusAction,
  simulateWhatsappReadyAction, // For testing/prototype
} from '@/app/actions/whatsappActions';
import type { WhatsappStatus } from '@/types/firestore';

const POLLING_INTERVAL = 5000; // 5 seconds

export default function ChatbotPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [status, setStatus] = useState<WhatsappStatus>('LOADING');
  const [qrCodeData, setQrCodeData] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false); // For button actions
  const [pageError, setPageError] = useState<string | null>(null);
  const [pollingIntervalId, setPollingIntervalId] = useState<NodeJS.Timeout | null>(null);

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
        setStatus(result.status || 'DISCONNECTED');
        setQrCodeData(result.qrData || null);
        if (result.status !== 'PENDING_QR_SCAN' && pollingIntervalId) {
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

  useEffect(() => {
    fetchStatus(true); // Initial fetch with page loading indicator
  }, [fetchStatus]); // fetchStatus is memoized with useCallback

  useEffect(() => {
    if (status === 'PENDING_QR_SCAN' && !pollingIntervalId && user?.uid) {
      const intervalId = setInterval(() => fetchStatus(false), POLLING_INTERVAL);
      setPollingIntervalId(intervalId);
    } else if (status !== 'PENDING_QR_SCAN' && pollingIntervalId) {
      clearInterval(pollingIntervalId);
      setPollingIntervalId(null);
    }
    return () => {
      if (pollingIntervalId) clearInterval(pollingIntervalId);
    };
  }, [status, user?.uid, fetchStatus, pollingIntervalId]);


  const handleConnect = async () => {
    if (!user?.uid) {
      toast({ title: "Error", description: "Usuario no autenticado.", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    setPageError(null);
    try {
      const result = await generateWhatsappQrAction(user.uid);
      if (result.success && result.qrData) {
        setQrCodeData(result.qrData);
        setStatus('PENDING_QR_SCAN');
        toast({ title: "Código QR Generado", description: result.message });
      } else {
        setPageError(result.error || "No se pudo generar el código QR.");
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
        toast({ title: "Desconectado", description: result.message });
      } else {
        setPageError(result.error || "No se pudo desconectar.");
        setStatus('ERROR'); // Or keep current status if preferred
        toast({ title: "Error al Desconectar", description: result.error, variant: "destructive" });
      }
    } catch (error) {
      setPageError("Error de red al intentar desconectar.");
      setStatus('ERROR');
      toast({ title: "Error de Red", description: "No se pudo desconectar.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };
  
  // For prototype/testing purposes
  const handleSimulateReady = async () => {
    if (!user?.uid) return;
    setIsLoading(true);
    const result = await simulateWhatsappReadyAction(user.uid);
    if (result.success) {
      toast({ title: "Simulación Exitosa", description: "WhatsApp marcado como conectado." });
      fetchStatus(); // Re-fetch status to update UI
    } else {
      toast({ title: "Error Simulación", description: result.error, variant: "destructive" });
    }
    setIsLoading(false);
  };


  const renderStatusIndicator = () => {
    switch (status) {
      case 'CONNECTED':
        return <><CheckCircle className="h-5 w-5 text-green-500 mr-2" /> Chatbot Activo</>;
      case 'PENDING_QR_SCAN':
        return <><QrCode className="h-5 w-5 text-yellow-500 mr-2 animate-pulse" /> Esperando Escaneo QR</>;
      case 'DISCONNECTED':
        return <><XCircle className="h-5 w-5 text-red-500 mr-2" /> Chatbot Desconectado</>;
      case 'LOADING':
        return <><Loader2 className="h-5 w-5 animate-spin mr-2" /> Cargando estado...</>;
      case 'ERROR':
        return <><XCircle className="h-5 w-5 text-red-500 mr-2" /> Error de Conexión</>;
      default:
        return <><Info className="h-5 w-5 text-muted-foreground mr-2" /> Desconocido</>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">IA Conversacional SORO™</h2>
        {/* <Button variant="outline"> <Settings className="mr-2 h-4 w-4" /> Configurar Chatbot </Button> */}
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><LinkIcon className="mr-2 h-6 w-6 text-primary" /> Conexión de WhatsApp</CardTitle>
          <CardDescription>Conecta tu número de WhatsApp para activar el chatbot para tu clínica.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center p-3 rounded-md bg-muted">
            <p className="font-semibold text-lg">{renderStatusIndicator()}</p>
          </div>

          {pageError && (
            <Alert variant="destructive">
              <XCircle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>{pageError}</AlertDescription>
            </Alert>
          )}

          {status === 'DISCONNECTED' || status === 'ERROR' || status === 'LOADING' && !qrCodeData && (
            <Button onClick={handleConnect} disabled={isLoading || status === 'LOADING'} className="w-full md:w-auto">
              {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bot className="mr-2 h-4 w-4" />}
              Conectar WhatsApp y Generar QR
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
              {/* Button for prototype/testing simulation */}
              <Button onClick={handleSimulateReady} variant="secondary" size="sm" disabled={isLoading} className="mt-2">
                {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />}
                Simular Conexión Exitosa (Test)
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
                Nota: Esta es una integración simulada. En un entorno real, `whatsapp-web.js` manejaría la conexión. 
                El estado se sondea para simular actualizaciones.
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
                <Button className="w-full md:w-auto">
                    <BarChart3 className="mr-2 h-4 w-4" /> Ver Analíticas (Próximamente)
                </Button>
                <Button variant="secondary" className="w-full md:w-auto ml-0 md:ml-2 mt-2 md:mt-0">
                    Probar Flujo del Chatbot (Próximamente)
                </Button>
                </div>
                <Card className="mt-4 bg-card/30">
                <CardHeader>
                    <CardTitle className="text-base">Estadísticas Rápidas (Ejemplo)</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                    <p className="text-muted-foreground">Mensajes Gestionados (24h):</p>
                    <p className="font-semibold text-lg">128</p>
                    </div>
                    <div>
                    <p className="text-muted-foreground">Citas Agendadas (24h):</p>
                    <p className="font-semibold text-lg">7</p>
                    </div>
                    <div>
                    <p className="text-muted-foreground">FAQs Respondidas (24h):</p>
                    <p className="font-semibold text-lg">42</p>
                    </div>
                    <div>
                    <p className="text-muted-foreground">Escalaciones al Personal:</p>
                    <p className="font-semibold text-lg">3</p>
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
  );
}
