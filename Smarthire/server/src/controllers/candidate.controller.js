const Candidate = require('../models/Candidate');
const Job = require('../models/Job');
const Interview = require('../models/Interview');
const { notifyCandidateStatusChange } = require('../utils/notificationService');

const normalizeSkill = (value) => String(value || '').trim().toLowerCase();

const computeJobMatchScore = (candidate, job) => {
  const resume = candidate?.latestResume || {};
  const requiredSkills = (job?.requiredSkills || [])
    .map((skill) => normalizeSkill(skill))
    .filter(Boolean);
  const candidateSkills = ((resume?.skills || [])
    .map((skill) => typeof skill === 'string' ? skill : (skill?.name || '')))
    .map(normalizeSkill)
    .filter(Boolean);

  const matchedSkills = requiredSkills.filter((skill) =>
    candidateSkills.some((candidateSkill) => candidateSkill.includes(skill) || skill.includes(candidateSkill)),
  );
  const missingSkills = requiredSkills.filter((skill) => !matchedSkills.includes(skill));

  const skillRatio = requiredSkills.length ? (matchedSkills.length / requiredSkills.length) * 100 : 0;
  const experienceTarget = Math.max(job?.minExperience || 0, 1);
  const expYears = Number(resume?.totalExperienceYears || candidate?.totalYears || 0);
  const experienceRatio = job?.minExperience ? Math.min(100, (expYears / experienceTarget) * 100) : 100;

  const eduText = String(job?.education || '').toLowerCase();
  const resumeEducation = ((resume?.education || []).map((edu) => [edu?.degree, edu?.fieldOfStudy].filter(Boolean).join(' '))).join(' ').toLowerCase();
  let educationScore = 100;
  if (eduText && resumeEducation && !resumeEducation.includes(eduText) && !eduText.includes(resumeEducation)) {
    educationScore = 70;
  }
  if (!resumeEducation && eduText) educationScore = 75;

  const computedScore = Math.round((skillRatio * 0.5) + (experienceRatio * 0.3) + (educationScore * 0.2));

  return {
    score: Math.min(100, Math.max(0, computedScore)),
    matchedSkills: matchedSkills.map((skill) => skill.charAt(0).toUpperCase() + skill.slice(1)),
    missingSkills: missingSkills.map((skill) => skill.charAt(0).toUpperCase() + skill.slice(1)),
  };
};

// @desc  Get all candidates
// @route GET /api/candidates
const getCandidates = async (req, res) => {
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip  = (page - 1) * limit;

  const filter = {};
  if (req.query.status)   filter.status   = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.stage)    filter.recruitmentStage = req.query.stage;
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
    .populate('jobProfile', 'title department')
    .populate('addedBy', 'name email');
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });
  res.json({ success: true, data: candidate });
};

// @desc  Update candidate status / notes
// @route PUT /api/candidates/:id
const updateCandidate = async (req, res) => {
  const allowed = ['status','recruitmentStage','notes','tags','appliedFor','source','jobProfile','jobMatch'];
  const updates = {};
  allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

  const existing = await Candidate.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Candidate not found' });

  const candidate = await Candidate.findByIdAndUpdate(req.params.id, updates, {
    new: true, runValidators: true,
  }).populate('latestResume').populate('jobProfile');
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });

  await notifyCandidateStatusChange({
    candidate,
    previousStatus: existing.status,
    currentStatus: candidate.status,
  });

  res.json({ success: true, data: candidate });
};

// @desc  Update candidate recruitment stage
// @route PATCH /api/candidates/:id/stage
const updateCandidateStage = async (req, res) => {
  const allowedStages = ['Applied', 'Screening', 'Shortlisted', 'Interview', 'Selected', 'Hired', 'Rejected'];
  const { stage } = req.body;

  if (!stage || !allowedStages.includes(stage)) {
    return res.status(400).json({
      success: false,
      message: 'Stage must be one of: Applied, Screening, Shortlisted, Interview, Selected, Hired, Rejected',
    });
  }

  const statusMap = {
    Applied: 'new',
    Screening: 'in_review',
    Shortlisted: 'shortlisted',
    Interview: 'interviewed',
    Selected: 'interviewed',
    Hired: 'hired',
    Rejected: 'rejected',
  };

  const existing = await Candidate.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Candidate not found' });

  const candidate = await Candidate.findByIdAndUpdate(
    req.params.id,
    {
      recruitmentStage: stage,
      status: statusMap[stage] || 'new',
    },
    { new: true, runValidators: true },
  )
    .populate('latestResume')
    .populate('jobProfile', 'title department');

  if (!candidate) {
    return res.status(404).json({ success: false, message: 'Candidate not found' });
  }

  await notifyCandidateStatusChange({
    candidate,
    previousStatus: existing.status,
    currentStatus: candidate.status,
  });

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

// @desc  Compare selected candidates for a job
// @route POST /api/candidates/compare
const compareCandidates = async (req, res) => {
  const { candidateIds, jobId } = req.body;

  if (!Array.isArray(candidateIds) || candidateIds.length < 2 || candidateIds.length > 4) {
    return res.status(400).json({
      success: false,
      message: 'Please select between 2 and 4 candidates for comparison.',
    });
  }

  if (!jobId) {
    return res.status(400).json({ success: false, message: 'Please select a job for comparison.' });
  }

  const job = await Job.findById(jobId);
  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found.' });
  }

  const candidates = await Candidate.find({ _id: { $in: candidateIds } })
    .populate('latestResume');

  if (candidates.length !== candidateIds.length) {
    return res.status(404).json({ success: false, message: 'One or more candidates were not found.' });
  }

  const interviews = await Interview.find({ candidateId: { $in: candidateIds } }).sort({ date: -1 });
  const interviewsByCandidate = {};
  interviews.forEach((interview) => {
    const id = interview.candidateId.toString();
    if (!interviewsByCandidate[id]) interviewsByCandidate[id] = [];
    interviewsByCandidate[id].push(interview);
  });

  const comparisonCandidates = candidates.map((candidate) => {
    const resume = candidate.latestResume || {};
    const requiredSkills = (job.requiredSkills || []).map((skill) => normalizeSkill(skill)).filter(Boolean);
    const candidateSkills = ((resume.skills || []).map((skill) => typeof skill === 'string' ? skill : (skill?.name || '')))
      .map(normalizeSkill)
      .filter(Boolean);
    const matchedSkills = requiredSkills.filter((skill) =>
      candidateSkills.some((candidateSkill) => candidateSkill.includes(skill) || skill.includes(candidateSkill)),
    );
    const missingSkills = requiredSkills.filter((skill) => !matchedSkills.includes(skill));

    const fallback = computeJobMatchScore(candidate, job);
    const existingScore = Number(candidate.jobMatch?.score || resume.overallScore || candidate.overallScore || 0);
    const aiMatchScore = Number.isFinite(existingScore) && existingScore > 0 ? Math.min(100, existingScore) : fallback.score;

    const interviewScores = (interviewsByCandidate[candidate._id.toString()] || [])
      .map((interview) => {
        const value = interview.feedback?.overall ?? interview.ratings?.overall ?? null;
        return Number(value) || null;
      })
      .filter((value) => value !== null);

    const interviewScore = interviewScores.length
      ? interviewScores.reduce((sum, score) => sum + score, 0) / interviewScores.length
      : null;

    const candidateName = candidate.fullName || 'Candidate';
    const recommendation = candidate.jobMatch?.recommendation ||
      (aiMatchScore >= 85 ? 'Strong Hire' : aiMatchScore >= 70 ? 'Hire' : aiMatchScore >= 55 ? 'Hold' : 'Reject');

    return {
      id: candidate._id,
      name: candidateName,
      email: candidate.email,
      status: candidate.status,
      experience: Number(resume?.totalExperienceYears || 0),
      education: (resume?.education || []).map((edu) => [edu?.degree, edu?.fieldOfStudy].filter(Boolean).join(' ')).filter(Boolean).join(', ') || job.education || 'Not available',
      skills: candidateSkills,
      matchingSkills: matchedSkills.map((skill) => skill.charAt(0).toUpperCase() + skill.slice(1)),
      missingSkills: missingSkills.map((skill) => skill.charAt(0).toUpperCase() + skill.slice(1)),
      aiScreeningScore: Number(candidate.screeningResult?.score || candidate.overallScore || resume.overallScore || 0),
      aiMatchScore,
      interviewScore,
      recommendation,
      currentStatus: candidate.status,
      currentTitle: candidate.currentTitle || resume?.jobTitle || '—',
      profile: resume?.summary || candidate.summary || '',
      isShortlisted: candidate.status === 'shortlisted',
    };
  });

  comparisonCandidates.sort((a, b) => (b.aiMatchScore + (b.interviewScore || 0)) - (a.aiMatchScore + (a.interviewScore || 0)));

  const bestMatch = comparisonCandidates[0];

  const aiSummary = {
    bestMatch: bestMatch ? `${bestMatch.name} — ${bestMatch.recommendation}` : 'No candidate selected',
    overallComparison: comparisonCandidates.map((candidate, index) => (
      `${index + 1}. ${candidate.name}: ${candidate.aiMatchScore}% AI match, ${candidate.interviewScore ? `${candidate.interviewScore.toFixed(1)}/5 interview score` : 'Interview score unavailable'}`
    )).join(' | '),
    strengths: comparisonCandidates.map((candidate) => ({
      name: candidate.name,
      text: candidate.matchingSkills.length
        ? `${candidate.name} matches key skills: ${candidate.matchingSkills.slice(0, 3).join(', ')}`
        : `${candidate.name} has an overall fit but needs stronger skill alignment.`,
    })),
    weaknesses: comparisonCandidates.map((candidate) => ({
      name: candidate.name,
      text: candidate.missingSkills.length
        ? `${candidate.name} is missing: ${candidate.missingSkills.slice(0, 3).join(', ')}`
        : `${candidate.name} has no major skill gaps according to the selected job requirements.`,
    })),
    recommendedRanking: comparisonCandidates.map((candidate, index) => ({
      rank: index + 1,
      name: candidate.name,
      reason: candidate.matchingSkills.length
        ? `${candidate.name} aligns well with ${candidate.matchingSkills.slice(0, 3).join(', ')}`
        : `${candidate.name} needs a stronger skill match for this role.`,
    })),
    note: 'AI recommendations are decision-support only. Final hiring decisions must be made by HR/Admin.',
  };

  res.json({
    success: true,
    data: {
      job: {
        id: job._id,
        title: job.title,
        department: job.department,
        requiredSkills: job.requiredSkills || [],
        minExperience: job.minExperience,
        maxExperience: job.maxExperience,
        education: job.education,
        description: job.description,
      },
      candidates: comparisonCandidates,
      aiSummary,
    },
  });
};

module.exports = {
  getCandidates,
  getCandidate,
  updateCandidate,
  updateCandidateStage,
  deleteCandidate,
  getTopCandidates,
  bulkUpdateStatus,
  compareCandidates,
};
