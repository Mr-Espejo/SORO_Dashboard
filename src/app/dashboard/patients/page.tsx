
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlusCircle, Search, User, Eye } from "lucide-react";
import Link from "next/link";
import { getPatientsAction } from "@/app/actions/patientActions";
import { auth } from "@/lib/firebase"; // Se usa para SSR, pero para obtener el ID del usuario actual, es mejor en un Server Component/Action
import { unstable_noStore as noStore } from 'next/cache';
import { getCurrentUser } from '@/lib/session'; // Helper para obtener usuario en Server Components

// Helper para obtener el usuario actual en Server Components
// Esto es un ejemplo, puedes tener tu propia lógica o usar una librería
async function getCurrentUserId(): Promise<string | null> {
  // En un escenario real, esto podría implicar leer una cookie de sesión
  // o usar Firebase Admin SDK si el componente es puramente de servidor.
  // Por ahora, simularemos la obtención de un UID o dejaremos que falle si no hay sesión.
  // Para este ejemplo, asumiremos que 'getCurrentUser' (que deberías implementar)
  // te da el UID. Si usas Firebase Auth del lado del cliente que luego llama a Server Actions,
  // el UID vendría del cliente a la Server Action.
  // Aquí, para un Server Component, necesitarías una forma de obtener el UID del servidor.
  // ¡ESTO ES UNA SIMPLIFICACIÓN PARA EL EJEMPLO!
  const user = await getCurrentUser(); // Implementa esta función según tu manejo de sesión en el servidor
  return user?.uid || null;
}


export default async function PatientsPage() {
  noStore(); // Indica que esta página no debe ser cacheada estáticamente
  
  // La forma correcta de obtener el callingUserId en un Server Component
  // es a través de un helper de sesión o un contexto de servidor si existe.
  // Si getPatientsAction está protegida y necesita el UID, DEBE obtenerse de forma segura.
  // Para este ejemplo, asumiré que el UID 'test-user-id' es para fines de demostración
  // o que tienes una forma de obtener el UID del usuario logueado en el servidor.
  // En una app real con Firebase, esto es más complejo en Server Components puros.
  // Generalmente, se pasa el UID desde el cliente a Server Actions.
  // O, si es una página renderizada en servidor, necesitas resolver la sesión en el servidor.
  
  // Intento de obtener userId del servidor. Reemplazar con tu lógica de sesión real.
  const userId = await getCurrentUserId(); 
  let patients = [];
  let fetchError = null;

  if (userId) {
    const result = await getPatientsAction(userId);
    if (result.success && result.patients) {
      patients = result.patients;
    } else {
      fetchError = result.error || "Error al cargar pacientes.";
    }
  } else {
    // Esto podría pasar si el usuario no está logueado y la página es accesible
    // O si getCurrentUserId no puede resolver el usuario.
    // Idealmente, esta página estaría protegida y redirigiría si no hay userId.
    fetchError = "Usuario no autenticado. No se pueden cargar pacientes.";
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Registros de Pacientes</h2>
        <Button asChild>
          <Link href="/dashboard/patients/new">
            <PlusCircle className="mr-2 h-4 w-4" /> Añadir Nuevo Paciente
          </Link>
        </Button>
      </div>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Lista de Pacientes</CardTitle>
          <CardDescription>Busque, vea y gestione los historiales clínicos de los pacientes.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center mb-4">
            <div className="relative w-full max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input type="search" placeholder="Buscar pacientes (funcionalidad próximamente)..." className="pl-8" disabled />
            </div>
          </div>
          {fetchError && (
            <div className="text-center py-8 text-destructive">
              <User className="mx-auto h-12 w-12 mb-2" />
              {fetchError}
            </div>
          )}
          {!fetchError && patients.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <User className="mx-auto h-12 w-12 mb-2" />
              No se encontraron pacientes. Añada su primer paciente para comenzar.
            </div>
          )}
          {!fetchError && patients.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Fecha de Nacimiento</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Teléfono</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patients.map((patient) => (
                  <TableRow key={patient.id} className="hover:bg-muted/50">
                    <TableCell className="font-medium">{patient.firstName} {patient.lastName}</TableCell>
                    <TableCell>{patient.dateOfBirth}</TableCell>
                    <TableCell>{patient.contact?.email || 'N/A'}</TableCell>
                    <TableCell>{patient.contact?.phone || 'N/A'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/dashboard/patients/${patient.id}`}>
                           <Eye className="mr-1 h-4 w-4" /> Ver Historial
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

    