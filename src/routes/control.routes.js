const { Router } = require('express');
const {
  listarRegistros,
  crearRegistro,
  marcarAtendido
} = require('../controllers/control.controller');

const router = Router();

router.get('/', listarRegistros);
router.post('/', crearRegistro);
router.patch('/:id/atender', marcarAtendido);

module.exports = router;