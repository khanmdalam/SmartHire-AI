const mongoose = require('mongoose');

const skillSchema = new mongoose.Schema({
  name:       { type: String, required: true },
  category:   { type: String, enum: ['technical','soft','language','tool','framework','other'], default: 'technical' },
  proficiency:{ type: String, enum: ['beginner','intermediate','advanced','expert'], default: 'intermediate' },
}, { _id: false });

const experienceSchema = new mongoose.Schema({
  company:       { type: String },
  title:         { type: String },
  startDate:     { type: String },
  endDate:       { type: String },
  isCurrent:     { type: Boolean, default: false },
  description:   { type: String },
  durationMonths:{ type: Number, default: 0 },
}, { _id: false });

const educationSchema = new mongoose.Schema({
  institution:  { type: String },
  degree:       { type: String },
  fieldOfStudy: { type: String },
  startYear:    { type: Number },
  endYear:      { type: Number },
  gpa:          { type: String },
}, { _id: false });

const resumeSchema = new mongoose.Schema({
  candidate: { type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' },
  uploadedBy:{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  fileName:  { type: String, required: true },
  fileUrl:   { type: String, required: true },
  fileSize:  { type: Number },
  mimeType:  { type: String },
  rawText:   { type: String },

  // Parsed fields
  fullName:   { type: String },
  email:      { type: String },
  phone:      { type: String },
  location:   { type: String },
  linkedinUrl:{ type: String },
  githubUrl:  { type: String },
  summary:    { type: String },
  skills:     [skillSchema],
  experience: [experienceSchema],
  education:  [educationSchema],
  projects:    [{ type: String, trim: true }],
  certifications: [{ name: String, issuer: String, year: String }],
  languages:  [{ name: String, proficiency: String }],
  totalExperienceYears: { type: Number, default: 0 },

  // Scoring
  overallScore:    { type: Number, default: 0, min: 0, max: 100 },
  skillScore:      { type: Number, default: 0 },
  experienceScore: { type: Number, default: 0 },
  educationScore:  { type: Number, default: 0 },
  atsScore:        { type: Number, default: 0 },
  category:        { type: String, enum: ['highly_recommended','recommended','maybe','not_recommended'], default: 'maybe' },

  status: {
    type: String,
    enum: ['uploaded','parsing','parsed','error'],
    default: 'uploaded'
  },
  parseError: { type: String },
  jobTitle:   { type: String },
  jobDescription: { type: String },
}, { timestamps: true });

resumeSchema.index({ email: 1 });
resumeSchema.index({ overallScore: -1 });
resumeSchema.index({ uploadedBy: 1 });
resumeSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Resume', resumeSchema);
