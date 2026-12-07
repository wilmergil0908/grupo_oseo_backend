const pool = require('../config/db');

// Listar registros de control (permite filtrar por ?alerta=urgente o ?atendido=0)
const listarRegistros = async (req, res) => {
  try {
    const { alerta, atendido } = req.query;
    let query = `
      SELECT r.*, p.nombre_completo AS paciente, p.telefono_whatsapp, t.medicamento
      FROM registro_control r
      INNER JOIN pacientes p ON r.id_paciente = p.id_paciente
      INNER JOIN tratamientos t ON r.id_tratamiento = t.id_tratamiento
      WHERE 1=1
    `;
    const params = [];

    if (alerta) {
      query += ' AND r.nivel_alerta = ?';
      params.push(alerta);
    }

    if (atendido !== undefined) {
      query += ' AND r.atendido_medico = ?';
      params.push(atendido);
    }

    query += ' ORDER BY r.fecha_registro DESC';

    const [rows] = await pool.query(query, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

// Crear un registro de interacción/alerta
const crearRegistro = async (req, res) => {
  try {
    const {
      id_tratamiento,
      id_paciente,
      tipo_entrada,
      mensaje_paciente,
      respuesta_bot,
      cumplio_toma,
      nivel_alerta
    } = req.body;

    if (!id_tratamiento || !id_paciente || !mensaje_paciente) {
      return res.status(400).json({ ok: false, mensaje: 'Faltan campos obligatorios' });
    }

    const [result] = await pool.query(
      `INSERT INTO registro_control
       (id_tratamiento, id_paciente, tipo_entrada, mensaje_paciente, respuesta_bot, cumplio_toma, nivel_alerta)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id_tratamiento,
        id_paciente,
        tipo_entrada || 'texto',
        mensaje_paciente,
        respuesta_bot || null,
        cumplio_toma !== undefined ? cumplio_toma : null,
        nivel_alerta || 'normal'
      ]
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Registro de control guardado',
      id_registro: result.insertId
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

// Marcar alerta como atendida por el médico
const marcarAtendido = async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await pool.query(
      'UPDATE registro_control SET atendido_medico = 1 WHERE id_registro = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Registro no encontrado' });
    }

    res.json({ ok: true, mensaje: 'Alerta marcada como atendida' });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { listarRegistros, crearRegistro, marcarAtendido };