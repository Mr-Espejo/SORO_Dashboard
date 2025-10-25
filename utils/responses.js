

const responses = {
    general: {
        error: "Ups... 😥 Parece que tuve un problema técnico. Por favor, intenta de nuevo. Si el problema persiste, puedes contactar a la clínica directamente.",
        greeting: (templates, patientName, clinicName) => {
            let message = templates.greeting
              ? templates.greeting.replace('{paciente}', patientName).replace('{clinica}', clinicName)
              : `¡Hola, ${patientName || 'qué tal'}! Soy SORO™, tu asistente virtual de ${clinicName}. Estoy aquí para ayudarte. 😄`;
            message += "\n\nEscribe *'menu'* en cualquier momento para ver las opciones principales.";
            return message;
        },
        unrecognized: "Mmm... no entendí muy bien. 🤔 Intenta con otras palabras o escribe *'menu'* para ver lo que puedo hacer por ti.",
        invalidOption: "Opción no válida. Por favor, asegúrate de responder con el *número* correcto de la lista. 🙏",
        invalidTimeSlot: "¡Casi! Por favor, elige *'1'* para la mañana o *'2'* para la tarde.",
        unclearConfirmation: "No estoy seguro de haber entendido. Por favor, responde con un claro *'sí'* o *'no'*. Para empezar de nuevo, escribe *'menu'*.",
        escalateToAgent: "¡Entendido! Para darte la mejor respuesta, he notificado a un miembro de nuestro equipo. En breve se pondrán en contacto contigo por este medio. 👩‍⚕️👨‍⚕️"
    },
    commands: {
        menu: (clinicName) => `👋 ¡Hola! Soy SORO™, tu asistente virtual de ${clinicName || 'la clínica'}.
Estoy aquí para ayudarte a mantener tu sonrisa al día 😄

¿Qué deseas hacer hoy?

1️⃣ Agendar una cita nueva
2️⃣ Consultar tu tratamiento o estado actual
3️⃣ Confirmar o modificar una cita ya agendada
4️⃣ Hablar de otra cosa (información general, dudas, etc.)

✍️ Por favor, responde con el número de la opción que prefieras.`,
        askAnything: "¡Claro! Dime, ¿cuál es tu pregunta? Haré lo posible por ayudarte. ✍️",
    },
    info: {
        listServicesAndAskToSchedule: (services) => {
            const serviceListText = services.map(s => `• ${s.name}`).join('\n');
            return `¡Por supuesto! Estos son nuestros principales tratamientos y servicios:\n\n${serviceListText}\n\n¿Te gustaría agendar una cita para alguno de ellos? Responde *'sí'* o hazme otra pregunta. ✨`;
        }
    },
    managing: {
        notAvailable: "Por ahora, para gestionar tu cita (reprogramar, cancelar o consultar), por favor, contacta directamente a la clínica. ¡Pronto podrás hacerlo desde aquí! 📞",
        noUpcomingAppointments: "No encontré citas futuras agendadas a tu nombre. 🤔 ¿Te gustaría agendar una nueva? Escribe *'menu'* para empezar.",
        menu: "¡Claro! ¿Qué te gustaría hacer con tus citas? 🗓️\n\n*1.* Consultar mis próximas citas\n*2.* Cancelar una cita\n*3.* Reprogramar una cita\n\nPor favor, responde con el número de la opción.",
        showAppointments: (appointments) => {
            const appointmentList = appointments.map(apt => {
                const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
                const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
                return `• *${apt.service}* con *${apt.staffName}*\n  El ${date} a las ${time}`;
            }).join('\n\n');
            return `He encontrado las siguientes citas a tu nombre:\n\n${appointmentList}`;
        },
        selectAppointmentToCancel: (appointments) => {
            const appointmentList = appointments.map((apt, index) => {
                const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
                const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
                return `*${index + 1}.* ${apt.service} - ${date} a las ${time}`;
            }).join('\n');
            return `Entendido. Por favor, selecciona el número de la cita que deseas cancelar:\n\n${appointmentList}`;
        },
        selectAppointmentToReschedule: (appointments) => {
            const appointmentList = appointments.map((apt, index) => {
                const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
                const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
                return `*${index + 1}.* ${apt.service} - ${date} a las ${time}`;
            }).join('\n');
            return `¡Perfecto! El primer paso es cancelar la cita actual. Por favor, selecciona el número de la cita que quieres reprogramar:\n\n${appointmentList}`;
        },
        cancellationConfirmed: (appointment) => {
            const date = new Date(appointment.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
            return `✅ Tu cita para *${appointment.service}* del día ${date} ha sido cancelada.`;
        },
        rescheduleConfirmed: (appointment) => {
            const date = new Date(appointment.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
            return `Ok, he cancelado tu cita para *${appointment.service}* del día ${date}. Ahora, ¡agendemos la nueva fecha!`;
        },
        askToReschedule: "¿Te gustaría agendar una nueva cita de inmediato? Responde *'sí'* o *'no'*.",
        endFlow: "De acuerdo. Si necesitas algo más, aquí estoy para ayudarte. ¡Que tengas un excelente día! 😊",
        rescheduleInfo: "Para reprogramar tu cita, por favor contacta directamente a la clínica por teléfono. ¡Pronto podrás hacerlo desde aquí! 📞",
        reminderConfirmationPrompt: () => `\n\n¿Todo en orden para asistir? Por favor, responde:\n\n*1.* ¡Sí, confirmo mi asistencia! ✅\n*2.* Necesito reagendar mi cita 🗓️\n*3.* Tengo otra consulta ❓\n\n*Recuerda:* Si no respondes hoy, tu cita podría ser cancelada para dar espacio a otro paciente.`,
        reminderConfirmed: "¡Excelente! Hemos confirmado tu asistencia. ¡Te esperamos con todo listo! 😁",
        reminderStartReschedule: "Entendido. He cancelado tu cita actual para que puedas elegir un nuevo horario que te funcione mejor. Vamos a ello.",
    },
    scheduling: {
        noServices: "Lo siento, parece que no tenemos servicios disponibles para agendar en este momento. Por favor, contacta a la clínica directamente. 📞",
        selectService: (patientName, services) => {
            const serviceListText = services.map((s, i) => `*${i + 1}.* ${s.name}`).join('\n');
            return `¡Hola, ${patientName}! Qué bueno verte. 😊 ¿Para cuál de estos servicios o tratamientos te gustaría agendar una cita?\n\n${serviceListText}\n\nPor favor, responde con el *número* o el *nombre* del servicio.`;
        },
        noDoctors: "En este momento no encuentro doctores disponibles para agendar. Te recomiendo contactar a la clínica directamente para que te ayuden. 📞",
        noSpecialistDoctors: (serviceName) => `Actualmente no encuentro especialistas en *${serviceName}* con agenda abierta. Por favor, contacta a la clínica para más información.`,
        noAvailabilityForDoctor: (doctorName) => `El/la Dr(a). *${doctorName}* no tiene fechas disponibles próximamente en la agenda. ¿Te gustaría intentar con otro doctor o contactar a la clínica?`,
        selectDay: (service, doctorName, days) => {
            const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
            return `¡Perfecto! Tu cita para *"${service}"* será con el/la Dr(a). *${doctorName}*.\n\nEstos son los próximos días disponibles. ¿Cuál te queda mejor? 🗓️\n\n${daysListText}\n\nPor favor, responde con el *número* de la opción.`;
        },
        selectDayForTreatment: (service, doctorName, days) => {
            const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
            return `¡Genial! Como estás en tratamiento de *"${service}"*, tu cita de control será con tu especialista, el/la Dr(a). *${doctorName}*.\n\n¿Cuál de los siguientes días te viene bien? 🗓️\n\n${daysListText}\n\nPor favor, responde con el *número* de la opción.`;
        },
        selectDoctor: (doctors) => {
            const doctorListText = doctors.map((d, i) => `*${i + 1}.* ${d.name}`).join('\n');
            return `¡Claro! Tenemos a estos excelentes profesionales. ¿Con quién te gustaría agendar?\n\n${doctorListText}\n\nPor favor, responde con el *número* del doctor. 👨‍⚕️👩‍⚕️`;
        },
        selectDayWithDoctor: (doctorName, days) => {
            const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
            return `¡Excelente elección! Tu cita será con el/la Dr(a). *${doctorName}*.\n\n¿Qué día de los siguientes prefieres? 🗓️\n\n${daysListText}\n\nPor favor, responde con el *número* de la opción.`;
        },
        selectTimeSlot: "Muy bien, ¿en qué parte del día te gustaría tu cita? ☀️🌙\n\n*1.* Mañana (9am - 12pm)\n*2.* Tarde (2pm - 6pm)\n\nPor favor, responde con el *número*.",
        confirmFinalTime: (finalAppointmentTime) => {
            const formattedTime = finalAppointmentTime.toLocaleTimeString('es-CO', { timeStyle: 'short' });
            return `¡Perfecto! Encontré un espacio para ti a las *${formattedTime}*. 👍\n\n¿Confirmamos la cita a esta hora?\nResponde *"sí"* para agendar o *"no"* para ver otras opciones.`;
        },
        noAvailabilityForSlotSuggestingAlternative: (searchedBlock, alternativeBlock) => {
            const blockSpanish = searchedBlock === 'morning' ? 'la mañana' : 'la tarde';
            const alternativeBlockSpanish = alternativeBlock === 'morning' ? 'la mañana' : 'la tarde';
            return `No encontré espacios disponibles en *${blockSpanish}*. ¿Te gustaría que busque un horario en *${alternativeBlockSpanish}*? Responde *'1'* para buscar en ${alternativeBlockSpanish} o escribe *'menu'* para elegir otro día.`;
        },
        timeNotAvailable: "Lo siento, esa hora tampoco está disponible. 😔 ¿Probamos con otra opción o prefieres empezar de nuevo con *'menu'*?",
        suggestAlternativeTimes: (slots) => {
            const slotsText = slots.map((slot, index) => `*${index + 1}.* ${slot.toLocaleTimeString('es-CO', { timeStyle: 'short' })}`).join('\n');
            return `Entendido. Aquí tienes otras horas disponibles para ese día:\n\n${slotsText}\n\nPor favor, responde con el número de la opción que prefieres.`;
        },
        noMoreSlots: "Lo siento, no encontré más horarios disponibles para ese día. Te sugiero intentar con otra fecha. Escribe *'menu'* para empezar de nuevo. 🗓️",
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
            return `¡Cita confirmada! ✅\n\n*Paciente:* ${patientName}\n*Servicio:* ${service}\n*Doctor(a):* ${doctorName}\n*Fecha:* ${formattedDateTime}\n\n¡Te esperamos en ${clinicName}!`;
        }
    }
};

module.exports = responses;
