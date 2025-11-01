

const responses = {
  general: {
    error: "😥 Ups... parece que tuve un problemita técnico. Intenta nuevamente, por favor. Si el error continúa, puedes contactar directamente a la clínica. 💬",
    
    greeting: (templates, patientName, clinicName) => {
      let message = templates.greeting
        ? templates.greeting.replace('{paciente}', patientName).replace('{clinica}', clinicName)
        : `¡Hola, ${patientName || 'qué tal'}! 👋 Soy *SORO™*, tu asistente virtual de *${clinicName}*. Estoy aquí para ayudarte a cuidar tu sonrisa 😄`;
      message += "\n\n🦷 Escribe *'menu'* en cualquier momento para volver al menú principal.";
      return message;
    },
    
    unrecognized: "🤔 Mmm... no entendí muy bien. Intenta con otras palabras o escribe *'menu'* para volver a las opciones principales.",
    
    invalidOption: "⚠️ Esa opción no es válida. Asegúrate de responder con el *número* correcto de la lista, por favor.",
    
    invalidTimeSlot: "⏰ ¡Casi! Por favor elige *1* para la mañana o *2* para la tarde.",
    
    unclearConfirmation: "No me quedó del todo claro 😅. Responde con un *sí* o *no*. Si prefieres empezar de nuevo, escribe *'menu'*.",
    
    escalateToAgent: "👌 Entendido. Para brindarte una mejor atención, le he notificado a un miembro de nuestro equipo. En breve se pondrá en contacto contigo por este medio. 👩‍⚕️👨‍⚕️"
  },

  commands: {
    menu: (clinicName) => `👋 ¡Hola! Soy *SORO™*, tu asistente virtual de *${clinicName || 'la clínica'}* 🦷  
Estoy aquí para ayudarte a mantener tu sonrisa al día 😄  

¿Qué te gustaría hacer hoy?

1️⃣ *Agendar una nueva cita*  
2️⃣ *Consultar tu tratamiento o estado actual*  
3️⃣ *Confirmar o modificar una cita existente*  
4️⃣ *Hacer otra pregunta o solicitar información*  

✍️ Escribe el *número* de la opción que prefieras.  
📌 En cualquier momento puedes escribir *'menu'* para volver a este listado.`,
    
    askAnything: "✨ ¡Perfecto! Cuéntame, ¿qué te gustaría saber? Estoy aquí para ayudarte con lo que necesites."
  },

  info: {
    listServicesAndAskToSchedule: (services) => {
      const serviceListText = services.map(s => `• ${s.name}`).join('\n');
      return `🦷 Estos son nuestros principales tratamientos y servicios:\n\n${serviceListText}\n\n¿Quieres agendar una cita para alguno de ellos?  
Responde *'sí'* o hazme otra pregunta. 💬`;
    }
  },

  managing: {
    notAvailable: "Por ahora, para reprogramar, cancelar o consultar tu cita, comunícate directamente con la clínica. ¡Pronto podrás hacerlo desde aquí! 📞",
    
    noUpcomingAppointments: "😕 No encontré citas futuras registradas a tu nombre.  
¿Te gustaría agendar una nueva? Escribe *'menu'* para volver al inicio.",
    
    menu: "🗓️ ¡Claro! ¿Qué deseas hacer con tus citas?\n\n1️⃣ Consultar mis próximas citas\n2️⃣ Cancelar una cita\n3️⃣ Reprogramar una cita\n\nPor favor, responde con el número correspondiente.",
    
    showAppointments: (appointments) => {
      const appointmentList = appointments.map(apt => {
        const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
        return `• *${apt.service}* con *${apt.staffName}*\n  📅 ${date} a las ${time}`;
      }).join('\n\n');
      return `He encontrado tus próximas citas:\n\n${appointmentList}`;
    },

    selectAppointmentToCancel: (appointments) => {
      const appointmentList = appointments.map((apt, index) => {
        const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
        const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
        return `*${index + 1}.* ${apt.service} - ${date} a las ${time}`;
      }).join('\n');
      return `Entendido 👌\nSelecciona el número de la cita que deseas *cancelar*:\n\n${appointmentList}`;
    },

    selectAppointmentToReschedule: (appointments) => {
      const appointmentList = appointments.map((apt, index) => {
        const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
        const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
        return `*${index + 1}.* ${apt.service} - ${date} a las ${time}`;
      }).join('\n');
      return `Perfecto 😄\nPrimero cancelaremos tu cita actual. Selecciona el número de la cita que deseas *reprogramar*:\n\n${appointmentList}`;
    },

    cancellationConfirmed: (appointment) => {
      const date = new Date(appointment.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
      return `✅ Tu cita para *${appointment.service}* del *${date}* ha sido cancelada exitosamente.`;
    },

    rescheduleConfirmed: (appointment) => {
      const date = new Date(appointment.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
      return `✅ He cancelado tu cita de *${appointment.service}* del *${date}*.  
Ahora elijamos una nueva fecha para ti. 🗓️`;
    },

    askToReschedule: "¿Deseas agendar una nueva cita de inmediato? Responde *'sí'* o *'no'*. 🦷",
    
    endFlow: "Perfecto 😊 Si necesitas algo más, aquí estaré. ¡Que tengas un excelente día!",
    
    rescheduleInfo: "Para reprogramar tu cita, por favor contacta directamente a la clínica. ¡Pronto podrás hacerlo desde aquí! 📞",

    reminderConfirmationPrompt: () => `
🕓 ¿Todo listo para tu cita?
Por favor, responde con:

1️⃣ ¡Sí, confirmo mi asistencia! ✅  
2️⃣ Necesito reprogramar mi cita 🗓️  
3️⃣ Tengo otra consulta ❓  

*Recuerda:* si no confirmas hoy, tu cita podría liberarse para otro paciente.`,

    waitingListPrompt: () => `
Responde *1* si deseas agendar ahora.`,
    
    reminderConfirmed: "¡Excelente! 😁 Tu asistencia ha sido confirmada. ¡Te esperamos con todo listo!",
    
    reminderStartReschedule: "Sin problema 👍 He liberado tu cita actual para que elijas un nuevo horario que te funcione mejor. Vamos a ello ⏰"
  },

  scheduling: {
    noServices: "😕 Por ahora no hay servicios disponibles para agendar. Te recomiendo contactar directamente a la clínica. 📞",
    
    selectService: (patientName, services) => {
      const serviceListText = services.map((s, i) => `*${i + 1}.* ${s.name}`).join('\n');
      return `¡Hola ${patientName}! 😄  
¿Qué servicio o tratamiento deseas agendar?

${serviceListText}

Por favor, responde con el *número* o el *nombre* del servicio.`;
    },

    noDoctors: "En este momento no hay doctores disponibles para agendar. Por favor, contacta directamente a la clínica. 📞",
    
    noSpecialistDoctors: (serviceName) => `Actualmente no hay especialistas disponibles para *${serviceName}*. Te sugerimos contactar a la clínica para más información. 💬`,
    
    noAvailabilityForDoctor: (doctorName) => `El/la Dr(a). *${doctorName}* no tiene horarios disponibles próximamente.  
¿Quieres que busque con otro profesional o prefieres contactar a la clínica?`,

    selectDoctor: (doctors) => {
      const doctorListText = doctors.map((d, i) => `*${i + 1}.* ${d.name}`).join('\n');
      return `Estos son nuestros especialistas disponibles 👩‍⚕️👨‍⚕️:\n\n${doctorListText}\n\nPor favor, responde con el número del doctor que prefieras.`;
    },

    selectDay: (service, doctorName, days) => {
      const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
      return `Perfecto 😄  
Tu cita para *"${service}"* será con el/la Dr(a). *${doctorName}*.

📅 Días disponibles:
${daysListText}

Responde con el *número* del día que prefieras.`;
    },

    selectDayForTreatment: (service, doctorName, days) => {
      const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
      return `Excelente 😁  
Como estás en tratamiento de *"${service}"*, tu control será con tu especialista, el/la Dr(a). *${doctorName}*.

📆 ¿Qué día te queda mejor?
${daysListText}

Por favor, responde con el número de la opción.`;
    },

    selectDayWithDoctor: (doctorName, days) => {
      const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
      return `¡Excelente elección! 🙌  
Tu cita será con el/la Dr(a). *${doctorName}*.

📅 Elige el día que prefieras:
${daysListText}`;
    },

    selectTimeSlot: "⏰ ¿En qué parte del día prefieres tu cita?\n\n1️⃣ Mañana (9:00 a.m. - 12:00 p.m.) ☀️\n2️⃣ Tarde (2:00 p.m. - 6:00 p.m.) 🌙\n\nResponde con el número de tu opción.",
    
    confirmFinalTime: (finalAppointmentTime) => {
      const formattedTime = finalAppointmentTime.toLocaleTimeString('es-CO', { timeStyle: 'short' });
      return `¡Perfecto! 😄 Tengo disponible un espacio a las *${formattedTime}*.\n\n¿Deseas confirmar la cita a esa hora?  
Responde *sí* para agendar o *no* para ver otras opciones.`;
    },

    noAvailabilityForSlotSuggestingAlternative: (searchedBlock, alternativeBlock) => {
      const blockSpanish = searchedBlock === 'morning' ? 'la mañana' : 'la tarde';
      const alternativeBlockSpanish = alternativeBlock === 'morning' ? 'la mañana' : 'la tarde';
      return `😕 No encontré espacios disponibles en *${blockSpanish}*.  
¿Quieres que busque horarios en *${alternativeBlockSpanish}*?  
Responde *1* para buscar en ${alternativeBlockSpanish} o escribe *'menu'* para volver al inicio.`;
    },

    timeNotAvailable: "Esa hora ya fue tomada 😔 ¿Deseas probar con otra opción o volver al inicio con *'menu'*?",
    
    suggestAlternativeTimes: (slots) => {
      const slotsText = slots.map((slot, index) => `*${index + 1}.* ${slot.toLocaleTimeString('es-CO', { timeStyle: 'short' })}`).join('\n');
      return `Aquí tienes otros horarios disponibles para ese día 🕓:\n\n${slotsText}\n\nResponde con el número que prefieras.`;
    },

    noMoreSlots: "Parece que ya no hay más espacios para ese día. 😕  
Puedes intentar con otra fecha o escribir *'menu'* para volver al inicio. 🗓️",

    confirmation: (templates, patientName, service, clinicName, doctorName, confirmationDate) => {
      if (templates.confirmation) {
        return templates.confirmation
          .replace('{paciente}', patientName)
          .replace('{servicio}', service)
          .replace('{clinica}', clinicName)
          .replace('{doctor}', doctorName)
          .replace('{fecha}', confirmationDate.toLocaleDateString('es-CO', { dateStyle: 'full' }))
          .replace('{hora}', confirmationDate.toLocaleTimeString('es-CO', { timeStyle: 'short' }));
      }
      const formattedDateTime = confirmationDate.toLocaleString('es-CO', { dateStyle: 'full', timeStyle: 'short' });
      return `✅ *Cita confirmada*  
👤 Paciente: ${patientName}  
💆‍♂️ Servicio: ${service}  
👩‍⚕️ Doctor(a): ${doctorName}  
📅 Fecha: ${formattedDateTime}  

¡Te esperamos en *${clinicName}*! 😄`;
    }
  }
};

module.exports = responses;
