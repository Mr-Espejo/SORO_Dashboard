import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Send, ListChecks, MailCheck } from "lucide-react";

const messageTemplates = [
  { id: "1", name: "Cuidado Post-Extracción", trigger: "Después de Extracción Dental", content: "Recuerde descansar, aplicar hielo y tomar la medicación prescrita..." },
  { id: "2", name: "Invisalign Primera Semana", trigger: "1 Día Después de Iniciar Invisalign", content: "Es normal sentir algo de molestia. Use sus alineadores según las instrucciones..." },
];

export default function PostTreatmentPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Automatización de Cuidados Post-Tratamiento</h2>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" /> Crear Nueva Plantilla de Mensaje
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><MailCheck className="mr-2 h-6 w-6 text-primary" /> Plantillas de Mensajes</CardTitle>
          <CardDescription>Gestione mensajes automatizados para cuidados post-tratamiento y seguimientos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {messageTemplates.map(template => (
            <Card key={template.id} className="bg-card/50">
              <CardHeader>
                <CardTitle className="text-lg">{template.name}</CardTitle>
                <CardDescription>Activador: {template.trigger}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground truncate">{template.content}</p>
              </CardContent>
              <CardFooter className="flex justify-end space-x-2">
                <Button variant="outline" size="sm">Editar</Button>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">Eliminar</Button>
              </CardFooter>
            </Card>
          ))}
           {messageTemplates.length === 0 && (
            <p className="text-muted-foreground text-center py-4">Aún no se han creado plantillas de mensajes.</p>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><ListChecks className="mr-2 h-6 w-6 text-primary" /> Mensajes Programados y Enviados</CardTitle>
          <CardDescription>Resumen de los mensajes automatizados enviados a los pacientes.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Placeholder for list of scheduled/sent messages */}
          <p className="text-center text-muted-foreground py-8">
            Registro de mensajes y resumen de programación próximamente.
          </p>
        </CardContent>
      </Card>

    </div>
  );
}
