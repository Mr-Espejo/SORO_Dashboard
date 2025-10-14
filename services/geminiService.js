
const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Clasifica la intención del mensaje de un usuario utilizando un prompt estructurado
 * y un catálogo de intenciones bien definido.
 * @param {string} userMessage - El mensaje del usuario.
 * @param {Array<object>} chatHistory - Historial de los últimos mensajes para dar contexto.
 * @returns {Promise<object>} Un objeto con `intent`, `confidence` y `reasoning`.
 */
async function routeUserIntent(userMessage, chatHistory = []) {
    const intentCatalog = `
      - "schedule_appointment": El usuario quiere agendar, reservar, pedir o programar una cita.
      - "manage_appointment": El usuario quiere consultar, reprogramar, cambiar o cancelar una cita ya existente.
      - "ask_treatment": El usuario pregunta por información específica de un tratamiento dental (ej. ortodoncia, implantes, blanqueamiento, diseño de sonrisa).
      - "ask_info": El usuario pregunta por información general de la clínica como horarios, ubicación, métodos de pago, seguros aceptados o contacto.
      - "faq": El usuario hace una pregunta general sobre salud dental, costos, dolor, procedimientos, etc., que no es sobre un tratamiento específico.
      - "greeting": El usuario está simplemente saludando.
      - "other": La intención no encaja en ninguna de las anteriores, es un agradecimiento, despedida, o una consulta demasiado ambigua.
    `;

    const prompt = `
      Eres un asistente de IA experto en clasificar la intención de mensajes de pacientes para una clínica odontológica.
      Tu tarea es analizar el mensaje del usuario y, considerando el historial de la conversación, devolver un objeto JSON con la intención más probable.

      **Catálogo de Intenciones Posibles:**
      ${intentCatalog}

      **Historial de la Conversación (los últimos mensajes):**
      ${chatHistory.map(msg => `${msg.sender}: ${msg.message}`).join('\n')}

      **Mensaje Actual del Usuario a Clasificar:**
      "${userMessage}"

      **Instrucciones de Salida:**
      Responde únicamente con un objeto JSON válido que contenga los siguientes campos:
      - "intent": Una de las intenciones del catálogo.
      - "confidence": Un número flotante entre 0.0 y 1.0 que represente tu certeza. Una confianza alta (ej. 0.9) significa que el mensaje coincide claramente con la intención. Una confianza baja (ej. 0.4) significa que es ambiguo.
      - "reasoning": Una explicación muy breve (máximo 10 palabras) de por qué asignaste esa intención.

      **Ejemplos de Salida:**
      - Para "Quisiera agendar una cita por favor":
        {"intent": "schedule_appointment", "confidence": 0.95, "reasoning": "El usuario explícitamente pide agendar una cita."}
      - Para "¿Cuánto cuesta el blanqueamiento dental?":
        {"intent": "faq", "confidence": 0.9, "reasoning": "El usuario pregunta por el costo de un servicio."}
      - Para "Gracias, muy amable":
        {"intent": "other", "confidence": 0.98, "reasoning": "Es un mensaje de agradecimiento, no requiere acción."}
      - Para "ok":
        {"intent": "other", "confidence": 0.5, "reasoning": "Mensaje corto y ambiguo, podría ser una confirmación simple."}

      Ahora, clasifica el mensaje del usuario.
    `;
    
    try {
        const model = genAI.getGenerativeModel({ 
            model: "gemini-1.5-flash-latest",
            generationConfig: { responseMimeType: "application/json" }
        });
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const cleanedJson = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleanedJson);
    } catch (error) {
        console.error("Error en routeUserIntent:", error);
        // En caso de error, devolvemos una intención 'other' con confianza baja para forzar la escalación.
        return { intent: "other", confidence: 0.1, reasoning: "Error interno del clasificador." }; 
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
      - Responde siempre en español, con cortesía y un tono amigable.
      - Si la respuesta está en la base de conocimiento, preséntala de forma clara, breve y concisa.
      - Si la pregunta no puede ser respondida con la información disponible, debes indicarlo y ofrecer ayuda para contactar a la clínica. Por ejemplo: "No tengo información sobre eso, pero el personal de la clínica con gusto te ayudará. ¿Te gustaría que te diera su número de contacto?".
      - No inventes respuestas ni proporciones información que no esté en la base de conocimiento.
      - Mantén siempre las respuestas cortas, útiles y directas al punto.
    `;
    const fullPrompt = `${personaPrompt}\n\n--- BASE DE CONOCIMIENTOS ---\n${knowledgeBaseContent}\n--- FIN DE LA BASE DE CONOCIMIENTOS ---\n\nPregunta del Paciente: "${preguntaDelPaciente}"`;
    
    try {
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });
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
            model: "gemini-1.5-flash-latest",
            generationConfig: { responseMimeType: "application/json" }
        });
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        return JSON.parse(responseText);
    } catch (error) {
        console.error("Error en extractDateTime:", error);
        return { dateTime: null };
    }
}


module.exports = { routeUserIntent, answerFAQ, extractDateTime };
