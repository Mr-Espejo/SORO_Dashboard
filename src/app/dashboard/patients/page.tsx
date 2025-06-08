import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Search, User } from "lucide-react";
import Link from "next/link";

const patients = [
  { id: "1", name: "Alice Wonderland", lastVisit: "2024-07-15", nextAppointment: "2024-08-01" },
  { id: "2", name: "Bob The Builder", lastVisit: "2024-07-10", nextAppointment: "N/A" },
  { id: "3", name: "Charlie Chaplin", lastVisit: "2024-06-20", nextAppointment: "2024-07-25" },
];

export default function PatientsPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Registros de Pacientes</h2>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" /> Añadir Nuevo Paciente
        </Button>
      </div>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Lista de Pacientes</CardTitle>
          <CardDescription>Busque, vea y gestione los historiales clínicos de los pacientes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center mb-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input type="search" placeholder="Buscar pacientes..." className="pl-8" />
            </div>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Última Visita</TableHead>
                <TableHead>Próxima Cita</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.map((patient) => (
                <TableRow key={patient.id} className="hover:bg-muted/50">
                  <TableCell className="font-medium">{patient.name}</TableCell>
                  <TableCell>{patient.lastVisit}</TableCell>
                  <TableCell>{patient.nextAppointment}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/dashboard/patients/${patient.id}`}>Ver Historial</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {patients.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <User className="mx-auto h-12 w-12 mb-2" />
              No se encontraron pacientes. Añada su primer paciente para comenzar.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
