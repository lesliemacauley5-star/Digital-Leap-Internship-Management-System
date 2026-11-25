const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const supervisionController = require('../controllers/supervisionController');

const router = express.Router();

router.get('/supervision', requireAuth, requireRole('mentor', 'coordinator', 'admin'), supervisionController.listSupervision);
router.post('/supervision', requireAuth, requireRole('mentor', 'coordinator', 'admin'), supervisionController.createSupervisionRecord);

module.exports = router;
