
const responses = {
    general: {
        error: "Lo siento, tuve un problema al procesar tu solicitud. Por favor, intenta de nuevo o contacta directamente a la clínica.",
        greeting: (templates, patientName, clinicName) => {
            let message = templates.greeting
              ? templates.greeting.replace('{paciente}', patientName).replace('{clinica}', clinicName)
              : `¡Hola, ${patientName || 'qué tal'}! Soy SORO™, tu asistente virtual. ¿En qué puedo ayudarte hoy?`;
            message += "\n\nPuedes escribir *'menu'* para ver las opciones.";
            return message;
        },
        unrecognized: "No estoy seguro de cómo ayudarte con eso. Intenta reformular tu pregunta o escribe *'menu'* para ver las opciones disponibles.",
        invalidOption: "Opción no válida. Por favor, elige un *número* de la lista o escribe el *nombre exacto*.",
        invalidTimeSlot: "Opción no válida. Por favor, elige *'1'* para la mañana o *'2'* para la tarde.",
        unclearConfirmation: "No entendí tu respuesta. Por favor, responde 'sí' para confirmar o 'no' para ver otras opciones. Para reiniciar, escribe *'menu'*.",
        escalateToAgent: "Entendido. No encontré una respuesta precisa para tu consulta. Un agente de la clínica se pondrá en contacto contigo en unos minutos para ayudarte personalmente."
    },
    commands: {
        menu: (clinicName) => `Hola, soy SORO™, tu asistente virtual en ${clinicName || 'la clínica'}. ¿Cómo puedo ayudarte?\n\n*1.* Agendar cita\n*2.* Consultar tratamientos\n*3.* Ya tengo una cita\n*4.* Preguntar otra cosa\n\nPor favor, responde con el número de la opción que deseas.`,
        askAnything: "Claro, ¿cuál es tu pregunta? Intentaré responder con la información que tengo.",
    },
    info: {
        listServicesAndAskToSchedule: (services) => {
            const serviceListText = services.map(s => `• ${s.name}`).join('\n');
            return `¡Claro! Estos son los principales servicios y tratamientos que ofrecemos:\n\n${serviceListText}\n\n¿Te gustaría agendar una cita para alguno de estos servicios? Responde *'sí'* o hazme otra pregunta.`;
        }
    },
    managing: {
        notAvailable: "Por ahora, para gestionar tu cita (reprogramar, cancelar o consultar), por favor, contacta directamente a la clínica. ¡Pronto podrás hacerlo desde aquí!",
        noUpcomingAppointments: "No encontré citas programadas a tu nombre en el futuro. ¿Te gustaría agendar una nueva? Puedes escribir *'menu'* para ver las opciones.",
        menu: "¡Claro! ¿Qué te gustaría hacer con tus citas?\n\n*1.* Consultar mis próximas citas\n*2.* Cancelar una cita\n*3.* Reprogramar una cita\n\nPor favor, responde con el número de la opción que deseas.",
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
            return `Por favor, selecciona el número de la cita que deseas cancelar:\n\n${appointmentList}`;
        },
        selectAppointmentToReschedule: (appointments) => {
            const appointmentList = appointments.map((apt, index) => {
                const date = new Date(apt.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
                const time = new Date(apt.startDateTime).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
                return `*${index + 1}.* ${apt.service} - ${date} a las ${time}`;
            }).join('\n');
            return `Entendido. Por favor, selecciona el número de la cita que deseas reprogramar:\n\n${appointmentList}`;
        },
        cancellationConfirmed: (appointment) => {
            const date = new Date(appointment.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
            return `Tu cita para *${appointment.service}* del día ${date} ha sido cancelada exitosamente.`;
        },
        rescheduleConfirmed: (appointment) => {
            const date = new Date(appointment.startDateTime).toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
            return `Ok, he cancelado tu cita para *${appointment.service}* del día ${date}. Ahora, vamos a agendar la nueva fecha.`;
        },
        askToReschedule: "¿Te gustaría agendar una nueva cita? Responde *'sí'* o *'no'*.",
        endFlow: "Entendido. Si necesitas algo más, no dudes en escribirme. ¡Que tengas un buen día!",
        rescheduleInfo: "Por ahora, para reprogramar tu cita, por favor contacta directamente a la clínica por teléfono. ¡Pronto podrás hacerlo desde aquí!",
        reminderConfirmationPrompt: () => `\n\n¿Podrás asistir? responde:\n\n*1.* Para Confirmar la Asistencia\n*2.* Para Reagendar la Cita\n*3.* Si tienes otra consulta\n\n*⚠ Si no respondes antes de las 11:59 p.m., asumiremos que no podrás asistir.*`,
        reminderConfirmed: "¡Excelente! Hemos confirmado tu asistencia. ¡Te esperamos!",
        reminderStartReschedule: "Entendido, vamos a reagendar tu cita. He cancelado la cita actual para que puedas elegir una nueva fecha.",
    },
    scheduling: {
        noServices: "Lo siento, no hay servicios disponibles para agendar en este momento. Por favor, contacta directamente a la clínica.",
        selectService: (patientName, services) => {
            const serviceListText = services.map((s, i) => `*${i + 1}.* ${s.name}`).join('\n');
            return `¡Hola, ${patientName}! Qué bueno verte. ¿Cuál de los siguientes servicios te gustaría agendar?\n\n${serviceListText}\n\nPor favor, responde con el *número* o el *nombre* del servicio.`;
        },
        noDoctors: "Lo siento, no hay doctores disponibles para agendar en este momento. Por favor, contacta a la clínica directamente.",
        noSpecialistDoctors: (serviceName) => `Lo siento, parece que no hay doctores especialistas en *${serviceName}* disponibles en este momento. Por favor, contacta a la clínica para más información.`,
        noAvailabilityForDoctor: (doctorName) => `El Dr. *${doctorName}* no tiene días disponibles próximamente. Por favor, contacta a la clínica.`,
        selectDay: (service, doctorName, days) => {
            const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
            return `Perfecto. Tu cita para *"${service}"* será con *${doctorName}*.\n\n¿Cuál de los siguientes días prefieres?\n\n${daysListText}\n\nPor favor, responde con el *número* de la opción.`;
        },
        selectDayForTreatment: (service, doctorName, days) => {
            const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
            return `¡Perfecto! Como tienes un tratamiento activo para *"${service}"*, tu cita será con tu especialista, *${doctorName}*.\n\n¿Cuál de los siguientes días prefieres para tu control?\n\n${daysListText}\n\nPor favor, responde con el *número* de la opción.`;
        },
        selectDoctor: (doctors) => {
            const doctorListText = doctors.map((d, i) => `*${i + 1}.* ${d.name}`).join('\n');
            return `Claro. ¿Con qué doctor te gustaría agendar tu cita?\n\n${doctorListText}\n\nPor favor, responde con el *número* del doctor.`;
        },
        selectDayWithDoctor: (doctorName, days) => {
            const daysListText = days.map((d, i) => `*${i + 1}.* ${d.label}`).join('\n');
            return `¡Excelente elección! Agendaremos con *${doctorName}*.\n\n¿Cuál de los siguientes días prefieres?\n\n${daysListText}\n\nPor favor, responde con el *número* de la opción.`;
        },
        selectTimeSlot: "¿En qué horario prefieres tu cita?\n\n*1.* Mañana (9am - 12pm)\n*2.* Tarde (2pm - 6pm)\n\nPor favor, responde con el *número* de la opción.",
        confirmFinalTime: (finalAppointmentTime) => {
            const formattedTime = finalAppointmentTime.toLocaleTimeString('es-CO', { timeStyle: 'short' });
            return `¡Perfecto! Encontré un espacio disponible para ti a las *${formattedTime}*. \n\n¿Confirmas la cita a esta hora?\nResponde *"sí"* para confirmar o *"no"* para ver otras opciones.`;
        },
        noAvailabilityForSlotSuggestingAlternative: (searchedBlock, alternativeBlock) => {
            const blockSpanish = searchedBlock === 'morning' ? 'la mañana' : 'la tarde';
            const alternativeBlockSpanish = alternativeBlock === 'morning' ? 'la mañana' : 'la tarde';
            return `Lo siento, no encontré un horario disponible cercano en ${blockSpanish}. ¿Te gustaría que buscara un espacio en ${alternativeBlockSpanish}? Responde *1* para ${alternativeBlockSpanish} o elige otro día escribiendo 'menu'.`;
        },
        timeNotAvailable: "Lo siento, esa hora tampoco está disponible. Por favor, elige otra hora o escribe *'menu'* para empezar de nuevo.",
        suggestAlternativeTimes: (slots) => {
            const slotsText = slots.map((slot, index) => `*${index + 1}.* ${slot.toLocaleTimeString('es-CO', { timeStyle: 'short' })}`).join('\n');
            return `Entendido. Aquí tienes otras opciones disponibles:\n\n${slotsText}\n\nPor favor, responde con el número de la opción que prefieres.`;
        },
        noMoreSlots: "Lo siento, no encontré más horarios disponibles para hoy. Por favor, intenta agendar para otro día escribiendo 'menu'.",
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
            return `¡Listo, ${patientName}! Tu cita ha sido agendada con ${doctorName} el ${formattedDateTime}. ¡Te esperamos!`;
        }
    }
};

module.exports = responses;

    