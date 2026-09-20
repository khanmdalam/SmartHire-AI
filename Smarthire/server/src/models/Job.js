const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  department: {
    type: String,
    required: true,
    trim: true,
  },
  location: {
    type: String,
    default: '',
    trim: true,
  },
  employmentType: {
    type: String,
    enum: ['Full Time', 'Part Time', 'Internship', 'Contract'],
    default: 'Full Time',
  },
  minExperience: {
    type: Number,
    default: 0,
    min: 0,
  },
  maxExperience: {
    type: Number,
    default: 0,
    min: 0,
  },
  salaryMin: {
    type: Number,
    default: 0,
    min: 0,
  },
  salaryMax: {
    type: Number,
    default: 0,
    min: 0,
  },
  requiredSkills: [{ type: String, trim: true }],
  education: {
    type: String,
    default: '',
  },
  description: {
    type: String,
    required: true,
  },
  responsibilities: [{ type: String, trim: true }],
  requirements: [{ type: String, trim: true }],
  benefits: [{ type: String, trim: true }],
  applicationDeadline: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['open', 'closed', 'draft', 'on_hold'],
    default: 'draft',
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, { timestamps: true });

jobSchema.index({ status: 1 });
jobSchema.index({ department: 1 });
jobSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Job', jobSchema);
