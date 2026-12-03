const express = require('express');
const { body } = require('express-validator');
const { requireAuth } = require('../middleware/auth');
const profileController = require('../controllers/profileController');

const router = express.Router();

router.get('/profile', requireAuth, profileController.showMyProfile);
router.post(
  '/profile',
  requireAuth,
  [
    body('full_name').trim().isLength({ min: 3, max: 100 }).withMessage('Full name must be between 3 and 100 characters.'),
    body('phone').optional({ checkFalsy: true }).trim().isLength({ max: 40 }).withMessage('Phone number is too long (max 40 characters).'),
    body('headline').optional({ checkFalsy: true }).trim().isLength({ max: 120 }).withMessage('Headline must be 120 characters or fewer.'),
    body('bio').optional({ checkFalsy: true }).trim().isLength({ max: 1200 }).withMessage('Bio must be 1,200 characters or fewer.'),
    body('skills').optional({ checkFalsy: true }).trim().isLength({ max: 300 }).withMessage('Skills list must be 300 characters or fewer.'),
    body('interests').optional({ checkFalsy: true }).trim().isLength({ max: 300 }).withMessage('Interests must be 300 characters or fewer.'),
    body('location').optional({ checkFalsy: true }).trim().isLength({ max: 100 }).withMessage('Location must be 100 characters or fewer.'),
    body('website_url')
      .optional({ checkFalsy: true })
      .trim()
      .isURL({ protocols: ['http', 'https'], require_protocol: true })
      .withMessage('Portfolio / LinkedIn URL must start with http:// or https://.'),
  ],
  profileController.updateMyProfile
);

router.post('/profile/photo', requireAuth, profileController.uploadMyPhoto);
router.post('/profile/photo/remove', requireAuth, profileController.removeMyPhoto);
router.post('/profile/password', requireAuth, profileController.changeMyPassword);
router.get('/profile/avatar/:id', requireAuth, profileController.serveAvatar);

router.get('/people', requireAuth, profileController.showDirectory);
router.get('/profile/:id', requireAuth, profileController.showPublicProfile);

module.exports = router;
