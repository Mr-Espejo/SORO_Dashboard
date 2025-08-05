
import Image from 'next/image';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, MessageSquare, CalendarDays, Users, FileText, Bot, Zap } from 'lucide-react';
import Link from 'next/link';

const features = [
  {
    icon: <Bot className="h-8 w-8 text-primary" />,
    title: "SORO™ Conversacional",
    description: "Integración de chatbot de WhatsApp para soporte y consultas de pacientes 24/7.",
  },
  {
    icon: <CalendarDays className="h-8 w-8 text-primary" />,
    title: "Programador de Citas",
    description: "Programación automatizada, confirmaciones y recordatorios vía chat.",
  },
  {
    icon: <MessageSquare className="h-8 w-8 text-primary" />,
    title: "Gestor de Preguntas Frecuentes",
    description: "Respuesta a preguntas frecuentes impulsada por IA utilizando la base de conocimientos configurable de tu clínica.",
  },
  {
    icon: <Zap className="h-8 w-8 text-primary" />,
    title: "Cuidado Post-Tratamiento",
    description: "Instrucciones postoperatorias automatizadas y personalizadas, y consejos de cuidado.",
  },
  {
    icon: <FileText className="h-8 w-8 text-primary" />,
    title: "Historia Clínica Digital",
    description: "Registro completo del historial de salud, diagnósticos y tratamientos del paciente.",
  },
  {
    icon: <Users className="h-8 w-8 text-primary" />,
    title: "Gestión de Usuarios",
    description: "Registro seguro de la clínica y acceso basado en roles para tu personal.",
  },
];

export default function HomePage() {
  return (
    <PublicLayout>
      <section className="py-16 md:py-24 bg-gradient-to-br from-background to-slate-900">
        <div className="container mx-auto px-4 text-center">
          <h1 className="font-headline text-4xl md:text-6xl font-bold mb-6">
            Eleva Tu Práctica Dental con <span className="text-primary">SORO™</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-3xl mx-auto">
            La plataforma inteligente diseñada para optimizar operaciones, mejorar la participación del paciente y hacer crecer tu clínica sin esfuerzo.
          </p>
          <div className="space-x-4">
            <Button size="lg" asChild>
              <Link href="/booking">Solicitar una Demostración</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/#features">Más Información</Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="features" className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <h2 className="font-headline text-3xl md:text-4xl font-bold text-center mb-4">
            ¿Por Qué Elegir <span className="text-primary">SORO™</span>?
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            Desbloquea la eficiencia y brinda una atención excepcional al paciente con nuestro conjunto de herramientas inteligentes.
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature) => (
              <Card key={feature.title} className="bg-card/50 hover:shadow-xl transition-shadow duration-300">
                <CardHeader className="items-center text-center">
                  {feature.icon}
                  <CardTitle className="mt-4 font-headline text-xl">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent className="text-center">
                  <p className="text-muted-foreground">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>
      
      <section className="py-16 md:py-24 bg-slate-900">
        <div className="container mx-auto px-4 text-center">
           <Image 
            src="https://firebasestorage.googleapis.com/v0/b/soro-c3b3e.firebasestorage.app/o/Whisk_0d37195c27%20(1).png?alt=media&token=7098afbc-27ac-4126-8268-f5dc565464c2" 
            alt="Vista Previa del Panel de SORO" 
            width={1200} 
            height={600} 
            className="rounded-lg shadow-2xl mx-auto mb-12"
            data-ai-hint="dashboard dental"
          />
          <h2 className="font-headline text-3xl md:text-4xl font-bold mb-6">
            ¿Listo para Transformar Tu Clínica?
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
            Únete al creciente número de profesionales dentales que eligen SORO™ para optimizar su práctica.
          </p>
          <Button size="lg" asChild>
            <Link href="/booking">Comienza Hoy Mismo</Link>
          </Button>
        </div>
      </section>

      <section id="contact" className="py-16 md:py-24">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <h2 className="font-headline text-3xl md:text-4xl font-bold mb-6">
            ¿Tienes Preguntas?
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Nuestro equipo está listo para ayudarte a explorar cómo SORO™ puede beneficiar a tu clínica. Contáctanos para una consulta personalizada.
          </p>
          <Button size="lg" variant="outline" asChild>
            <Link href="https://api.whatsapp.com/send/?phone=%2B573192992780&text=Hola%2C+me+gustar%C3%ADa+obtener+m%C3%A1s+informaci%C3%B3n+sobre+SORO.&type=phone_number&app_absent=0" target="_blank" rel="noopener noreferrer">
              <MailIcon className="mr-2 h-5 w-5" /> Contactar a Ventas
            </Link>
          </Button>
        </div>
      </section>
    </PublicLayout>
  );
}

function MailIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  )
}
