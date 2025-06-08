import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarDays, Users, MessageSquare, TrendingUp, DollarSign, Clock } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const summaryStats = [
    { title: "Citas Próximas", value: "12", icon: <CalendarDays className="h-6 w-6 text-primary" />, link: "/dashboard/appointments" },
    { title: "Pacientes Activos", value: "350", icon: <Users className="h-6 w-6 text-primary" />, link: "/dashboard/patients" },
    { title: "Mensajes Nuevos", value: "5", icon: <MessageSquare className="h-6 w-6 text-primary" />, link: "/dashboard/chatbot" },
    { title: "Crecimiento Mensual", value: "+5%", icon: <TrendingUp className="h-6 w-6 text-primary" /> },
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
              <div className="text-3xl font-bold">{stat.value}</div>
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
                { time: "Hace 10 min", action: "Nueva paciente registrada: Alice B." },
                { time: "Hace 1 hora", action: "Cita confirmada: Bob C. para las 3 PM" },
                { time: "Hace 2 horas", action: "Bot de FAQ respondió 3 consultas" },
                { time: "Ayer", action: "Mensaje de cuidado post-tratamiento enviado a 5 pacientes" },
              ].map((activity) => (
                <li key={activity.action} className="flex items-start space-x-3">
                  <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm">{activity.action}</p>
                    <p className="text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </li>
              ))}
            </ul>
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
              <Link href="/dashboard/settings">
                <DollarSign className="mr-2 h-4 w-4" /> Facturación (Ejemplo)
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
