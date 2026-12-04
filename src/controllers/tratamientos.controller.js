const pool = require('../config/db');

const listarTratamientos = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT t.*, p.nombre_completo AS paciente, p.telefono_whatsapp, m.nombre_completo AS medico
       FROM tratamientos t
       INNER JOIN pacientes p ON t.id_paciente = p.id_paciente
       INNER JOIN medicos m ON t.id_medico = m.id_medico
       ORDER BY t.creado_en DESC`
    );
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

const crearTratamiento = async (req, res) => {
  try {
    const {
      id_paciente,
      id_medico,
      medicamento,
      dosis,
      frecuencia_horas,
      fecha_inicio,
      fecha_fin,
      notas_medicas
    } = req.body;

    if (!id_paciente || !id_medico || !medicamento || !dosis || !frecuencia_horas || !fecha_inicio) {
      return res.status(400).json({ ok: false, mensaje: 'Faltan campos obligatorios' });
    }

    const [result] = await pool.query(
      `INSERT INTO tratamientos
       (id_paciente, id_medico, medicamento, dosis, frecuencia_horas, fecha_inicio, fecha_fin, notas_medicas)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id_paciente,
        id_medico,
        medicamento,
        dosis,
        frecuencia_horas,
        fecha_inicio,
        fecha_fin || null,
        notas_medicas || null
      ]
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Tratamiento prescrito correctamente',
      id_tratamiento: result.insertId
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { listarTratamientos, crearTratamiento };