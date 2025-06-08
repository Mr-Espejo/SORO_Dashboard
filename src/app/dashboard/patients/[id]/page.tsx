import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, CalendarClock, Stethoscope, Pencil } from "lucide-react";
import Link from "next/link";

// Mock data - replace with actual data fetching
const getPatientData = async (id: string) => {
  // Simulación: En una aplicación real, esto recuperaría datos de una base de datos
  // y los nombres estarían localizados o serían dinámicos.
  const names = ["Carlos Santana", "Elena Rodriguez", "Javier López"];
  const patientName = names[parseInt(id) % names.length] || `Paciente ${id}`;
  
  return {
    id,
    name: patientName,
    dob: "1990-01-01", // Fecha de Nacimiento
    email: `paciente${id}@ejemplo.com`,
    phone: "555-0100",
    medicalHistory: [ // Historial Médico
      { date: "2023-05-10", diagnosis: "Caries", treatment: "Obturación - Diente #14" },
      { date: "2024-01-20", diagnosis: "Gingivitis", treatment: "Limpieza Profunda" },
    ],
    appointments: [ // Citas
      { date: "2024-07-01", time: "10:00 AM", type: "Revisión", status: "Completada" },
      { date: "2024-08-15", time: "02:30 PM", type: "Consulta", status: "Programada" },
    ],
    notes: "El paciente es ansioso con los procedimientos dentales. Prefiere citas por la mañana." // Notas
  };
};

export default async function PatientDetailPage({ params }: { params: { id: string } }) {
  const patient = await getPatientData(params.id);

  if (!patient) {
    return <div>Paciente no encontrado.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={`https://placehold.co/100x100.png?text=${patient.name.substring(0,1)}`} alt={patient.name} data-ai-hint="avatar perfil" />
            <AvatarFallback>{patient.name.substring(0,2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-2xl font-semibold font-headline">{patient.name}</h2>
            <p className="text-muted-foreground">{patient.email} &bull; {patient.phone}</p>
          </div>
        </div>
        <Button variant="outline">
          <Pencil className="mr-2 h-4 w-4" /> Editar Paciente
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Resumen del Paciente</CardTitle>
          <CardDescription>Fecha de Nacimiento: {patient.dob}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="clinical-history">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="clinical-history"><Stethoscope className="mr-2 h-4 w-4 inline-block" />Historial Clínico</TabsTrigger>
              <TabsTrigger value="appointments"><CalendarClock className="mr-2 h-4 w-4 inline-block" />Citas</TabsTrigger>
              <TabsTrigger value="notes"><FileText className="mr-2 h-4 w-4 inline-block" />Notas</TabsTrigger>
            </TabsList>

            <TabsContent value="clinical-history">
              <Card>
                <CardHeader>
                  <CardTitle>Tratamientos y Diagnósticos</CardTitle>
                </CardHeader>
                <CardContent>
                  {patient.medicalHistory.length > 0 ? (
                    <ul className="space-y-4">
                      {patient.medicalHistory.map((item, index) => (
                        <li key={index} className="p-3 border rounded-md">
                          <p className="font-semibold">{item.date}: {item.diagnosis}</p>
                          <p className="text-sm text-muted-foreground">Tratamiento: {item.treatment}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-muted-foreground">No hay historial clínico registrado.</p>}
                </CardContent>
                 <CardFooter>
                    <Button variant="outline" size="sm">Añadir Nuevo Registro</Button>
                 </CardFooter>
              </Card>
            </TabsContent>

            <TabsContent value="appointments">
              <Card>
                <CardHeader>
                  <CardTitle>Registro de Citas</CardTitle>
                </CardHeader>
                <CardContent>
                {patient.appointments.length > 0 ? (
                  <ul className="space-y-4">
                    {patient.appointments.map((item, index) => (
                      <li key={index} className="p-3 border rounded-md">
                        <p className="font-semibold">{item.date} a las {item.time} - {item.type}</p>
                        <p className="text-sm text-muted-foreground">Estado: {item.status}</p>
                      </li>
                    ))}
                  </ul>
                  ) : <p className="text-muted-foreground">No hay citas registradas.</p>}
                </CardContent>
                <CardFooter>
                    <Button variant="outline" size="sm">Programar Nueva Cita</Button>
                 </CardFooter>
              </Card>
            </TabsContent>

            <TabsContent value="notes">
               <Card>
                <CardHeader>
                  <CardTitle>Notas Generales</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-wrap">{patient.notes || "No hay notas disponibles."}</p>
                </CardContent>
                 <CardFooter>
                    <Button variant="outline" size="sm">Editar Notas</Button>
                 </CardFooter>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      
      <div className="text-right">
        <Button variant="link" asChild>
          <Link href="/dashboard/patients">
            &larr; Volver a la Lista de Pacientes
          </Link>
        </Button>
      </div>
    </div>
  );
}
