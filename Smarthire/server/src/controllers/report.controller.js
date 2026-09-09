const Report    = require('../models/Report');
const Candidate = require('../models/Candidate');

// @desc  Generate report
// @route POST /api/reports
const generateReport = async (req, res) => {
  const { title, type, candidateIds, filters } = req.body;
  if (!title || !type)
    return res.status(400).json({ success: false, message: 'title and type required' });

  const report = await Report.create({
    title, type, createdBy: req.user._id,
    candidates: candidateIds || [],
    filters:    filters || {},
    status:     'generating',
  });

  // Build data
  let data = [];
  let summary = {};

  try {
    if (type === 'candidate' || type === 'batch') {
      const query = candidateIds?.length ? { _id: { $in: candidateIds } } : {};
      const candidates = await Candidate.find(query)
        .populate('latestResume', 'overallScore skillScore experienceScore educationScore skills')
        .sort({ overallScore: -1 });

      data = candidates.map(c => ({
        name:     c.fullName,
        email:    c.email,
        status:   c.status,
        category: c.category,
        score:    c.overallScore,
        skills:   c.latestResume?.skills?.slice(0,5).map(s => s.name).join(', ') || '',
        appliedFor: c.appliedFor || '',
        createdAt: c.createdAt,
      }));

      summary = {
        total:      candidates.length,
        avgScore:   Math.round(data.reduce((s,c) => s + c.score, 0) / (data.length || 1)),
        shortlisted:candidates.filter(c => c.status === 'shortlisted').length,
        hired:      candidates.filter(c => c.status === 'hired').length,
        rejected:   candidates.filter(c => c.status === 'rejected').length,
      };
    }

    if (type === 'screening') {
      const candidates = await Candidate.find({ 'screeningResult.checkedAt': { $exists: true } })
        .populate('latestResume','overallScore')
        .sort({ 'screeningResult.score': -1 });

      data = candidates.map(c => ({
        name:     c.fullName,
        email:    c.email,
        screenStatus: c.screeningResult.status,
        screenScore:  c.screeningResult.score,
        criteriaMatched: c.screeningResult.criteriaMatched?.length || 0,
        criteriaMissed:  c.screeningResult.criteriaMissed?.length  || 0,
        checkedAt: c.screeningResult.checkedAt,
      }));

      summary = {
        total:   candidates.length,
        passed:  data.filter(d => d.screenStatus === 'passed').length,
        failed:  data.filter(d => d.screenStatus === 'failed').length,
        maybe:   data.filter(d => d.screenStatus === 'maybe').length,
        avgScore: Math.round(data.reduce((s,d) => s + d.screenScore, 0) / (data.length || 1)),
      };
    }

    report.data    = data;
    report.summary = summary;
    report.status  = 'ready';
    await report.save();
  } catch (err) {
    report.status = 'error';
    report.error  = err.message;
    await report.save();
    return res.status(500).json({ success: false, message: 'Report generation failed', error: err.message });
  }

  res.status(201).json({ success: true, data: report });
};

// @desc  Get all reports
// @route GET /api/reports
const getReports = async (req, res) => {
  const reports = await Report.find()
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ success: true, data: reports });
};

// @desc  Get single report
// @route GET /api/reports/:id
const getReport = async (req, res) => {
  const report = await Report.findById(req.params.id).populate('createdBy','name email');
  if (!report) return res.status(404).json({ success: false, message: 'Report not found' });
  res.json({ success: true, data: report });
};

// @desc  Delete report
// @route DELETE /api/reports/:id
const deleteReport = async (req, res) => {
  await Report.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Report deleted' });
};

module.exports = { generateReport, getReports, getReport, deleteReport };
