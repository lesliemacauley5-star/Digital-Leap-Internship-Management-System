const express = require('express');
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { loginRateLimiter } = require('../middleware/security');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/login', authController.showLogin);
router.post('/login', loginRateLimiter, authController.handleLogin);

router.get('/register', authController.showRegister);
router.post(
  '/register',
  [
    body('full_name').trim().isLength({ min: 3, max: 100 }).withMessage('Enter your full name (3-100 characters).'),
    body('email').trim().isEmail().withMessage('Enter a valid email address.'),
    body('student_no').trim().isLength({ min: 5, max: 30 }).withMessage('Enter a valid Student ID (e.g. LUCT/SL/2026/015).'),
    body('programme_id').isInt({ min: 1 }).withMessage('Select your academic programme.'),
    body('credits_completed').isInt({ min: 0, max: 200 }).withMessage('Completed credits must be between 0 and 200.'),
    body('gpa').isFloat({ min: 0, max: 4 }).withMessage('GPA must be between 0.00 and 4.00.'),
  ],
  authController.handleRegister
);

router.post('/logout', requireAuth, authController.handleLogout);

module.exports = router;
