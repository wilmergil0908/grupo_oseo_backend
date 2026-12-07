const { Router } = require('express');
const {
  listarDeliveries,
  crearDelivery,
  actualizarEstadoDelivery
} = require('../controllers/delivery.controller');

const router = Router();

router.get('/', listarDeliveries);
router.post('/', crearDelivery);
router.patch('/:id/estado', actualizarEstadoDelivery);

module.exports = router;