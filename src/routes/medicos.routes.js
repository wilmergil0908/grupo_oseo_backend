const { Router } = require('express');
const { listarMedicos, crearMedico } = require('../controllers/medicos.controller');

const router = Router();

router.get('/', listarMedicos);
router.post('/', crearMedico);

module.exports = router;