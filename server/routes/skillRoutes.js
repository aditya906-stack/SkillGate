const express = require('express');
const router = express.Router();
const skillController = require('../controllers/skillController');

// @route   GET api/skills
// @desc    Get all skills
// @access  Public
router.get('/', skillController.getSkills);

// @route   POST api/skills/seed
// @desc    Seed initial skills
// @access  Public (should be Admin only in production)
router.post('/seed', skillController.seedSkills);

module.exports = router;
