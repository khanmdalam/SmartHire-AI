const mongoose = require('mongoose');

const interviewSchema = new mongoose.Schema({
  candidateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Candidate',
    required: true,
  },
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: true,
  },
  interviewer: {
    type: String,
    required: true,
    trim: true,
  },
  round: {
    type: String,
    enum: ['Screening', 'Technical', 'HR', 'Managerial', 'Final'],
    default: 'Technical',
  },
  type: {
    type: String,
    enum: ['Online', 'Offline'],
    default: 'Online',
  },
  date: {
    type: Date,
    required: true,
  },
  time: {
    type: String,
    required: true,
  },
  meetingLink: {
    type: String,
    default: '',
    trim: true,
  },
  notes: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['scheduled', 'completed', 'pending', 'cancelled', 'rescheduled', 'no_show'],
    default: 'scheduled',
  },
  feedback: {
    technicalSkills: { type: Number, min: 1, max: 5, default: null },
    communication: { type: Number, min: 1, max: 5, default: null },
    problemSolving: { type: Number, min: 1, max: 5, default: null },
    overall: { type: Number, min: 1, max: 5, default: null },
    additionalFeedback: { type: String, default: '' },
  },
  ratings: {
    technicalSkills: { type: Number, min: 1, max: 5, default: null },
    communication: { type: Number, min: 1, max: 5, default: null },
    problemSolving: { type: Number, min: 1, max: 5, default: null },
    overall: { type: Number, min: 1, max: 5, default: null },
  },
  recommendation: {
    type: String,
    enum: ['Strong Hire', 'Hire', 'Hold', 'Reject'],
    default: 'Hold',
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, { timestamps: true });

interviewSchema.index({ candidateId: 1, date: 1 });
interviewSchema.index({ jobId: 1, status: 1 });
interviewSchema.index({ date: 1, status: 1 });

module.exports = mongoose.model('Interview', interviewSchema);
