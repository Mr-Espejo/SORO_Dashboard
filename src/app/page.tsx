import Image from 'next/image';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle, MessageSquare, CalendarDays, Users, FileText, Bot, Zap } from 'lucide-react';
import Link from 'next/link';

const features = [
  {
    icon: <Bot className="h-8 w-8 text-primary" />,
    title: "SORO™ Conversational",
    description: "WhatsApp chatbot integration for 24/7 patient support and inquiries.",
  },
  {
    icon: <CalendarDays className="h-8 w-8 text-primary" />,
    title: "Appointment Scheduler",
    description: "Automated scheduling, confirmations, and reminders via chat.",
  },
  {
    icon: <MessageSquare className="h-8 w-8 text-primary" />,
    title: "FAQ Handler",
    description: "AI-powered FAQ answering using your clinic's configurable knowledge base.",
  },
  {
    icon: <Zap className="h-8 w-8 text-primary" />,
    title: "Post-Treatment Care",
    description: "Automated, personalized post-op instructions and care tips.",
  },
  {
    icon: <FileText className="h-8 w-8 text-primary" />,
    title: "Digital Clinical History",
    description: "Comprehensive record of patient health history, diagnoses, and treatments.",
  },
  {
    icon: <Users className="h-8 w-8 text-primary" />,
    title: "User Management",
    description: "Secure clinic registration and role-based access for your staff.",
  },
];

export default function HomePage() {
  return (
    <PublicLayout>
      <section className="py-16 md:py-24 bg-gradient-to-br from-background to-slate-900">
        <div className="container mx-auto px-4 text-center">
          <h1 className="font-headline text-4xl md:text-6xl font-bold mb-6">
            Elevate Your Dental Practice with <span className="text-primary">SORO™</span>
          </h1>
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-3xl mx-auto">
            The intelligent platform designed to streamline operations, enhance patient engagement, and grow your clinic effortlessly.
          </p>
          <div className="space-x-4">
            <Button size="lg" asChild>
              <Link href="/register">Request a Demo</Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/#features">Learn More</Link>
            </Button>
          </div>
        </div>
      </section>

      <section id="features" className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <h2 className="font-headline text-3xl md:text-4xl font-bold text-center mb-4">
            Why Choose <span className="text-primary">SORO™</span>?
          </h2>
          <p className="text-muted-foreground text-center mb-12 max-w-2xl mx-auto">
            Unlock efficiency and provide exceptional patient care with our suite of intelligent tools.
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
            src="https://placehold.co/1200x600.png" 
            alt="SORO Dashboard Preview" 
            width={1200} 
            height={600} 
            className="rounded-lg shadow-2xl mx-auto mb-12"
            data-ai-hint="dashboard dental"
          />
          <h2 className="font-headline text-3xl md:text-4xl font-bold mb-6">
            Ready to Transform Your Clinic?
          </h2>
          <p className="text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
            Join the growing number of dental professionals choosing SORO™ to optimize their practice.
          </p>
          <Button size="lg" asChild>
            <Link href="/register">Get Started Today</Link>
          </Button>
        </div>
      </section>

      <section id="contact" className="py-16 md:py-24">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <h2 className="font-headline text-3xl md:text-4xl font-bold mb-6">
            Have Questions?
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Our team is ready to help you explore how SORO™ can benefit your clinic. Reach out for a personalized consultation.
          </p>
          <Button size="lg" variant="outline">
            <MailIcon className="mr-2 h-5 w-5" /> Contact Sales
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
