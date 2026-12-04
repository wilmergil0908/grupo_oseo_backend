const pool = require('../config/db');

const listarMedicos = async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id_medico, nombre_completo, especialidad, email, telefono, rol, activo FROM medicos WHERE activo = 1'
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

const crearMedico = async (req, res) => {
  try {
    const { nombre_completo, especialidad, email, password_hash, telefono, rol } = req.body;

    if (!nombre_completo || !especialidad || !email || !password_hash) {
      return res.status(400).json({ ok: false, mensaje: 'Faltan campos obligatorios' });
    }

    const [result] = await pool.query(
      `INSERT INTO medicos (nombre_completo, especialidad, email, password_hash, telefono, rol)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [nombre_completo, especialidad, email, password_hash, telefono || null, rol || 'medico']
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Médico registrado correctamente',
      id_medico: result.insertId
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { listarMedicos, crearMedico };
