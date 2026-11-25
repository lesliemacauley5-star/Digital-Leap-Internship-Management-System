const express = require('express');
const { body } = require('express-validator');
const { requireAuth, requireRole } = require('../middleware/auth');
const placementController = require('../controllers/placementController');

const router = express.Router();

router.get('/placements', requireAuth, placementController.listPlacements);

router.post(
  '/placements/apply',
  requireAuth,
  requireRole('student'),
  [
    body('organization_id').isInt({ min: 1 }).withMessage('Select an approved host organisation.'),
    body('track').isIn(['External', 'In-house']).withMessage('Choose External or In-house track.'),
    body('position_title').trim().isLength({ min: 2, max: 120 }).withMessage('Enter a position title.'),
    body('department').trim().isLength({ min: 2, max: 120 }).withMessage('Enter a department.'),
    body('start_date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Enter a valid start date.'),
    body('end_date').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Enter a valid end date.'),
  ],
  placementController.createApplication
);

router.post(
  '/placements/:id/decide',
  requireAuth,
  requireRole('coordinator', 'admin'),
  placementController.decidePlacement
);

module.exports = router;
