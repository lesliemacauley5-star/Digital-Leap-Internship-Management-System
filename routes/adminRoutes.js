const express = require('express');
const { body } = require('express-validator');
const { requireAuth, requireRole } = require('../middleware/auth');
const adminController = require('../controllers/adminController');

const router = express.Router();

router.get('/admin/users', requireAuth, requireRole('admin', 'coordinator'), adminController.showAdminUsers);
router.post(
  '/admin/users/create',
  requireAuth,
  requireRole('admin', 'coordinator'),
  [
    body('full_name').trim().isLength({ min: 3, max: 100 }).withMessage('Enter a full name (3-100 characters).'),
    body('email').trim().isEmail().withMessage('Enter a valid email address.'),
    body('role').isIn(['mentor', 'supervisor', 'coordinator', 'admin']).withMessage('Select a valid staff role.'),
  ],
  adminController.createStaffAccount
);
router.post('/admin/users/:id/toggle', requireAuth, requireRole('admin', 'coordinator'), adminController.toggleUserStatus);
router.post('/admin/users/:id/unlock', requireAuth, requireRole('admin', 'coordinator'), adminController.unlockAccount);

router.post(
  '/admin/organizations/create',
  requireAuth,
  requireRole('admin', 'coordinator'),
  [
    body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Enter an organisation name.'),
    body('sector').trim().isLength({ min: 2, max: 100 }).withMessage('Enter the industry sector.'),
    body('org_type').isIn(['Private company', 'Public company', 'Government agency', 'NGO', 'University', 'Media house', 'Bank']).withMessage('Select a valid organisation type.'),
    body('address').trim().isLength({ min: 3, max: 200 }).withMessage('Enter the street address.'),
    body('phone').trim().isLength({ min: 5, max: 40 }).withMessage('Enter a contact phone number.'),
    body('contact_person').trim().isLength({ min: 2, max: 100 }).withMessage('Enter a contact person name.'),
  ],
  adminController.createHostOrg
);

router.get('/admin/settings', requireAuth, requireRole('admin'), adminController.showSettings);
router.post('/admin/settings', requireAuth, requireRole('admin'), adminController.saveSettings);

module.exports = router;
