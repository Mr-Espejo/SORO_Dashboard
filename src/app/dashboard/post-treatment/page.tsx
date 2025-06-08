import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PlusCircle, Send, ListChecks, MailCheck } from "lucide-react";

const messageTemplates = [
  { id: "1", name: "Post-Extraction Care", trigger: "After Tooth Extraction", content: "Remember to rest, apply ice, and take prescribed medication..." },
  { id: "2", name: "Invisalign First Week", trigger: "1 Day After Invisalign Start", content: "It's normal to feel some discomfort. Wear your aligners as instructed..." },
];

export default function PostTreatmentPage() {
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">Post-Treatment Care Automation</h2>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" /> Create New Message Template
        </Button>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><MailCheck className="mr-2 h-6 w-6 text-primary" /> Message Templates</CardTitle>
          <CardDescription>Manage automated messages for post-treatment care and follow-ups.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {messageTemplates.map(template => (
            <Card key={template.id} className="bg-card/50">
              <CardHeader>
                <CardTitle className="text-lg">{template.name}</CardTitle>
                <CardDescription>Trigger: {template.trigger}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground truncate">{template.content}</p>
              </CardContent>
              <CardFooter className="flex justify-end space-x-2">
                <Button variant="outline" size="sm">Edit</Button>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">Delete</Button>
              </CardFooter>
            </Card>
          ))}
           {messageTemplates.length === 0 && (
            <p className="text-muted-foreground text-center py-4">No message templates created yet.</p>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><ListChecks className="mr-2 h-6 w-6 text-primary" /> Scheduled & Sent Messages</CardTitle>
          <CardDescription>Overview of automated messages sent to patients.</CardDescription>
        </CardHeader>
        <CardContent>
          {/* Placeholder for list of scheduled/sent messages */}
          <p className="text-center text-muted-foreground py-8">
            Message log and scheduling overview coming soon.
          </p>
        </CardContent>
      </Card>

    </div>
  );
}
