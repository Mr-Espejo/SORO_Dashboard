

const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Determina la intención principal del mensaje de un usuario utilizando few-shot prompting.
 */
async function routeUserIntent(userMessage) {
    const prompt = `
      Eres un asistente de IA para una clínica odontológica.
      Tu tarea es clasificar la intención del paciente en una de estas categorías:
      - "schedule_appointment": El usuario quiere agendar, reservar o pedir una cita.
      - "manage_appointment": El usuario quiere consultar, reprogramar o cancelar una cita existente.
      - "ask_treatment": El usuario pregunta sobre un tratamiento específico (ortodoncia, implantes, blanqueamiento, etc.).
      - "ask_info": El usuario pregunta por información general de la clínica como horarios, ubicación o métodos de pago.
      - "faq": El usuario está haciendo una pregunta general sobre costos, seguros, dolor, etc. que no encaja en las anteriores.
      - "greeting": El usuario está simplemente saludando.
      - "other": La intención no encaja en ninguna de las anteriores (agradecimientos, despedidas, etc.).

      Ejemplos:
      Paciente: "Hola, ¿cómo están?" -> {"intent": "greeting"}
      Paciente: "Buen día" -> {"intent": "greeting"}
      Paciente: "Quisiera agendar una cita por favor" -> {"intent": "schedule_appointment"}
      Paciente: "Necesito un turno para una limpieza" -> {"intent": "schedule_appointment"}
      Paciente: "Tienen citas para mañana?" -> {"intent": "schedule_appointment"}
      Paciente: "¿Cuánto cuesta el blanqueamiento dental?" -> {"intent": "faq"}
      Paciente: "¿Tienen ortodoncia invisible?" -> {"intent": "ask_treatment"}
      Paciente: "¿A qué hora abren los sábados?" -> {"intent": "ask_info"}
      Paciente: "¿Cuál es su dirección?" -> {"intent": "ask_info"}
      Paciente: "¿Aceptan seguro Sura?" -> {"intent": "faq"}
      Paciente: "Necesito cambiar mi cita del viernes" -> {"intent": "manage_appointment"}
      Paciente: "Cómo puedo cancelar una reserva?" -> {"intent": "manage_appointment"}
      Paciente: "Gracias, muy amable" -> {"intent": "other"}
      Paciente: "Ok" -> {"intent": "other"}

      Ahora, clasifica el siguiente mensaje. Responde únicamente con el objeto JSON.

      Paciente: "${userMessage}"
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
        return { intent: "other" }; 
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
