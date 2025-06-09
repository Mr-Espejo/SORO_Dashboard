
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarDays, Users, MessageSquare, TrendingUp, DollarSign, Clock, HeartPulse, HelpCircle, Bot } from "lucide-react";
import Link from "next/link";
import { getPatientsAction } from "@/app/actions/patientActions";
// import { getAppointmentsAction } from "@/app/actions/appointmentActions"; // Descomentar cuando exista
import { unstable_noStore as noStore } from 'next/cache';
import { getCurrentUser } from '@/lib/session'; // Necesitarás este helper

export default async function DashboardPage() {
  noStore();
  const currentUser = await getCurrentUser();
  let patientCount = 0;
  let upcomingAppointmentsCount = 0; // Placeholder
  let patientError = null;
  // let appointmentError = null; // Placeholder

  if (currentUser && currentUser.uid) {
    const patientResult = await getPatientsAction(currentUser.uid);
    if (patientResult.success && patientResult.patients) {
      patientCount = patientResult.patients.length;
    } else {
      patientError = patientResult.error;
    }

    // const appointmentResult = await getAppointmentsAction(currentUser.uid); // Descomentar cuando exista
    // if (appointmentResult.success && appointmentResult.appointments) {
    //   upcomingAppointmentsCount = appointmentResult.appointments.filter(a => new Date(a.startDateTime) > new Date()).length;
    // } else {
    //   appointmentError = appointmentResult.error;
    // }
  }

  const summaryStats = [
    { title: "Citas Próximas", value: `${upcomingAppointmentsCount}`, icon: <CalendarDays className="h-6 w-6 text-primary" />, link: "/dashboard/appointments", error: null /*appointmentError*/ },
    { title: "Pacientes Activos", value: `${patientCount}`, icon: <Users className="h-6 w-6 text-primary" />, link: "/dashboard/patients", error: patientError },
    { title: "Mensajes Nuevos (Bot)", value: "0", icon: <Bot className="h-6 w-6 text-primary" />, link: "/dashboard/chatbot" }, // Placeholder
    { title: "FAQs Respondidas (Bot)", value: "0", icon: <HelpCircle className="h-6 w-6 text-primary" />, link: "/dashboard/faq" }, // Placeholder
  ];

  return (
    <div className="space-y-6">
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
              {stat.error ? (
                <div className="text-sm text-destructive">Error al cargar</div>
              ) : (
                <div className="text-3xl font-bold">{stat.value}</div>
              )}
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
            <ul className="space-y-3">
              {[
                { time: "Hace 10 min", action: "Nuevo paciente registrado: Alice B. (Ejemplo)" },
                { time: "Hace 1 hora", action: "Cita confirmada: Bob C. para las 3 PM (Ejemplo)" },
                { time: "Hace 2 horas", action: "Bot de FAQ respondió 3 consultas (Ejemplo)" },
                { time: "Ayer", action: "Mensaje de cuidado post-tratamiento enviado a 5 pacientes (Ejemplo)" },
              ].map((activity) => (
                <li key={activity.action} className="flex items-start space-x-3">
                  <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm">{activity.action}</p>
                    <p className="text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </li>
              ))}
               <p className="text-xs text-muted-foreground text-center pt-2">Datos de ejemplo. La actividad real se implementará próximamente.</p>
            </ul>
          </CardContent>
        </Card>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline">Acciones Rápidas</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Button variant="outline" asChild>
              <Link href="/dashboard/appointments/new"> {/* Actualizar cuando la página exista */}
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

    