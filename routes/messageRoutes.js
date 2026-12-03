const express = require('express');
const { requireAuth } = require('../middleware/auth');
const messageController = require('../controllers/messageController');

const router = express.Router();

router.get('/messages', requireAuth, messageController.showMessages);
router.post('/messages/:placementId', requireAuth, messageController.postMessage);

module.exports = router;
