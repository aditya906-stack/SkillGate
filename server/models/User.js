const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['candidate', 'company', 'admin'],
    default: 'candidate'
  },
  isBanned: {
    type: Boolean,
    default: false
  },
  banReason: {
    type: String
  },
  // Additional fields for Candidate
  phone: {
    type: String
  },
  github: {
    type: String
  },
  linkedin: {
    type: String
  },
  bio: {
    type: String
  },
  skills: [{
    skill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Skill'
    },
    status: {
      type: String,
      enum: ['interested', 'verifying', 'verified'],
      default: 'interested'
    },
    blocked: {
      type: Boolean,
      default: false
    },
    currentLayer: {
      type: Number,
      default: 1
    },
    layerScores: [{
      layer: { type: Number },
      score: { type: Number },
      passed: { type: Boolean },
      suspicious: { type: Boolean, default: false },
      riskScore: { type: Number },
      violationReason: { type: String },
      date: { type: Date, default: Date.now }
    }],
    verifiedAt: {
      type: Date
    }
  }],
  // Additional fields for Company
  companyName: {
    type: String
  },
  companyWebsite: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('User', UserSchema);
