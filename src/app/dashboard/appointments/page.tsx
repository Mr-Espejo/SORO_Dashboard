import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar, PlusCircle } from "lucide-react";
import Image from 'next/image';

export default function AppointmentsPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Programador de Citas</h2>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" /> Nueva Cita
        </Button>
      </div>
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Vista de Calendario</CardTitle>
          <CardDescription>Gestiona y visualiza todas las citas de la clínica.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Placeholder for a more interactive calendar */}
          <div className="p-4 border rounded-md bg-card/50">
            <p className="text-center text-muted-foreground py-12">
              Funcionalidad completa de calendario próximamente.
            </p>
            <Image 
              src="https://placehold.co/800x400.png" 
              alt="Placeholder de calendario" 
              width={800} 
              height={400} 
              className="rounded-md mx-auto"
              data-ai-hint="calendario horario" 
            />
          </div>
        </CardContent>
      </Card>
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Citas Próximas</CardTitle>
        </CardHeader>
        <CardContent>
          {/* Placeholder for list of appointments */}
          <ul className="space-y-2">
            <li className="p-3 border rounded-md flex justify-between items-center hover:bg-muted/50">
              <div>
                <p className="font-medium">Alice Wonderland</p>
                <p className="text-sm text-muted-foreground">Revisión - Mañana a las 10:00 AM</p>
              </div>
              <Button variant="outline" size="sm">Detalles</Button>
            </li>
            <li className="p-3 border rounded-md flex justify-between items-center hover:bg-muted/50">
              <div>
                <p className="font-medium">Bob The Builder</p>
                <p className="text-sm text-muted-foreground">Limpieza - Mañana a las 2:00 PM</p>
              </div>
              <Button variant="outline" size="sm">Detalles</Button>
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
