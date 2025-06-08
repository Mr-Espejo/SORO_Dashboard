"use client";

import { useState, useTransition } from 'react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { answerFAQ, type AnswerFAQInput, type AnswerFAQOutput } from '@/ai/flows/answer-faq';
import { Loader2, Wand2, BookOpen, Lightbulb } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";

const initialKnowledgeBase = `
- Our clinic hours are Monday to Friday, 9 AM to 6 PM. We are closed on weekends.
- We accept Delta Dental, MetLife, and Cigna insurance plans.
- For emergencies outside of business hours, please call 911 or go to the nearest emergency room.
- Standard check-up and cleaning appointments usually last about 1 hour.
- New patient appointments require arriving 15 minutes early to fill out paperwork.
- We offer teeth whitening, invisalign, and dental implant services.
- Parking is available behind the clinic building.
`.trim();

export default function FaqHandlerPage() {
  const [knowledgeBase, setKnowledgeBase] = useState<string>(initialKnowledgeBase);
  const [question, setQuestion] = useState<string>("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const handleGetAnswer = async () => {
    if (!question.trim()) {
      setError("Please enter a question.");
      return;
    }
    if (!knowledgeBase.trim()) {
      setError("Knowledge base cannot be empty.");
      return;
    }

    setError(null);
    setAnswer(null);

    startTransition(async () => {
      try {
        const input: AnswerFAQInput = {
          question,
          knowledgeBase,
        };
        const result: AnswerFAQOutput = await answerFAQ(input);
        setAnswer(result.answer);
      } catch (e) {
        console.error("Error getting answer:", e);
        setError("Failed to get an answer. Please try again.");
        toast({
          title: "Error",
          description: "Could not retrieve answer from AI.",
          variant: "destructive",
        });
      }
    });
  };

  const handleSaveKnowledgeBase = () => {
    // In a real app, this would save to a backend
    console.log("Knowledge base saved:", knowledgeBase);
    toast({
      title: "Knowledge Base Updated",
      description: "Your FAQ knowledge base has been saved.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-semibold font-headline">FAQ Handler</h2>
      </div>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><BookOpen className="mr-2 h-6 w-6 text-primary" /> Clinic Knowledge Base</CardTitle>
          <CardDescription>
            Update this knowledge base with information your patients frequently ask about. 
            The AI will use this to answer questions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            placeholder="Enter your clinic's FAQ information here..."
            value={knowledgeBase}
            onChange={(e) => setKnowledgeBase(e.target.value)}
            rows={10}
            className="min-h-[200px] bg-card/50"
          />
        </CardContent>
        <CardFooter>
          <Button onClick={handleSaveKnowledgeBase}>Save Knowledge Base</Button>
        </CardFooter>
      </Card>

      <Card className="shadow-lg">
        <CardHeader>
          <CardTitle className="flex items-center"><Wand2 className="mr-2 h-6 w-6 text-primary" /> Ask the AI</CardTitle>
          <CardDescription>
            Test the FAQ handler by asking a question based on the knowledge base above.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="question">Patient's Question</Label>
            <Input
              id="question"
              type="text"
              placeholder="e.g., What are your clinic hours?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              className="bg-card/50"
            />
          </div>
          <Button onClick={handleGetAnswer} disabled={isPending} className="w-full md:w-auto">
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Lightbulb className="mr-2 h-4 w-4" />
            )}
            Get Answer
          </Button>
        </CardContent>
      </Card>

      {isPending && (
        <Alert>
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
          <AlertTitle>Generating Answer...</AlertTitle>
          <AlertDescription>
            The AI is processing your question. Please wait a moment.
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {answer && (
        <Card className="shadow-lg bg-primary/10 border-primary">
          <CardHeader>
            <CardTitle className="text-primary">AI Generated Answer</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-foreground">{answer}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
