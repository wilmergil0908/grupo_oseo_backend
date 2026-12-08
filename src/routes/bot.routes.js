const { Router } = require('express');
const { procesarMensaje } = require('../controllers/bot.controller');

const router = Router();

router.post('/mensaje', procesarMensaje);

module.exports = router;