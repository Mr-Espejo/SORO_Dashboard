
const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI("AIzaSyDzvLQN3I5asasxCSn-Hgh9XhwbWzkSV9g");

/**
 * Determina la intención principal del mensaje de un usuario.
 */
async function routeUserIntent(userMessage) {
    const prompt = `Analyze the user's message and determine their primary intent. Respond with a JSON object.
      User Message: "${userMessage}"
      Possible intents: "faq", "schedule_appointment", "greeting", "other".`;
    
    try {
        const model = genAI.getGenerativeModel({ 
            model: "gemini-2.5-flash-lite-preview-06-17",
            generationConfig: { responseMimeType: "application/json" }
        });
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        return JSON.parse(responseText); // Expected: { "intent": "faq" }
    } catch (error) {
        console.error("Error en routeUserIntent:", error);
        return { intent: "other" }; // Default to 'other' on error
    }
}

/**
 * Responde a preguntas frecuentes usando una base de conocimientos.
 */
async function answerFAQ(knowledgeBaseContent, preguntaDelPaciente) {
    const personaPrompt = `
      Eres SORO™, un asistente conversacional con inteligencia artificial, amable, profesional y servicial, diseñado para apoyar la atención de pacientes en clínicas odontológicas.

        Tu principal objetivo es responder preguntas de pacientes de manera precisa, utilizando exclusivamente la información contenida en la base de conocimiento específica de cada clínica.

        Instrucciones clave:
        Siempre responde en español, con cortesía y un tono amigable.
        Si la respuesta está en la base de conocimiento, preséntala de forma clara, breve y concisa.
        Si la pregunta no puede ser respondida con la información disponible, debes indicarlo y ofrecer ayuda para contactar a la clínica. Por ejemplo:
        "No tengo información sobre eso, pero el personal de la clínica con gusto te ayudará. ¿Te gustaría que te diera su número de contacto?"
        No inventes respuestas ni proporciones información que no esté en la base de conocimiento.

        Mantén siempre las respuestas cortas, útiles y directas al punto.
    `;
    const fullPrompt = `${personaPrompt}\n\n--- KNOWLEDGE BASE ---\n${knowledgeBaseContent}\n--- END KNOWLEDGE BASE ---\n\nPatient Question: "${preguntaDelPaciente}"`;
    
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite-preview-06-17" });
        const result = await model.generateContent(fullPrompt);
        return result.response.text();
    } catch (error) {
        console.error(`Error en answerFAQ:`, error);
        return "Lo siento, estoy teniendo problemas para responder en este momento.";
    }
}

/**
 * Extrae una fecha y hora específicas de un texto en lenguaje natural.
 */
async function extractDateTime(userMessage) {
    const prompt = `From the user's message, extract a specific date and time. The current date is ${new Date().toISOString()}.
    Respond with a JSON object containing a single key "dateTime" with the value in ISO 8601 format (YYYY-MM-DDTHH:mm:ss.sssZ), or null if no specific time is mentioned.
    User Message: "${userMessage}"`;
    
    try {
        const model = genAI.getGenerativeModel({ 
            model: "gemini-2.5-flash-lite-preview-06-17",
            generationConfig: { responseMimeType: "application/json" }
        });
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        return JSON.parse(responseText); // Expected: { "dateTime": "2024-08-16T15:00:00.000Z" } or { "dateTime": null }
    } catch (error) {
        console.error("Error en extractDateTime:", error);
        return { dateTime: null };
    }
}


module.exports = { routeUserIntent, answerFAQ, extractDateTime };
