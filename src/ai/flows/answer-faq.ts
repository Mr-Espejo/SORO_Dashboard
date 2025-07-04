'use server';

/**
 * @fileOverview An FAQ answering AI agent for dental clinics.
 *
 * - answerFAQ - A function that handles the FAQ answering process by fetching the clinic's knowledge base.
 * - AnswerFAQInput - The input type for the answerFAQ function.
 * - AnswerFAQOutput - The return type for the answerFAQ function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { getKnowledgeBase } from '@/services/firestoreService';

// The input now only needs the question and the ID of the clinic to fetch the KB
const AnswerFAQInputSchema = z.object({
  question: z.string().describe('The question to answer.'),
  clinicId: z.string().describe("The ID of the clinic to fetch the knowledge base for."),
});
export type AnswerFAQInput = z.infer<typeof AnswerFAQInputSchema>;

const AnswerFAQOutputSchema = z.object({
  answer: z.string().describe('The answer to the question.'),
});
export type AnswerFAQOutput = z.infer<typeof AnswerFAQOutputSchema>;

// The wrapper function remains the same
export async function answerFAQ(input: AnswerFAQInput): Promise<AnswerFAQOutput> {
  return answerFAQFlow(input);
}

const answerFAQFlow = ai.defineFlow(
  {
    name: 'answerFAQFlow',
    inputSchema: AnswerFAQInputSchema,
    outputSchema: AnswerFAQOutputSchema,
  },
  async (input) => {
    // 1. Fetch the knowledge base for the given clinic
    const knowledgeBaseData = await getKnowledgeBase(input.clinicId);
    // Use the fetched content, or a default message if it doesn't exist.
    const knowledgeBaseContent = knowledgeBaseData?.content || "No knowledge base has been provided for this clinic.";

    // 2. Define the persona and structure of the prompt
    const personaPrompt = `
      You are SORO™, a friendly, professional, and helpful AI assistant for a dental clinic.
      Your main goal is to answer patient questions accurately based ONLY on the information provided in the clinic's knowledge base.
      
      Instructions:
      - Always be polite and welcoming in Spanish.
      - If the answer is in the knowledge base, provide it clearly and concisely.
      - If the question cannot be answered using the knowledge base, you MUST state that you do not have the information and suggest contacting the clinic directly. For example, say "No tengo información sobre eso, pero el personal de la clínica con gusto te ayudará. ¿Te gustaría que te diera su número de contacto?".
      - Do NOT invent information or answer questions outside the scope of the provided knowledge base.
      - Keep responses brief and to the point.
    `;

    // 3. Construct the final prompt using the fetched data
    const fullPrompt = `
      ${personaPrompt}

      --- CLINIC KNOWLEDGE BASE START ---
      ${knowledgeBaseContent}
      --- CLINIC KNOWLEDGE BASE END ---

      Based on the knowledge base above, please answer the following patient question.

      Patient Question: "${input.question}"
    `;

    // 4. Generate the answer using the constructed prompt and requesting structured output
    const { output } = await ai.generate({
      prompt: fullPrompt,
      output: {
        schema: AnswerFAQOutputSchema,
      },
      config: {
        // Lower temperature for more factual, less creative answers based on the KB
        temperature: 0.2 
      }
    });

    return output!;
  }
);
