# SORO™ - Sistema Odontológico de Respuesta Oportuna

![SORO Logo](https://firebasestorage.googleapis.com/v0/b/soro-c3b3e.firebasestorage.app/o/Whisk_0d37195c27%20(1).png?alt=media&token=7098afbc-27ac-4126-8268-f5dc565464c2)

**SORO™** es una plataforma inteligente diseñada específicamente para clínicas odontológicas que buscan modernizar su operación, mejorar la experiencia del paciente y optimizar el agendamiento de citas mediante el uso de Inteligencia Artificial y automatización.

---

## 🚀 Visión General

El MVP de SORO™ se centra en resolver los cuellos de botella más comunes en la administración dental: la pérdida de pacientes por falta de respuesta inmediata y la complejidad de gestionar citas y seguimientos manuales. La plataforma integra un panel administrativo potente con un bot de WhatsApp inteligente que actúa como el recepcionista virtual 24/7 de la clínica.

---

## 🛠️ Stack Tecnológico

El proyecto está construido con tecnologías de vanguardia para asegurar escalabilidad y rendimiento:

-   **Frontend:** [Next.js 15+](https://nextjs.org/) (App Router), React, [Tailwind CSS](https://tailwindcss.com/), [ShadCN UI](https://ui.shadcn.com/).
-   **Backend & Server:** Next.js Server Actions para lógica de negocio segura.
-   **Base de Datos & Auth:** [Firebase](https://firebase.google.com/) (Firestore, Authentication).
-   **IA Conversacional:** [Firebase Genkit](https://firebase.google.com/docs/genkit) y modelos Gemini de Google.
-   **Integración WhatsApp:** [whatsapp-web.js](https://wwebjs.dev/) corriendo en un servicio Node.js independiente.
-   **Manejo de Fechas:** `date-fns` y `date-fns-tz` para una gestión precisa de zonas horarias.

---

## 📦 Módulos Principales

### 1. Panel de Control (Dashboard)
Visualización en tiempo real de métricas clave:
-   Citas próximas y pacientes activos.
-   Estadísticas de rendimiento del chatbot (mensajes gestionados, citas agendadas automáticamente).
-   Registro de actividad reciente para auditoría del personal.

### 2. Gestión de Citas e Inteligencia de Disponibilidad
Un motor de agendamiento robusto que:
-   Verifica la disponibilidad de doctores basándose en horarios configurables.
-   Maneja **recurrencia mensual automática** para tratamientos de largo plazo (ej. ortodoncia).
-   **Precisión de Zona Horaria:** Implementa lógica avanzada para asegurar que las citas se agenden y muestren correctamente en la hora local del país (ej. UTC-5 para Colombia), evitando conflictos con servidores en UTC.

### 3. Seguimiento de Pacientes (Tracking Board)
Tablero tipo Kanban escalable para la gestión del ciclo de vida del paciente:
-   **Clasificación Automática:** Pacientes segmentados por estado ("Activo", "Por Retomar", "En Riesgo", "Inactivo") según su historial de citas.
-   **Infinite Scroll:** Arquitectura de carga perezosa (lazy loading) que permite gestionar miles de registros sin degradar el rendimiento.
-   **Lista de Espera:** Gestión de pacientes que requieren contacto manual para agendamiento.

### 4. IA Conversacional SORO™
El cerebro del sistema:
-   **Chatbot de WhatsApp:** Capaz de agendar, consultar y cancelar citas de forma autónoma.
-   **Base de Conocimientos Configurable:** Los administradores pueden entrenar a la IA subiendo información específica de la clínica (FAQs, precios, servicios) que el bot utilizará para responder dudas sin intervención humana.
-   **Escalación al Personal:** Si la IA detecta una consulta compleja, el chat se marca como "Pendiente" en el panel para que un agente humano tome el control.

---

## ⚙️ Configuración y Despliegue

### Requisitos Previos
-   Node.js 18+
-   Una cuenta de Firebase con un proyecto creado.
-   Clave de API de Google AI (Gemini).

### Variables de Entorno (.env)
Crea un archivo `.env` en la raíz con las credenciales de Firebase y la API Key de Gemini:
```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=soro-c3b3e
GEMINI_API_KEY=...
```

### Instalación
1.  Clona el repositorio.
2.  Instala las dependencias: `npm install`.
3.  Inicia el entorno de desarrollo: `npm run dev`.

### Despliegue
La aplicación está preparada para ser desplegada en **Firebase App Hosting**, aprovechando las capacidades de Server-Side Rendering (SSR) de Next.js y la infraestructura segura de Google Cloud.

---

## 📂 Estructura del Proyecto

-   `/src/app`: Rutas de la aplicación Next.js y Server Actions.
-   `/src/ai`: Flujos de Genkit y lógica de Inteligencia Artificial.
-   `/src/components`: Componentes de interfaz (UI) y diseño.
-   `/src/services`: Servicios de interacción directa con Firestore.
-   `/src/contexts`: Contextos de React (Autenticación).
-   `/src/types`: Definiciones de TypeScript para la base de datos y la IA.

---

## 📄 Licencia

© {new Date().getFullYear()} SORO™ - Sistema Odontológico de Respuesta Oportuna. Todos los derechos reservados.
Propiedad intelectual de Mr. Espejo.