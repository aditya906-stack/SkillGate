const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema({
  skill: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Skill',
    required: true
  },
  layer: {
    type: Number,
    required: true,
    enum: [1, 2, 3],
    default: 1
  },
  type: {
    type: String,
    enum: ['mcq', 'coding', 'project'],
    default: 'mcq'
  },
  text: {
    type: String,
    required: true
  },
  options: [{
    type: String // Only for MCQ
  }],
  correctAnswer: {
    type: mongoose.Schema.Types.Mixed, // Index for MCQ, or expected output for coding
    required: true,
    select: false // Hide from client by default
  },
  explanation: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Question', QuestionSchema);
