const express = require('express');
const { requireAuth } = require('../middleware/auth');
const notificationController = require('../controllers/notificationController');

const router = express.Router();

router.get('/notifications', requireAuth, notificationController.showNotifications);
router.post('/notifications/:id/read', requireAuth, notificationController.markRead);
router.post('/notifications/read-all', requireAuth, notificationController.markAllRead);

module.exports = router;
