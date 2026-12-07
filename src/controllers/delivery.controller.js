const pool = require('../config/db');

const ESTADOS_VALIDOS = ['pendiente', 'preparando', 'en_camino', 'entregado', 'cancelado'];

// Listar pedidos de farmacia (permite filtrar por ?estado=pendiente)
const listarDeliveries = async (req, res) => {
  try {
    const { estado } = req.query;
    let query = `
      SELECT d.*, p.nombre_completo AS paciente, p.telefono_whatsapp, t.dosis
      FROM logistica_delivery d
      INNER JOIN pacientes p ON d.id_paciente = p.id_paciente
      INNER JOIN tratamientos t ON d.id_tratamiento = t.id_tratamiento
    `;
    const params = [];

    if (estado) {
      query += ' WHERE d.estado_despacho = ?';
      params.push(estado);
    }

    query += ' ORDER BY d.fecha_solicitud DESC';

    const [rows] = await pool.query(query, params);
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

// Crear una solicitud de despacho
const crearDelivery = async (req, res) => {
  try {
    const { id_paciente, id_tratamiento, medicamento_solicitado, direccion_entrega } = req.body;

    if (!id_paciente || !id_tratamiento || !medicamento_solicitado || !direccion_entrega) {
      return res.status(400).json({ ok: false, mensaje: 'Faltan campos obligatorios' });
    }

    const [result] = await pool.query(
      `INSERT INTO logistica_delivery
       (id_paciente, id_tratamiento, medicamento_solicitado, direccion_entrega)
       VALUES (?, ?, ?, ?)`,
      [id_paciente, id_tratamiento, medicamento_solicitado, direccion_entrega]
    );

    res.status(201).json({
      ok: true,
      mensaje: 'Solicitud de delivery creada',
      id_delivery: result.insertId
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

// Actualizar el estado del despacho desde farmacia
const actualizarEstadoDelivery = async (req, res) => {
  try {
    const { id } = req.params;
    const { estado_despacho } = req.body;

    if (!ESTADOS_VALIDOS.includes(estado_despacho)) {
      return res.status(400).json({
        ok: false,
        mensaje: `Estado inválido. Valores permitidos: ${ESTADOS_VALIDOS.join(', ')}`
      });
    }

    const [result] = await pool.query(
      'UPDATE logistica_delivery SET estado_despacho = ? WHERE id_delivery = ?',
      [estado_despacho, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, mensaje: 'Solicitud de delivery no encontrada' });
    }

    res.json({ ok: true, mensaje: `Estado actualizado a '${estado_despacho}'` });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
};

module.exports = { listarDeliveries, crearDelivery, actualizarEstadoDelivery };