"use client";

import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarDays, Users, Bot, HelpCircle, Clock, HeartPulse, MessageSquare, Loader2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { getPatientsAction } from "@/app/actions/patientActions";
import { getUpcomingAppointmentsCountAction } from "@/app/actions/appointmentActions";
import { getTodayChatbotStatsAction } from "@/app/actions/chatbotActions";
import { getRecentActivityLogsAction } from "@/app/actions/activityLogActions";
import { useAuth } from '@/contexts/AuthContext';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { ChatbotDailyStatsClient, ActivityLogClient } from '@/types/firestore';
import { formatDistanceToNow } from 'date-fns';
import { es } from 'date-fns/locale';


export default function DashboardPage() {
  const { user } = useAuth();
  const [patientCount, setPatientCount] = useState<number | null>(null);
  const [upcomingAppointmentsCount, setUpcomingAppointmentsCount] = useState<number | null>(null);
  const [chatbotStats, setChatbotStats] = useState<ChatbotDailyStatsClient | null>(null);
  const [activityLogs, setActivityLogs] = useState<ActivityLogClient[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user && user.uid) {
      setIsLoading(true);
      setError(null);
      Promise.all([
        getPatientsAction(user.uid),
        getUpcomingAppointmentsCountAction(user.uid),
        getTodayChatbotStatsAction(user.uid),
        getRecentActivityLogsAction(user.uid, 5),
      ])
      .then(([patientResult, appointmentResult, statsResult, logsResult]) => {
        // Handle Patients
        if (patientResult.success && patientResult.patients) {
          setPatientCount(patientResult.patients.length);
        } else {
          setError(prev => prev ? `${prev}\nPacientes: ${patientResult.error}` : `Pacientes: ${patientResult.error}`);
          setPatientCount(0);
        }

        // Handle Appointments
        if (appointmentResult.success && typeof appointmentResult.count === 'number') {
          setUpcomingAppointmentsCount(appointmentResult.count);
        } else {
          setError(prev => prev ? `${prev}\nCitas: ${appointmentResult.error}` : `Citas: ${appointmentResult.error}`);
          setUpcomingAppointmentsCount(0);
        }
        
        // Handle Chatbot Stats
        if (statsResult.success && statsResult.stats) {
            setChatbotStats(statsResult.stats);
        } else {
            setError(prev => prev ? `${prev}\nEstadísticas del Bot: ${statsResult.error}` : `Estadísticas del Bot: ${statsResult.error}`);
            setChatbotStats({ id: '', clinicId: user.uid, date: '', messagesHandled: 0, faqsAnswered: 0, appointmentsScheduled: 0, escalations: 0, lastUpdatedAt: '' });
        }

        // Handle Activity Logs
        if (logsResult.success && logsResult.logs) {
          setActivityLogs(logsResult.logs);
        } else {
           setError(prev => prev ? `${prev}\nActividad: ${logsResult.error}` : `Actividad: ${logsResult.error}`);
           setActivityLogs([]);
        }

      })
      .catch(err => {
        console.error("Error fetching dashboard data:", err);
        setError("Error al cargar datos del panel.");
        setPatientCount(0);
        setUpcomingAppointmentsCount(0);
        setChatbotStats({ id: '', clinicId: user.uid, date: '', messagesHandled: 0, faqsAnswered: 0, appointmentsScheduled: 0, escalations: 0, lastUpdatedAt: '' });
        setActivityLogs([]);
      })
      .finally(() => {
        setIsLoading(false);
      });
    } else if (!user && !isLoading) {
        setError("Usuario no autenticado.");
        setIsLoading(false);
    }
  }, [user]);

  const renderStatValue = (value: number | null) => {
    if (isLoading && value === null) return <Loader2 className="h-5 w-5 animate-spin" />;
    if (value === null && error) return <span className="text-destructive text-sm">Error</span>;
    if (value === null) return <Loader2 className="h-5 w-5 animate-spin" />;
    return <div className="text-3xl font-bold">{value}</div>;
  };
  
  const summaryStats = [
    { title: "Citas Próximas", value: upcomingAppointmentsCount, icon: <CalendarDays className="h-6 w-6 text-primary" />, link: "/dashboard/appointments" },
    { title: "Pacientes Activos", value: patientCount, icon: <Users className="h-6 w-6 text-primary" />, link: "/dashboard/patients" },
    { title: "Mensajes del Bot (Hoy)", value: chatbotStats?.messagesHandled ?? null, icon: <Bot className="h-6 w-6 text-primary" />, link: "/dashboard/chatbot" },
    { title: "FAQs Respondidas (Hoy)", value: chatbotStats?.faqsAnswered ?? null, icon: <HelpCircle className="h-6 w-6 text-primary" />, link: "/dashboard/templates" },
  ];

  return (
    <div className="space-y-6">
      {error && !isLoading && (
         <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Error al Cargar Datos del Panel</AlertTitle>
            <AlertDescription>{error.split('\n').map((line, i) => <p key={i}>{line}</p>)}</AlertDescription>
         </Alert>
      )}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {summaryStats.map((stat) => (
          <Card key={stat.title} className="shadow-lg hover:shadow-primary/20 transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              {stat.icon}
            </CardHeader>
            <CardContent>
              {renderStatValue(stat.value)}
              {stat.link && (
                <Link href={stat.link} className="text-xs text-muted-foreground hover:text-primary transition-colors">
                  Ver detalles
                </Link>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline">Actividad Reciente</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading && activityLogs.length === 0 ? (
               <div className="flex items-center justify-center space-x-2 py-8">
                 <Loader2 className="h-6 w-6 animate-spin text-primary" />
                 <p>Cargando actividad...</p>
               </div>
            ) : !isLoading && activityLogs.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No hay actividad reciente para mostrar.
                </p>
            ) : (
               <ul className="space-y-3">
                {activityLogs.map((activity) => (
                  <li key={activity.id} className="flex items-start space-x-3">
                    <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <p className="text-sm">{activity.message}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true, locale: es })}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline">Acciones Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Button variant="outline" asChild>
              <Link href="/dashboard/appointments/new"> 
                <CalendarDays className="mr-2 h-4 w-4" /> Nueva Cita
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/patients/new">
                <Users className="mr-2 h-4 w-4" /> Añadir Paciente
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/chatbot">
                <MessageSquare className="mr-2 h-4 w-4" /> Ver Chatbot
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/post-treatment">
                <HeartPulse className="mr-2 h-4 w-4" /> Cuidado Post-Tratamiento
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
