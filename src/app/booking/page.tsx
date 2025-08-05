
import React from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendlyWidget } from '@/components/shared/CalendlyWidget';

export default function BookingPage() {
  return (
    <PublicLayout>
      <div className="container mx-auto px-4 py-12">
        <Card className="max-w-4xl mx-auto shadow-2xl">
          <CardHeader className="text-center">
            <CardTitle className="font-headline text-3xl md:text-4xl">Agenda tu Demostración</CardTitle>
            <CardDescription className="text-lg text-muted-foreground pt-2">
              Elige un horario que te convenga para una demostración personalizada de SORO™.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CalendlyWidget />
          </CardContent>
        </Card>
      </div>
    </PublicLayout>
  );
}
