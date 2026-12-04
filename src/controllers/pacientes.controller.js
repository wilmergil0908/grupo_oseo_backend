const pool = require('../config/db');

const listarPacientes = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.*, m.nombre_completo AS medico_asignado
       FROM pacientes p
       INNER JOIN medicos m ON p.id_medico = m.id_medico
       WHERE p.activo = 1`
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

const crearPaciente = async (req, res) => {
  try {
    const { id_medico, cedula, nombre_completo, telefono_whatsapp, edad, direccion } = req.body;

    if (!id_medico || !cedula || !nombre_completo || !telefono_whatsapp) {
      return res.status(400).json({ ok: false, mensaje: 'Faltan campos obligatorios' });
    }

    const [result] = await pool.query(
      `INSERT INTO pacientes (id_medico, cedula, nombre_completo, telefono_whatsapp, edad, direccion)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_medico, cedula, nombre_completo, telefono_whatsapp, edad || null, direccion || null]
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Paciente registrado correctamente',
      id_paciente: result.insertId
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { listarPacientes, crearPaciente };