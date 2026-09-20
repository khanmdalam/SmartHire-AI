const Job = require('../models/Job');
const Candidate = require('../models/Candidate');

const normalizeList = (value) => {
  if (Array.isArray(value)) return value.map(v => String(v).trim()).filter(Boolean);
  if (typeof value === 'string') return value.split(/\n|,/) .map(v => v.trim()).filter(Boolean);
  return [];
};

const buildJobStats = async (jobId) => {
  const candidates = await Candidate.find({ jobProfile: jobId });
  return {
    totalApplicants: candidates.length,
    screened: candidates.filter(c => c.screeningResult?.status && c.screeningResult.status !== 'pending').length,
    shortlisted: candidates.filter(c => c.status === 'shortlisted').length,
    interviewed: candidates.filter(c => c.status === 'interviewed').length,
    selected: candidates.filter(c => c.status === 'hired').length,
    rejected: candidates.filter(c => c.status === 'rejected').length,
  };
};

const getJobs = async (req, res) => {
  const { status, department, search, page = 1, limit = 10 } = req.query;
  const query = {};

  if (status) query.status = status;
  if (department) query.department = department;
  if (search) {
    query.$or = [
      { title: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
      { location: { $regex: search, $options: 'i' } },
    ];
  }

  const safePage = Math.max(1, Number(page));
  const safeLimit = Math.min(50, Math.max(1, Number(limit)));
  const skip = (safePage - 1) * safeLimit;

  const [jobs, total] = await Promise.all([
    Job.find(query).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).populate('createdBy', 'name role'),
    Job.countDocuments(query),
  ]);

  const enriched = await Promise.all(jobs.map(async (job) => {
    const stats = await buildJobStats(job._id);
    return { ...job.toObject(), applicantsCount: stats.totalApplicants, stats };
  }));

  res.json({
    success: true,
    data: enriched,
    pagination: {
      page: safePage,
      pages: Math.max(1, Math.ceil(total / safeLimit)),
      total,
      limit: safeLimit,
    },
  });
};

const getJob = async (req, res) => {
  const job = await Job.findById(req.params.id).populate('createdBy', 'name email role');
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

  const stats = await buildJobStats(job._id);
  res.json({ success: true, data: { ...job.toObject(), stats, applicantsCount: stats.totalApplicants } });
};

const createJob = async (req, res) => {
  const payload = req.body;

  const requiredFields = ['title', 'department', 'requiredSkills', 'description', 'status'];
  const missing = requiredFields.filter(field => {
    if (field === 'requiredSkills') return !Array.isArray(payload.requiredSkills) || payload.requiredSkills.length === 0;
    if (field === 'title' || field === 'department' || field === 'description' || field === 'status') return !String(payload[field] || '').trim();
    return false;
  });

  if (missing.length) {
    return res.status(400).json({ success: false, message: `Missing required fields: ${missing.join(', ')}` });
  }

  const job = await Job.create({
    ...payload,
    requiredSkills: normalizeList(payload.requiredSkills),
    responsibilities: normalizeList(payload.responsibilities),
    requirements: normalizeList(payload.requirements),
    benefits: normalizeList(payload.benefits),
    createdBy: req.user._id,
    updatedBy: req.user._id,
    minExperience: Number(payload.minExperience || 0),
    maxExperience: Number(payload.maxExperience || 0),
    salaryMin: Number(payload.salaryMin || 0),
    salaryMax: Number(payload.salaryMax || 0),
  });

  res.status(201).json({ success: true, data: job });
};

const updateJob = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

  const allowed = ['title','department','location','employmentType','minExperience','maxExperience','salaryMin','salaryMax','requiredSkills','education','description','responsibilities','requirements','benefits','applicationDeadline','status'];
  const payload = { ...req.body, updatedBy: req.user._id };

  for (const key of Object.keys(payload)) {
    if (allowed.includes(key)) {
      if (['requiredSkills','responsibilities','requirements','benefits'].includes(key)) {
        job[key] = normalizeList(payload[key]);
      } else if (['minExperience','maxExperience','salaryMin','salaryMax'].includes(key)) {
        job[key] = Number(payload[key] || 0);
      } else {
        job[key] = payload[key];
      }
    }
  }

  await job.save();
  res.json({ success: true, data: job });
};

const deleteJob = async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

  await job.deleteOne();
  await Candidate.updateMany({ jobProfile: job._id }, { $unset: { jobProfile: '', appliedFor: '', jobMatch: '' } });

  res.json({ success: true, message: 'Job deleted' });
};

const updateJobStatus = async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['open', 'closed', 'draft', 'on_hold'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: 'Invalid job status' });
  }

  const job = await Job.findById(req.params.id);
  if (!job) return res.status(404).json({ success: false, message: 'Job not found' });

  job.status = status;
  job.updatedBy = req.user._id;
  await job.save();

  res.json({ success: true, data: job });
};

module.exports = { getJobs, getJob, createJob, updateJob, deleteJob, updateJobStatus };
