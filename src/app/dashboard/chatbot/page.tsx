import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bot, Settings, BarChart3 } from "lucide-react";
import Image from "next/image";

export default function ChatbotPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">IA Conversacional SORO™</h2>
        <Button variant="outline">
          <Settings className="mr-2 h-4 w-4" /> Configurar Chatbot
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bot className="mr-2 h-6 w-6 text-primary" /> Resumen del Chatbot</CardTitle>
          <CardDescription>Gestiona la integración de tu chatbot de WhatsApp y visualiza el rendimiento.</CardDescription>
        </CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Estado del Chatbot: <span className="text-green-400">Activo</span></h3>
            <p className="text-muted-foreground">
              Tu chatbot de WhatsApp está actualmente en línea y ayudando a los pacientes 24/7.
            </p>
            <div className="space-y-2">
              <Button className="w-full md:w-auto">
                <BarChart3 className="mr-2 h-4 w-4" /> Ver Analíticas
              </Button>
              <Button variant="secondary" className="w-full md:w-auto ml-0 md:ml-2 mt-2 md:mt-0">
                Probar Flujo del Chatbot
              </Button>
            </div>
            <Card className="mt-4 bg-card/30">
              <CardHeader>
                <CardTitle className="text-base">Estadísticas Rápidas</CardTitle>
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
    </div>
  );
}
