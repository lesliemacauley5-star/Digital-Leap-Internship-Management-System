const express = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const evaluationController = require('../controllers/evaluationController');

const router = express.Router();

router.get('/evaluations', requireAuth, requireRole('supervisor', 'coordinator', 'admin'), evaluationController.listEvaluations);
router.post('/evaluations', requireAuth, evaluationController.submitEvaluation);

router.get('/assessments', requireAuth, requireRole('mentor', 'coordinator', 'admin'), evaluationController.listAssessments);
router.post('/assessments/:placementId', requireAuth, requireRole('mentor', 'coordinator', 'admin'), evaluationController.saveAssessment);

module.exports = router;
