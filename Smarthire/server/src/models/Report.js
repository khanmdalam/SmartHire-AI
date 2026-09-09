const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  type:        { type: String, enum: ['screening','analytics','candidate','batch'], required: true },
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  candidates:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'Candidate' }],
  filters:     { type: mongoose.Schema.Types.Mixed, default: {} },
  summary:     { type: mongoose.Schema.Types.Mixed, default: {} },
  data:        { type: mongoose.Schema.Types.Mixed, default: [] },
  status:      { type: String, enum: ['generating','ready','error'], default: 'generating' },
  error:       { type: String },
}, { timestamps: true });

module.exports = mongoose.model('Report', reportSchema);
