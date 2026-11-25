const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const managementController = require('../controllers/managementController');

const router = express.Router();

router.get('/management', requireAuth, requireRole('admin', 'coordinator'), managementController.showManagement);
router.get('/management/export/csv', requireAuth, requireRole('admin', 'coordinator'), managementController.exportCsv);
router.get('/management/export/pdf', requireAuth, requireRole('admin', 'coordinator'), managementController.exportPdf);

// Audit Log — strictly Admin only!
router.get('/audit', requireAuth, requireRole('admin'), managementController.showAuditLog);

module.exports = router;
