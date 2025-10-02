
"use client";

import React, { useEffect, useState, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Loader2, MessageSquare, Send, RefreshCw, User, Clock, AlertCircle, Phone, Info } from "lucide-react";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getPendingConversationsAction, sendManualReplyAction } from '@/app/actions/conversationActions';
import type { BotConversationClient } from '@/types/firestore';
import { format, formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';
import { cn } from '@/lib/utils';

function ConversationCard({ conversation, onReplySent }: { conversation: BotConversationClient, onReplySent: () => void }) {
    const { user } = useAuth();
    const { toast } = useToast();
    const [reply, setReply] = useState('');
    const [isSending, setIsSending] = useState(false);
    const chatContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    }, [conversation.history]);

    const handleSendReply = async () => {
        if (!user?.uid || !reply.trim()) return;
        
        setIsSending(true);
        try {
            const result = await sendManualReplyAction({
                userPhone: conversation.userPhone,
                message: reply,
                patientId: conversation.patientId, 
                patientName: conversation.patientName,
            }, user.uid);
            
            if (result.success) {
                toast({ title: "Respuesta enviada", description: "El mensaje ha sido enviado al paciente." });
                setReply('');
                onReplySent(); 
            } else {
                toast({ title: "Error al enviar", description: result.error, variant: "destructive" });
            }
        } catch (e) {
            toast({ title: "Error de red", description: "No se pudo enviar la respuesta.", variant: "destructive" });
        } finally {
            setIsSending(false);
        }
    };
    
    const stateLabels: Record<string, string> = {
        awaiting_agent: "Esperando Agente",
        agent_chat: "Chat con Agente",
        awaiting_service_choice: "Esperando Servicio",
        awaiting_doctor_choice: "Esperando Doctor",
        awaiting_day_choice: "Esperando Día",
        awaiting_time_slot_choice: "Esperando Horario",
        awaiting_final_confirmation: "Esperando Confirmación",
        awaiting_service_follow_up: "Siguiendo Consulta",
        idle: "Inactivo"
    };

    return (
        <Card className="shadow-md flex flex-col h-full">
            <CardHeader>
                <div className="flex justify-between items-center">
                    <CardTitle className="text-lg flex items-center gap-2"><User /> {conversation.patientName}</CardTitle>
                    <span className="text-xs font-semibold px-2 py-1 rounded-full bg-yellow-100 text-yellow-800">
                        {stateLabels[conversation.state] || 'Pendiente'}
                    </span>
                </div>
                 <CardDescription className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 pt-1">
                    <span className="flex items-center gap-2"><Phone className="h-4 w-4" /> {conversation.userPhone}</span>
                    <span className="flex items-center gap-2"><Clock className="h-4 w-4" /> Últ. msg: {formatDistanceToNow(new Date(conversation.lastMessageTimestamp), { locale: es, addSuffix: true })}</span>
                </CardDescription>
            </CardHeader>
            <CardContent ref={chatContainerRef} className="flex-grow space-y-3 overflow-y-auto max-h-72 p-4 bg-muted/30">
                {(conversation.history || []).map((item, index) => (
                    <div key={index} className={cn("flex flex-col", item.sender === 'user' ? 'items-end' : 'items-start')}>
                        <div className={cn("rounded-lg px-3 py-2 max-w-xs md:max-w-sm", 
                            item.sender === 'user' ? 'bg-primary text-primary-foreground' : 'bg-background border'
                        )}>
                            <p className="text-sm whitespace-pre-wrap">{item.message}</p>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                            {format(new Date(item.timestamp), 'p', { locale: es })}
                        </p>
                    </div>
                ))}
            </CardContent>
            <CardFooter className="flex flex-col sm:flex-row gap-2 border-t pt-4">
                <Input 
                    placeholder="Escribe una respuesta manual..." 
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    disabled={isSending}
                    onKeyDown={(e) => { if (e.key === 'Enter') handleSendReply(); }}
                />
                <Button onClick={handleSendReply} disabled={isSending || !reply.trim()} className="w-full sm:w-auto">
                    {isSending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
                    Enviar
                </Button>
            </CardFooter>
        </Card>
    );
}

export default function PendingConversationsPage() {
    const { user } = useAuth();
    const [conversations, setConversations] = useState<BotConversationClient[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchConversations = React.useCallback(async () => {
        if (!user?.uid) {
            setError("Usuario no autenticado.");
            setIsLoading(false);
            return;
        }
        setIsLoading(true);
        setError(null);
        try {
            const result = await getPendingConversationsAction(user.uid);
            if (result.success && result.conversations) {
                setConversations(result.conversations);
            } else {
                setError(result.error || "Error desconocido al cargar conversaciones.");
            }
        } catch (e) {
            setError("Error de red al conectar con el servidor.");
        } finally {
            setIsLoading(false);
        }
    }, [user?.uid]);

    useEffect(() => {
        fetchConversations();
    }, [fetchConversations]);

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-semibold font-headline flex items-center">
                      <MessageSquare className="mr-3 h-7 w-7 text-primary" /> Conversaciones Pendientes
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1 flex items-center">
                      <Info className="h-4 w-4 mr-2" />
                      El bot se reactivará para un usuario si no hay interacción del agente durante 1 hora.
                  </p>
                </div>
                <Button variant="outline" onClick={fetchConversations} disabled={isLoading}>
                    <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                    Actualizar
                </Button>
            </div>
            
            {isLoading ? (
                <div className="flex justify-center items-center h-40">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                    <p className="ml-2">Cargando conversaciones...</p>
                </div>
            ) : error ? (
                <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error al Cargar</AlertTitle>
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            ) : conversations.length === 0 ? (
                 <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Todo en Orden</AlertTitle>
                    <AlertDescription>No hay conversaciones pendientes de atención manual en este momento.</AlertDescription>
                </Alert>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                    {conversations.map(convo => (
                        <ConversationCard key={convo.id} conversation={convo} onReplySent={fetchConversations} />
                    ))}
                </div>
            )}
        </div>
    );
}
