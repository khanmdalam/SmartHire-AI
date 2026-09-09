const Candidate = require('../models/Candidate');

// @desc  Get all candidates
// @route GET /api/candidates
const getCandidates = async (req, res) => {
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip  = (page - 1) * limit;

  const filter = {};
  if (req.query.status)   filter.status   = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    const re = new RegExp(req.query.search, 'i');
    filter.$or = [{ fullName: re }, { email: re }, { currentTitle: re }, { appliedFor: re }];
  }
  if (req.query.minScore) filter.overallScore = { $gte: parseInt(req.query.minScore) };

  const sortField = req.query.sortBy || 'createdAt';
  const sortOrder = req.query.order  === 'asc' ? 1 : -1;

  const [candidates, total] = await Promise.all([
    Candidate.find(filter)
      .populate('latestResume', 'overallScore skillScore experienceScore educationScore category fileName')
      .populate('addedBy', 'name')
      .sort({ [sortField]: sortOrder })
      .skip(skip)
      .limit(limit),
    Candidate.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: candidates,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
};

// @desc  Get single candidate
// @route GET /api/candidates/:id
const getCandidate = async (req, res) => {
  const candidate = await Candidate.findById(req.params.id)
    .populate('resumes')
    .populate('latestResume')
    .populate('addedBy', 'name email');
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
  res.json({ success: true, data: candidate });
};

// @desc  Update candidate status / notes
// @route PUT /api/candidates/:id
const updateCandidate = async (req, res) => {
  const allowed = ['status','notes','tags','appliedFor','source'];
  const updates = {};
  allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

  const candidate = await Candidate.findByIdAndUpdate(req.params.id, updates, {
    new: true, runValidators: true,
  }).populate('latestResume');
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
  res.json({ success: true, data: candidate });
};

// @desc  Delete candidate
// @route DELETE /api/candidates/:id
const deleteCandidate = async (req, res) => {
  const candidate = await Candidate.findById(req.params.id);
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
  await Candidate.deleteOne({ _id: candidate._id });
  res.json({ success: true, message: 'Candidate deleted' });
};

// @desc  Get top candidates
// @route GET /api/candidates/top
const getTopCandidates = async (req, res) => {
  const limit = parseInt(req.query.limit) || 10;
  const candidates = await Candidate.find({ status: { $ne: 'rejected' } })
    .populate('latestResume', 'skillScore experienceScore educationScore overallScore')
    .sort({ overallScore: -1 })
    .limit(limit);
  res.json({ success: true, data: candidates });
};

// @desc  Bulk update status
// @route POST /api/candidates/bulk-status
const bulkUpdateStatus = async (req, res) => {
  const { ids, status } = req.body;
  if (!ids?.length || !status)
    return res.status(400).json({ success: false, message: 'ids and status required' });

  await Candidate.updateMany({ _id: { $in: ids } }, { status });
  res.json({ success: true, message: `${ids.length} candidates updated` });
};

module.exports = { getCandidates, getCandidate, updateCandidate, deleteCandidate, getTopCandidates, bulkUpdateStatus };
