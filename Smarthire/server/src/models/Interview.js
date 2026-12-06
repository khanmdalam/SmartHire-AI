const mongoose = require('mongoose');

const interviewAnswerSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answerTranscript: { type: String, default: '' },
  questionNumber: { type: Number, default: 0 },
  phase: { type: String, default: '' },
  duration: { type: Number, default: 0 },
}, { _id: false });

const questionAnalysisSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String, required: true },
  score: { type: Number, min: 0, max: 100, required: true },
  evaluation: { type: String, required: true },
  strength: { type: String, required: true },
  improvement: { type: String, required: true },
}, { _id: false });

const aiAnalysisSchema = new mongoose.Schema({
  overallScore: { type: Number, min: 0, max: 100, required: true },
  technicalScore: { type: Number, min: 0, max: 100, required: true },
  communicationScore: { type: Number, min: 0, max: 100, required: true },
  problemSolvingScore: { type: Number, min: 0, max: 100, required: true },
  relevanceScore: { type: Number, min: 0, max: 100, required: true },
  confidenceScore: { type: Number, min: 0, max: 100, required: true },
  jobFitScore: { type: Number, min: 0, max: 100, required: true },
  strengths: [{ type: String }],
  areasToImprove: [{ type: String }],
  technicalSummary: { type: String, required: true },
  communicationSummary: { type: String, required: true },
  problemSolvingSummary: { type: String, required: true },
  jobFitSummary: { type: String, required: true },
  overallFeedback: { type: String, required: true },
  recommendation: {
    type: String,
    enum: ['Strong Hire', 'Hire', 'Hold', 'Reject'],
    required: true,
  },
  questionAnalysis: { type: [questionAnalysisSchema], default: [] },
  generatedAt: { type: Date, default: Date.now },
}, { _id: false });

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
  questionCount: {
    type: Number,
    enum: [5, 10, 15],
    default: 5,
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
  aiInterview: {
    answers: { type: [interviewAnswerSchema], default: [] },
    conversationHistory: { type: [interviewAnswerSchema], default: [] },
  },
  aiAnalysis: {
    type: aiAnalysisSchema,
    default: null,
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
