const express = require('express');
const router = express.Router();
const { check } = require('express-validator');
const authController = require('../controllers/authController');
const auth = require('../middleware/auth'); // We need to create this middleware

// Register
router.post(
  '/register',
  [
    check('name', 'Name is required').not().isEmpty(),
    check('email', 'Please include a valid email').isEmail(),
    check('password', 'Please enter a password with 6 or more characters').isLength({ min: 6 })
  ],
  authController.register
);

// Login
router.post(
  '/login',
  [
    check('email', 'Please include a valid email').isEmail(),
    check('password', 'Password is required').exists()
  ],
  authController.login
);

// Get User (Protected Route Example)
router.get('/me', auth, authController.getMe);

// Update Profile
router.put('/profile', auth, authController.updateProfile);

// Add Skill
router.put('/skills', auth, authController.addSkillToUser);

module.exports = router;
