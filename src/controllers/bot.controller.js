const pool = require('../config/db');
const { analizarMensajePaciente } = require('../services/gemini.service');

const procesarMensaje = async (req, res) => {
  try {
    const { telefono_whatsapp, mensaje, tipo_entrada } = req.body;

    if (!telefono_whatsapp || !mensaje) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Debes enviar telefono_whatsapp y mensaje'
      });
    }

    // 1. Buscar al paciente por su número de WhatsApp
    const [pacientes] = await pool.query(
      'SELECT * FROM pacientes WHERE telefono_whatsapp = ? AND activo = 1 LIMIT 1',
      [telefono_whatsapp]
    );

    if (pacientes.length === 0) {
      return res.status(404).json({
        ok: false,
        mensaje: 'No existe un paciente activo con ese número de WhatsApp'
      });
    }

    const paciente = pacientes[0];

    // 2. Buscar su tratamiento activo más reciente
    const [tratamientos] = await pool.query(
      `SELECT * FROM tratamientos
       WHERE id_paciente = ? AND estado = 'activo'
       ORDER BY creado_en DESC LIMIT 1`,
      [paciente.id_paciente]
    );

    if (tratamientos.length === 0) {
      return res.status(404).json({
        ok: false,
        mensaje: 'El paciente no tiene un tratamiento activo registrado'
      });
    }

    const tratamiento = tratamientos[0];

    // 3. Analizar el mensaje con Gemini
    const analisis = await analizarMensajePaciente({ paciente, tratamiento, mensaje });

    const nivelesValidos = ['normal', 'seguimiento', 'urgente'];
    const nivelAlerta = nivelesValidos.includes(analisis.nivel_alerta)
      ? analisis.nivel_alerta
      : 'seguimiento';

    const cumplioToma =
      analisis.cumplio_toma === 1 || analisis.cumplio_toma === 0
        ? analisis.cumplio_toma
        : null;

    // 4. Guardar la interacción en registro_control
    const [controlResult] = await pool.query(
      `INSERT INTO registro_control
       (id_tratamiento, id_paciente, tipo_entrada, mensaje_paciente, respuesta_bot, cumplio_toma, nivel_alerta)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        tratamiento.id_tratamiento,
        paciente.id_paciente,
        tipo_entrada || 'texto',
        mensaje,
        analisis.respuesta_bot,
        cumplioToma,
        nivelAlerta
      ]
    );

    // 5. Si pidió reposición de medicina, crear solicitud en logistica_delivery
    let idDelivery = null;
    if (analisis.solicita_delivery) {
      const [deliveryResult] = await pool.query(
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
      idDelivery = deliveryResult.insertId;
    }

    res.status(201).json({
      ok: true,
      id_registro: controlResult.insertId,
      id_delivery: idDelivery,
      paciente: paciente.nombre_completo,
      tratamiento: tratamiento.medicamento,
      analisis: {
        respuesta_bot: analisis.respuesta_bot,
        cumplio_toma: cumplioToma,
        nivel_alerta: nivelAlerta,
        solicita_delivery: Boolean(analisis.solicita_delivery)
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { procesarMensaje };