const mongoose = require('mongoose');

const candidateSchema = new mongoose.Schema({
  fullName:    { type: String, required: true, trim: true },
  email:       { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone:       { type: String, trim: true },
  location:    { type: String },
  linkedinUrl: { type: String },
  githubUrl:   { type: String },
  currentTitle:{ type: String },
  summary:     { type: String },

  resumes:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'Resume' }],
  latestResume:{ type: mongoose.Schema.Types.ObjectId, ref: 'Resume' },

  overallScore: { type: Number, default: 0, min: 0, max: 100 },
  category:     { type: String, enum: ['highly_recommended','recommended','maybe','not_recommended'], default: 'maybe' },

  status: {
    type: String,
    enum: ['new','in_review','shortlisted','interviewed','hired','rejected'],
    default: 'new'
  },
  recruitmentStage: {
    type: String,
    enum: ['Applied','Screening','Shortlisted','Interview','Selected','Hired','Rejected'],
    default: 'Applied'
  },
  tags:         [{ type: String }],
  notes:        { type: String },
  appliedFor:   { type: String },
  jobProfile:   { type: mongoose.Schema.Types.ObjectId, ref: 'Job' },
  jobMatch:     {
    score: { type: Number, default: 0 },
    matchedSkills: [{ type: String }],
    missingSkills: [{ type: String }],
    recommendation: { type: String, default: 'Not evaluated' },
    jobTitle: { type: String, default: '' },
  },
  source:       { type: String, enum: ['upload','linkedin','referral','portal','other'], default: 'upload' },

  isDuplicate:  { type: Boolean, default: false },
  duplicateOf:  { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' },

  screeningResult: {
    status:     { type: String, enum: ['pending','passed','failed','maybe'], default: 'pending' },
    score:      { type: Number, default: 0 },
    checkedAt:  { type: Date },
    criteriaMatched: [String],
    criteriaMissed:  [String],
    notes:      { type: String },
  },

  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });
candidateSchema.index({ overallScore: -1 });
candidateSchema.index({ status: 1 });
candidateSchema.index({ recruitmentStage: 1 });
candidateSchema.index({ category: 1 });
candidateSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Candidate', candidateSchema);
