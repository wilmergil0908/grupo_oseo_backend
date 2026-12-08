const pool = require('../config/db');
const { analizarMensajePaciente } = require('../services/gemini.service');

const enviarWhatsAppTwilio = async ({ para, desde, mensaje }) => {
  const accountSid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const authToken = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const from = desde || process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+17372212163';

  if (!accountSid || !authToken) {
    throw new Error('Faltan TWILIO_ACCOUNT_SID o TWILIO_AUTH_TOKEN en .env (reinicia nodemon con rs)');
  }

  const textoSeguro = String(mensaje || '').trim().slice(0, 1500);
  if (!textoSeguro) {
    throw new Error('El texto de respuesta generado está vacío');
  }

  const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
  const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString('base64');

  const body = new URLSearchParams({
    From: from,
    To: para,
    Body: textoSeguro
  });

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: body.toString()
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(`Twilio rechazó el envío (${response.status}): ${data.message || JSON.stringify(data)} [código ${data.code || 'N/A'}]`);
  }

  console.log(`[Twilio] Enviado a WhatsApp (SID: ${data.sid} | estado: ${data.status} | largo: ${textoSeguro.length} chars)`);
  return data;
};

const recibirMensajeTwilio = async (req, res) => {
  // 1. Responder de inmediato a Twilio para evitar timeout de 15 segundos
  res.type('text/xml').status(200).send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');

  const inicio = Date.now();
  const remitenteWhatsApp = (req.body.From || '').trim(); // ej: whatsapp:+584142757180
  const numeroTwilio = (req.body.To || '').trim();        // ej: whatsapp:+17372212163
  const telefono = remitenteWhatsApp.replace(/\D/g, '');  // ej: 584142757180
  const textoPaciente = (req.body.Body || '').trim();
  const cantidadArchivos = Number(req.body.NumMedia || 0);

  if (!telefono || !remitenteWhatsApp) return;

  try {
    if (cantidadArchivos > 0 && !textoPaciente) {
      await enviarWhatsAppTwilio({
        para: remitenteWhatsApp,
        desde: numeroTwilio,
        mensaje: 'Hola, por ahora solo puedo procesar mensajes de texto. Por favor escríbeme cómo te sientes o tu consulta.'
      });
      return;
    }

    console.log(`[Twilio] Mensaje recibido de ${telefono}: "${textoPaciente}"`);

    // 2. Buscar paciente activo en MySQL
    const [pacientes] = await pool.query(
      'SELECT * FROM pacientes WHERE telefono_whatsapp = ? AND activo = 1 LIMIT 1',
      [telefono]
    );

    if (pacientes.length === 0) {
      await enviarWhatsAppTwilio({
        para: remitenteWhatsApp,
        desde: numeroTwilio,
        mensaje: 'Hola, bienvenido a Grupo OSEO. Tu número aún no aparece registrado como paciente activo. Por favor comunícate con recepción.'
      });
      return;
    }

    const paciente = pacientes[0];

    // 3. Buscar tratamiento activo más reciente
    const [tratamientos] = await pool.query(
      `SELECT * FROM tratamientos
       WHERE id_paciente = ? AND estado = 'activo'
       ORDER BY creado_en DESC LIMIT 1`,
      [paciente.id_paciente]
    );

    if (tratamientos.length === 0) {
      await enviarWhatsAppTwilio({
        para: remitenteWhatsApp,
        desde: numeroTwilio,
        mensaje: `Hola ${paciente.nombre_completo}, no encontramos un tratamiento activo asociado a tu ficha en Grupo OSEO.`
      });
      return;
    }

    const tratamiento = tratamientos[0];

    // 4. Analizar con Gemini
    const analisis = await analizarMensajePaciente({
      paciente,
      tratamiento,
      mensaje: textoPaciente
    });

    const nivelesValidos = ['normal', 'seguimiento', 'urgente'];
    const nivelAlerta = nivelesValidos.includes(analisis?.nivel_alerta)
      ? analisis.nivel_alerta
      : 'seguimiento';

    const cumplioToma =
      analisis?.cumplio_toma === 1 || analisis?.cumplio_toma === 0
        ? analisis.cumplio_toma
        : null;

    const respuestaBot =
      String(analisis?.respuesta_bot || '').trim() ||
      'Recibimos tu mensaje en Grupo OSEO y ya quedó registrado en tu historial médico.';

    // 5. Guardar en registro_control
    await pool.query(
      `INSERT INTO registro_control
       (id_tratamiento, id_paciente, tipo_entrada, mensaje_paciente, respuesta_bot, cumplio_toma, nivel_alerta)
       VALUES (?, ?, 'texto', ?, ?, ?, ?)`,
      [
        tratamiento.id_tratamiento,
        paciente.id_paciente,
        textoPaciente,
        respuestaBot,
        cumplioToma,
        nivelAlerta
      ]
    );

    // 6. Crear orden en logistica_delivery si solicitó reposición
    if (analisis?.solicita_delivery) {
      await pool.query(
        `INSERT INTO logistica_delivery
         (id_paciente, id_tratamiento, medicamento_solicitado, direccion_entrega)
         VALUES (?, ?, ?, ?)`,
        [
          paciente.id_paciente,
          tratamiento.id_tratamiento,
          tratamiento.medicamento,
          paciente.direccion || 'Dirección pendiente por confirmar'
        ]
      );
    }

    // 7. Enviar respuesta por API REST de Twilio
    await enviarWhatsAppTwilio({
      para: remitenteWhatsApp,
      desde: numeroTwilio,
      mensaje: respuestaBot
    });

    const segundos = ((Date.now() - inicio) / 1000).toFixed(2);
    console.log(`[Twilio] Flujo completo para ${paciente.nombre_completo} en ${segundos}s (alerta: ${nivelAlerta})`);
  } catch (error) {
    console.error('[Twilio] ERROR:', error.message);
  }
};

module.exports = { recibirMensajeTwilio };