const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const logController = require('../controllers/logController');

const router = express.Router();

router.get('/logs', requireAuth, logController.showLogBook);
router.get('/logs/new', requireAuth, requireRole('student'), logController.showNewLogForm);
router.post('/logs', requireAuth, requireRole('student'), logController.saveLogEntry);
router.get('/logs/:id/edit', requireAuth, requireRole('student'), logController.showEditLogForm);
router.post('/logs/:id/edit', requireAuth, requireRole('student'), logController.saveLogEntry);

// Host Organisation Supervisor (or Coordinator/Admin) comments & signs off (locks entry)
router.post('/logs/:id/review', requireAuth, requireRole('supervisor', 'coordinator', 'admin'), logController.reviewLogEntry);

// Typed PDF export of the entire log book (with both logos)
router.get('/logs/pdf/:placementId', requireAuth, logController.exportLogbookPdf);

module.exports = router;
