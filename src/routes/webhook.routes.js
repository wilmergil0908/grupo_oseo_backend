const { Router } = require('express');
const { recibirMensajeTwilio } = require('../controllers/twilio.controller');

const router = Router();

// Twilio WhatsApp Sandbox
router.post('/twilio', recibirMensajeTwilio);

module.exports = router;