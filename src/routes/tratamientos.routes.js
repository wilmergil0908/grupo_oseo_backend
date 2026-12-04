const { Router } = require('express');
const { listarTratamientos, crearTratamiento } = require('../controllers/tratamientos.controller');

const router = Router();

router.get('/', listarTratamientos);
router.post('/', crearTratamiento);

module.exports = router;