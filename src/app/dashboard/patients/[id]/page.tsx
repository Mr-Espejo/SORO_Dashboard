import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, CalendarClock, Stethoscope, Pencil } from "lucide-react";
import Link from "next/link";

// Mock data - replace with actual data fetching
const getPatientData = async (id: string) => {
  return {
    id,
    name: `Patient ${id}`,
    dob: "1990-01-01",
    email: `patient${id}@example.com`,
    phone: "555-0100",
    medicalHistory: [
      { date: "2023-05-10", diagnosis: "Cavity", treatment: "Filling - Tooth #14" },
      { date: "2024-01-20", diagnosis: "Gingivitis", treatment: "Deep Cleaning" },
    ],
    appointments: [
      { date: "2024-07-01", time: "10:00 AM", type: "Check-up", status: "Completed" },
      { date: "2024-08-15", time: "02:30 PM", type: "Consultation", status: "Scheduled" },
    ],
    notes: "Patient is anxious about dental procedures. Prefers morning appointments."
  };
};

export default async function PatientDetailPage({ params }: { params: { id: string } }) {
  const patient = await getPatientData(params.id);

  if (!patient) {
    return <div>Patient not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div className="flex items-center space-x-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={`https://placehold.co/100x100.png?text=${patient.name.substring(0,1)}`} alt={patient.name} data-ai-hint="avatar profile" />
            <AvatarFallback>{patient.name.substring(0,2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <h2 className="text-2xl font-semibold font-headline">{patient.name}</h2>
            <p className="text-muted-foreground">{patient.email} &bull; {patient.phone}</p>
          </div>
        </div>
        <Button variant="outline">
          <Pencil className="mr-2 h-4 w-4" /> Edit Patient
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle>Patient Overview</CardTitle>
          <CardDescription>Date of Birth: {patient.dob}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="clinical-history">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="clinical-history"><Stethoscope className="mr-2 h-4 w-4 inline-block" />Clinical History</TabsTrigger>
              <TabsTrigger value="appointments"><CalendarClock className="mr-2 h-4 w-4 inline-block" />Appointments</TabsTrigger>
              <TabsTrigger value="notes"><FileText className="mr-2 h-4 w-4 inline-block" />Notes</TabsTrigger>
            </TabsList>

            <TabsContent value="clinical-history">
              <Card>
                <CardHeader>
                  <CardTitle>Treatments & Diagnoses</CardTitle>
                </CardHeader>
                <CardContent>
                  {patient.medicalHistory.length > 0 ? (
                    <ul className="space-y-4">
                      {patient.medicalHistory.map((item, index) => (
                        <li key={index} className="p-3 border rounded-md">
                          <p className="font-semibold">{item.date}: {item.diagnosis}</p>
                          <p className="text-sm text-muted-foreground">Treatment: {item.treatment}</p>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-muted-foreground">No clinical history recorded.</p>}
                </CardContent>
                 <CardFooter>
                    <Button variant="outline" size="sm">Add New Record</Button>
                 </CardFooter>
              </Card>
            </TabsContent>

            <TabsContent value="appointments">
              <Card>
                <CardHeader>
                  <CardTitle>Appointment Log</CardTitle>
                </CardHeader>
                <CardContent>
                {patient.appointments.length > 0 ? (
                  <ul className="space-y-4">
                    {patient.appointments.map((item, index) => (
                      <li key={index} className="p-3 border rounded-md">
                        <p className="font-semibold">{item.date} at {item.time} - {item.type}</p>
                        <p className="text-sm text-muted-foreground">Status: {item.status}</p>
                      </li>
                    ))}
                  </ul>
                  ) : <p className="text-muted-foreground">No appointments recorded.</p>}
                </CardContent>
                <CardFooter>
                    <Button variant="outline" size="sm">Schedule New Appointment</Button>
                 </CardFooter>
              </Card>
            </TabsContent>

            <TabsContent value="notes">
               <Card>
                <CardHeader>
                  <CardTitle>General Notes</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground whitespace-pre-wrap">{patient.notes || "No notes available."}</p>
                </CardContent>
                 <CardFooter>
                    <Button variant="outline" size="sm">Edit Notes</Button>
                 </CardFooter>
              </Card>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      
      <div className="text-right">
        <Button variant="link" asChild>
          <Link href="/dashboard/patients">
            &larr; Back to Patient List
          </Link>
        </Button>
      </div>
    </div>
  );
}
