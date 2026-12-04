const { Router } = require('express');
const { listarPacientes, crearPaciente } = require('../controllers/pacientes.controller');

const router = Router();

router.get('/', listarPacientes);
router.post('/', crearPaciente);

module.exports = router;