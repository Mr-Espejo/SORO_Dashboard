import { z } from 'zod';

/**
 * @fileOverview Shared types and Zod schemas for AI flows.
 */

// --- Chatbot Flow Types ---

export const ChatbotInputSchema = z.object({
  question: z.string().describe("The user's message to the chatbot."),
  clinicId: z.string().describe("The ID of the clinic."),
});
export type ChatbotInput = z.infer<typeof ChatbotInputSchema>;

export const ChatbotResponseSchema = z.object({
  answer: z.string().describe("The chatbot's final response to the user."),
});
export type ChatbotResponse = z.infer<typeof ChatbotResponseSchema>;
