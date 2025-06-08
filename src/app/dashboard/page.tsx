import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarDays, Users, MessageSquare, TrendingUp, DollarSign, Clock } from "lucide-react";
import Link from "next/link";

export default function DashboardPage() {
  const summaryStats = [
    { title: "Upcoming Appointments", value: "12", icon: <CalendarDays className="h-6 w-6 text-primary" />, link: "/dashboard/appointments" },
    { title: "Active Patients", value: "350", icon: <Users className="h-6 w-6 text-primary" />, link: "/dashboard/patients" },
    { title: "New Messages", value: "5", icon: <MessageSquare className="h-6 w-6 text-primary" />, link: "/dashboard/chatbot" },
    { title: "Monthly Growth", value: "+5%", icon: <TrendingUp className="h-6 w-6 text-primary" /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {summaryStats.map((stat) => (
          <Card key={stat.title} className="shadow-lg hover:shadow-primary/20 transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              {stat.icon}
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stat.value}</div>
              {stat.link && (
                <Link href={stat.link} className="text-xs text-muted-foreground hover:text-primary transition-colors">
                  View details
                </Link>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {[
                { time: "10 min ago", action: "New patient registered: Alice B." },
                { time: "1 hour ago", action: "Appointment confirmed: Bob C. for 3 PM" },
                { time: "2 hours ago", action: "FAQ Bot answered 3 queries" },
                { time: "Yesterday", action: "Post-treatment care message sent to 5 patients" },
              ].map((activity) => (
                <li key={activity.action} className="flex items-start space-x-3">
                  <Clock className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm">{activity.action}</p>
                    <p className="text-xs text-muted-foreground">{activity.time}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <Button variant="outline" asChild>
              <Link href="/dashboard/appointments/new">
                <CalendarDays className="mr-2 h-4 w-4" /> New Appointment
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/patients/new">
                <Users className="mr-2 h-4 w-4" /> Add Patient
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/chatbot">
                <MessageSquare className="mr-2 h-4 w-4" /> View Chatbot
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/settings">
                <DollarSign className="mr-2 h-4 w-4" /> Billing (Example)
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
