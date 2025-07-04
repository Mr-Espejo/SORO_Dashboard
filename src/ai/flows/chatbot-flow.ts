
'use server';

/**
 * @fileOverview A multi-intent chatbot flow for a dental clinic.
 *
 * - getChatbotResponse - Main function to get a response from the chatbot.
 * - ChatbotInput - Input type for the chatbot.
 * - ChatbotResponse - Output type for the chatbot.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import { getKnowledgeBase } from '@/services/firestoreService';

// Define schemas for input, output, and intents
export const ChatbotInputSchema = z.object({
  question: z.string().describe('The user\'s message to the chatbot.'),
  clinicId: z.string().describe("The ID of the clinic."),
  // conversationHistory: z.array(z.string()).optional().describe("History of the conversation."), // Optional for more context
});
export type ChatbotInput = z.infer<typeof ChatbotInputSchema>;

export const ChatbotResponseSchema = z.object({
  answer: z.string().describe('The chatbot\'s final response to the user.'),
});
export type ChatbotResponse = z.infer<typeof ChatbotResponseSchema>;

const IntentSchema = z.object({
  intent: z.enum(['faq', 'schedule_appointment', 'greeting', 'other'])
    .describe('The primary intent of the user\'s message.'),
});

// --- Main exported function ---
export async function getChatbotResponse(input: ChatbotInput): Promise<ChatbotResponse> {
  return chatbotFlow(input);
}


// --- Main Flow Definition ---
const chatbotFlow = ai.defineFlow(
  {
    name: 'chatbotFlow',
    inputSchema: ChatbotInputSchema,
    outputSchema: ChatbotResponseSchema,
  },
  async (input) => {
    // 1. Determine the user's intent
    const intentResponse = await ai.generate({
      prompt: `Analyze the user's message and determine their primary intent.
      
      User Message: "${input.question}"
      
      Possible intents are:
      - 'faq': The user is asking a specific question about the clinic (e.g., hours, services, insurance).
      - 'schedule_appointment': The user wants to book, change, or cancel an appointment.
      - 'greeting': The user is just saying hello or making small talk.
      - 'other': The user's intent is unclear or does not fit the other categories.
      `,
      output: {
        schema: IntentSchema,
      },
      config: { temperature: 0.1 }
    });
    const intent = intentResponse.output?.intent || 'other';

    // 2. Route to the appropriate handler based on intent
    let answer = "";
    switch (intent) {
      case 'faq':
        answer = await handleFaqIntent(input);
        break;
      case 'schedule_appointment':
        answer = "¡Claro! Por el momento, para agendar, modificar o cancelar una cita, por favor comunícate directamente con la clínica. Pronto podrás hacerlo desde aquí. ¡Gracias!";
        break;
      case 'greeting':
        answer = "¡Hola! Soy SORO™, tu asistente virtual de la clínica. ¿Cómo puedo ayudarte hoy?";
        break;
      case 'other':
      default:
        answer = "No estoy seguro de cómo ayudarte con eso. Intenta reformular tu pregunta o contacta a la clínica para obtener más ayuda.";
        break;
    }
    
    return { answer };
  }
);


// --- Intent-specific Handler ---
async function handleFaqIntent(input: ChatbotInput): Promise<string> {
    const knowledgeBaseData = await getKnowledgeBase(input.clinicId);
    const knowledgeBaseContent = knowledgeBaseData?.content || "No knowledge base has been provided for this clinic.";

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

    const fullPrompt = `
      ${personaPrompt}

      --- CLINIC KNOWLEDGE BASE START ---
      ${knowledgeBaseContent}
      --- CLINIC KNOWLEDGE BASE END ---

      Based on the knowledge base above, please answer the following patient question.

      Patient Question: "${input.question}"
    `;

    const { output } = await ai.generate({
      prompt: fullPrompt,
      output: {
        schema: ChatbotResponseSchema,
      },
      config: {
        temperature: 0.2 
      }
    });

    return output?.answer || "No pude generar una respuesta. Por favor, contacta a la clínica.";
}
