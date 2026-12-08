const express = require('express');
const cors = require('cors');
require('dotenv').config();

const pool = require('./config/db');
const medicosRoutes = require('./routes/medicos.routes');
const pacientesRoutes = require ('./routes/pacientes.routes');
const tratamientosRoutes = require ('./routes/tratamientos.routes');
const controlRoutes = require ('./routes/control.routes');
const deliveryRoutes = require ('./routes/delivery.routes');
const botRoutes = require ('./routes/bot.routes');
const webhookRoutes = require ('./routes/webhook.routes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({extended: true}));
app.use('/api/webhook', webhookRoutes);

// Ruta de prueba para verificar servidor + MySQL
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT NOW() AS fecha_servidor');
    res.json({
      ok: true,
      mensaje: 'Servidor Grupo OSEO activo y conectado a MySQL',
      fecha_db: rows[0].fecha_servidor
    });
  } catch (error) {
    res.status(500).json({
      ok: false,
      mensaje: 'Error al conectar con MySQL',
      error: error.message
    });
  }
});


// Rutas del sistema
app.use('/api/medicos', medicosRoutes)
app.use('/api/pacientes', pacientesRoutes);
app.use('/api/tratamientos', tratamientosRoutes)
app.use('/api/control', controlRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/bot/', botRoutes);



app.listen(PORT, () => {
  console.log(`Servidor Grupo OSEO corriendo en http://localhost:${PORT}`);
});
