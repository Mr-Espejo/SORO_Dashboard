"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { UserCircle, Bell, CreditCard, ShieldCheck, Users, Stethoscope, Clock } from "lucide-react";
import Link from "next/link";

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold font-headline">Configuración de la Clínica</h2>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><UserCircle className="mr-2 h-6 w-6 text-primary" /> Perfil e Información de la Clínica</CardTitle>
          <CardDescription>Gestiona los detalles de tu clínica y la información de contacto principal.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="clinicName">Nombre de la Clínica</Label>
              <Input id="clinicName" defaultValue="SORO™ Excelencia Dental" disabled />
            </div>
            <div>
              <Label htmlFor="clinicEmail">Correo de Contacto</Label>
              <Input id="clinicEmail" type="email" defaultValue="contacto@sorodental.com" disabled />
            </div>
          </div>
          <div>
            <Label htmlFor="clinicAddress">Dirección</Label>
            <Input id="clinicAddress" defaultValue="Calle Dental 123, Sonrisas Villa, EUA" disabled />
          </div>
          <Button disabled>Guardar Cambios del Perfil (Próximamente)</Button>
        </CardContent>
      </Card>
      
       <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Clock className="mr-2 h-6 w-6 text-primary" /> Horarios de Operación</CardTitle>
          <CardDescription>Define los días y horas en que tu clínica está abierta para la programación de citas.</CardDescription>
        </CardHeader>
        <CardContent>
            <Button variant="outline" asChild>
                <Link href="/dashboard/settings/hours">
                    Gestionar Horarios de la Clínica
                </Link>
            </Button>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><ShieldCheck className="mr-2 h-6 w-6 text-primary" /> Gestión y Acceso</CardTitle>
          <CardDescription>Gestiona personal, doctores y los servicios ofrecidos por la clínica.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/staff">
                        <Users className="mr-2 h-4 w-4" /> Gestionar Personal del Panel
                    </Link>
                </Button>
                 <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/doctors">
                        <Users className="mr-2 h-4 w-4" /> Gestionar Doctores del Bot
                    </Link>
                </Button>
                <Button variant="outline" asChild>
                    <Link href="/dashboard/settings/services">
                        <Stethoscope className="mr-2 h-4 w-4" /> Gestionar Servicios
                    </Link>
                </Button>
            </div>
            <div className="flex items-center justify-between pt-4 border-t">
                <Label htmlFor="twoFactorAuth">Autenticación de Dos Factores (2FA)</Label>
                <Switch id="twoFactorAuth" disabled />
            </div>
            <p className="text-xs text-muted-foreground">La gestión de contraseñas se realiza a través de tu proveedor de Google.</p>
        </CardContent>
      </Card>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 h-6 w-6 text-primary" /> Configuración de Notificaciones</CardTitle>
          <CardDescription>Esta funcionalidad estará disponible próximamente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="emailNotifications">Notificaciones por Correo para Nuevas Citas</Label>
            <Switch id="emailNotifications" disabled />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="smsNotifications">Recordatorios por SMS para el Personal</Label>
            <Switch id="smsNotifications" disabled />
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><CreditCard className="mr-2 h-6 w-6 text-primary" /> Facturación y Suscripción</CardTitle>
          <CardDescription>Esta funcionalidad estará disponible próximamente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <p className="text-muted-foreground">Plan Actual: <span className="font-semibold text-foreground">Clínica Pro</span></p>
            <p className="text-muted-foreground">Próxima Fecha de Facturación: 1 de Agosto, 2024</p>
            <div className="flex space-x-2">
                <Button variant="outline" disabled>Cambiar Plan</Button>
                <Button variant="outline" disabled>Actualizar Método de Pago</Button>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
