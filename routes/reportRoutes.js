const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const reportController = require('../controllers/reportController');

const router = express.Router();

router.get('/reports', requireAuth, reportController.showReports);
router.post('/reports/upload', requireAuth, requireRole('student'), reportController.handleReportUpload);
router.get('/reports/:id/download', requireAuth, reportController.downloadReport);
router.post('/reports/:id/review', requireAuth, requireRole('mentor', 'coordinator', 'admin'), reportController.reviewReport);

module.exports = router;
