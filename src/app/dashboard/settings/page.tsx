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
      <h2 className="text-2xl font-semibold font-headline">Clinic Settings</h2>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><UserCircle className="mr-2 h-6 w-6 text-primary" /> Profile & Clinic Information</CardTitle>
          <CardDescription>Manage your clinic's details and primary contact information.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="clinicName">Clinic Name</Label>
              <Input id="clinicName" defaultValue="SORO™ Dental Excellence" />
            </div>
            <div>
              <Label htmlFor="clinicEmail">Contact Email</Label>
              <Input id="clinicEmail" type="email" defaultValue="contact@sorodental.com" />
            </div>
          </div>
          <div>
            <Label htmlFor="clinicAddress">Address</Label>
            <Input id="clinicAddress" defaultValue="123 Dental St, Smileville, USA" />
          </div>
          <Button>Save Profile Changes</Button>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Bell className="mr-2 h-6 w-6 text-primary" /> Notification Settings</CardTitle>
          <CardDescription>Control how you receive notifications from SORO™.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <Label htmlFor="emailNotifications">Email Notifications for New Appointments</Label>
            <Switch id="emailNotifications" defaultChecked />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="smsNotifications">SMS Reminders for Staff</Label>
            <Switch id="smsNotifications" />
          </div>
          <Separator />
          <Button>Update Notification Preferences</Button>
        </CardContent>
      </Card>
      
      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><CreditCard className="mr-2 h-6 w-6 text-primary" /> Billing & Subscription</CardTitle>
          <CardDescription>Manage your SORO™ subscription and payment methods.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <p className="text-muted-foreground">Current Plan: <span className="font-semibold text-foreground">Pro Clinic</span></p>
            <p className="text-muted-foreground">Next Billing Date: August 1, 2024</p>
            <div className="flex space-x-2">
                <Button variant="outline">Change Plan</Button>
                <Button variant="outline">Update Payment Method</Button>
            </div>
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><ShieldCheck className="mr-2 h-6 w-6 text-primary" /> Security & Access</CardTitle>
          <CardDescription>Manage user roles, passwords, and clinic security settings.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
            <Button variant="outline">Change Password</Button>
            <Button variant="outline">Manage Staff Access</Button>
            <div className="flex items-center justify-between">
                <Label htmlFor="twoFactorAuth">Two-Factor Authentication (2FA)</Label>
                <Switch id="twoFactorAuth" />
            </div>
        </CardContent>
      </Card>

    </div>
  );
}
