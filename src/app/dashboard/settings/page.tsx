import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { UserCircle, Bell, CreditCard, ShieldCheck, SettingsIcon } from "lucide-react";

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
              <Input id="clinicName" defaultValue="SORO™ Excelencia Dental" />
            </div>
            <div>
              <Label htmlFor="clinicEmail">Correo de Contacto</Label>
              <Input id="clinicEmail" type="email" defaultValue="contacto@sorodental.com" />
            </div>
          </div>
          <div>
            <Label htmlFor="clinicAddress">Dirección</Label>
            <Input id="clinicAddress" defaultValue="Calle Dental 123, Sonrisas Villa, EUA" />
          </div>
          <Button>Guardar Cambios del Perfil</Button>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 h-6 w-6 text-primary" /> Configuración de Notificaciones</CardTitle>
          <CardDescription>Controla cómo recibes notificaciones de SORO™.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="emailNotifications">Notificaciones por Correo para Nuevas Citas</Label>
            <Switch id="emailNotifications" defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="smsNotifications">Recordatorios por SMS para el Personal</Label>
            <Switch id="smsNotifications" />
          </div>
          <Separator />
          <Button>Actualizar Preferencias de Notificación</Button>
        </CardContent>
      </Card>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><CreditCard className="mr-2 h-6 w-6 text-primary" /> Facturación y Suscripción</CardTitle>
          <CardDescription>Gestiona tu suscripción a SORO™ y métodos de pago.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <p className="text-muted-foreground">Plan Actual: <span className="font-semibold text-foreground">Clínica Pro</span></p>
            <p className="text-muted-foreground">Próxima Fecha de Facturación: 1 de Agosto, 2024</p>
            <div className="flex space-x-2">
                <Button variant="outline">Cambiar Plan</Button>
                <Button variant="outline">Actualizar Método de Pago</Button>
            </div>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><ShieldCheck className="mr-2 h-6 w-6 text-primary" /> Seguridad y Acceso</CardTitle>
          <CardDescription>Gestiona roles de usuario, contraseñas y configuraciones de seguridad de la clínica.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <Button variant="outline">Cambiar Contraseña</Button>
            <Button variant="outline">Gestionar Acceso del Personal</Button>
            <div className="flex items-center justify-between">
                <Label htmlFor="twoFactorAuth">Autenticación de Dos Factores (2FA)</Label>
                <Switch id="twoFactorAuth" />
            </div>
        </CardContent>
      </Card>

    </div>
  );
}
