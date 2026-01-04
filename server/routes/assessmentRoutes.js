const express = require('express');
const router = express.Router();
const assessmentController = require('../controllers/assessmentController');
const auth = require('../middleware/auth');

// @route   GET api/assessment/:skillId
// @desc    Get assessment questions
// @access  Private
router.get('/:skillId', auth, assessmentController.getAssessment);

// @route   POST api/assessment/:skillId/submit
// @desc    Submit assessment
// @access  Private
router.post('/:skillId/submit', auth, assessmentController.submitAssessment);

// @route   POST api/assessment/seed
// @desc    Seed questions
// @access  Public
router.post('/seed', assessmentController.seedQuestions);

module.exports = router;
