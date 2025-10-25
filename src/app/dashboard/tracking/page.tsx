
"use client";

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ClipboardList } from 'lucide-react';

export default function PatientTrackingPage() {
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline flex items-center">
          <ClipboardList className="mr-3 h-7 w-7 text-primary" />
          Seguimiento de Pacientes
        </h2>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tablero de Seguimiento</CardTitle>
          <CardDescription>
            Visualiza el estado de tus pacientes y prioriza acciones de seguimiento.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-12">
            El tablero Kanban para el seguimiento de pacientes estará disponible aquí próximamente.
          </p>
        </CardContent>
      </Card>
      
    </div>
  );
}

    