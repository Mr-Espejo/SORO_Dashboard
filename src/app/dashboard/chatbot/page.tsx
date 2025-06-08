import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bot, Settings, BarChart3 } from "lucide-react";
import Image from "next/image";

export default function ChatbotPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">SORO™ Conversational AI</h2>
        <Button variant="outline">
          <Settings className="mr-2 h-4 w-4" /> Configure Chatbot
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bot className="mr-2 h-6 w-6 text-primary" /> Chatbot Overview</CardTitle>
          <CardDescription>Manage your WhatsApp chatbot integration and view performance.</CardDescription>
        </CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Chatbot Status: <span className="text-green-400">Active</span></h3>
            <p className="text-muted-foreground">
              Your WhatsApp chatbot is currently online and assisting patients 24/7.
            </p>
            <div className="space-y-2">
              <Button className="w-full md:w-auto">
                <BarChart3 className="mr-2 h-4 w-4" /> View Analytics
              </Button>
              <Button variant="secondary" className="w-full md:w-auto ml-0 md:ml-2 mt-2 md:mt-0">
                Test Chatbot Flow
              </Button>
            </div>
            <Card className="mt-4 bg-card/30">
              <CardHeader>
                <CardTitle className="text-base">Quick Stats</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <p className="text-muted-foreground">Messages Handled (24h):</p>
                  <p className="font-semibold text-lg">128</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Appointments Booked (24h):</p>
                  <p className="font-semibold text-lg">7</p>
                </div>
                <div>
                  <p className="text-muted-foreground">FAQs Answered (24h):</p>
                  <p className="font-semibold text-lg">42</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Escalations to Staff:</p>
                  <p className="font-semibold text-lg">3</p>
                </div>
              </CardContent>
            </Card>
          </div>
          <div>
            <Image 
              src="https://placehold.co/600x450.png" 
              alt="WhatsApp Chatbot Preview" 
              width={600} 
              height={450} 
              className="rounded-lg shadow-md border border-border"
              data-ai-hint="chatbot phone"
            />
            <p className="text-xs text-muted-foreground text-center mt-2">Visual representation of chatbot interaction.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
