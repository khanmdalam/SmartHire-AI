const Candidate = require('../models/Candidate');
const Resume    = require('../models/Resume');
const { notifyCandidateStatusChange } = require('../utils/notificationService');
const { scoreResume } = require('../utils/scorer');

// @desc  Screen single candidate
// @route POST /api/screening/screen/:candidateId
const screenCandidate = async (req, res) => {
  const candidate = await Candidate.findById(req.params.candidateId).populate('latestResume');
  if (!candidate) return res.status(404).json({ success: false, message: 'Candidate not found' });

  const { jobTitle, jobDescription, minExperience, requiredSkills, minScore, jobProfileId } = req.body;

  const resume  = candidate.latestResume;
  const parsed  = resume ? {
    skills: resume.skills, experience: resume.experience,
    education: resume.education, certifications: resume.certifications,
    totalExperienceYears: resume.totalExperienceYears, summary: resume.summary,
  } : {};

  const scores = scoreResume(parsed, jobTitle, jobDescription);

  // Criteria checks
  const criteriaMatched = [];
  const criteriaMissed  = [];

  const expYears = parsed.totalExperienceYears || 0;
  if (minExperience !== undefined) {
    if (expYears >= minExperience) criteriaMatched.push(`Experience ≥ ${minExperience} years (${expYears} found)`);
    else criteriaMissed.push(`Experience < ${minExperience} years (only ${expYears} found)`);
  }

  if (requiredSkills?.length) {
    const candidateSkillNames = (parsed.skills || []).map(s => s.name.toLowerCase());
    requiredSkills.forEach(skill => {
      if (candidateSkillNames.some(s => s.includes(skill.toLowerCase()))) {
        criteriaMatched.push(`Skill: ${skill}`);
      } else {
        criteriaMissed.push(`Missing skill: ${skill}`);
      }
    });
  }

  const threshold = minScore || 50;
  const passRate  = criteriaMatched.length / Math.max((criteriaMatched.length + criteriaMissed.length), 1);
  let screenStatus;
  if (scores.overallScore >= threshold && passRate >= 0.8)      screenStatus = 'passed';
  else if (scores.overallScore >= threshold * 0.6 && passRate >= 0.5) screenStatus = 'maybe';
  else screenStatus = 'failed';

  const matchedSkills = (requiredSkills || []).filter(skill => {
    const normalized = (parsed.skills || []).map(s => s.name.toLowerCase());
    return normalized.some(s => s.includes(skill.toLowerCase()));
  });
  const missingSkills = (requiredSkills || []).filter(skill => !matchedSkills.includes(skill));
  const recommendation = scores.overallScore >= 80 ? 'Highly Recommended' : scores.overallScore >= 60 ? 'Recommended' : scores.overallScore >= 40 ? 'Consider' : 'Not Recommended';

  candidate.screeningResult = {
    status:          screenStatus,
    score:           scores.overallScore,
    checkedAt:       new Date(),
    criteriaMatched,
    criteriaMissed,
    notes: req.body.notes || '',
  };

  const previousStatus = candidate.status;

  if (screenStatus === 'passed')  candidate.status = 'shortlisted';
  if (screenStatus === 'failed')  candidate.status = 'rejected';

  if (jobProfileId) candidate.jobProfile = jobProfileId;
  candidate.appliedFor = jobTitle || candidate.appliedFor || '';
  candidate.jobMatch = {
    score: scores.overallScore,
    matchedSkills,
    missingSkills,
    recommendation,
    jobTitle: jobTitle || candidate.appliedFor || '',
  };

  if (resume) {
    Object.assign(resume, scores, { jobTitle, jobDescription });
    await resume.save();
  }

  await candidate.save();

  if (screenStatus === 'passed' || screenStatus === 'failed') {
    await notifyCandidateStatusChange({
      candidate,
      previousStatus,
      currentStatus: candidate.status,
    });
  }

  res.json({ success: true, data: candidate });
};

// @desc  Batch screen candidates
// @route POST /api/screening/batch
const batchScreen = async (req, res) => {
  const { candidateIds, jobTitle, jobDescription, minExperience, requiredSkills, minScore, jobProfileId } = req.body;

  if (!candidateIds?.length)
    return res.status(400).json({ success: false, message: 'candidateIds array required' });

  const candidates = await Candidate.find({ _id: { $in: candidateIds } }).populate('latestResume');

  const results = await Promise.all(candidates.map(async (candidate) => {
    const resume = candidate.latestResume;
    const parsed = resume ? {
      skills: resume.skills, experience: resume.experience,
      education: resume.education, certifications: resume.certifications,
      totalExperienceYears: resume.totalExperienceYears, summary: resume.summary,
    } : {};

    const scores = scoreResume(parsed, jobTitle, jobDescription);
    const criteriaMatched = [];
    const criteriaMissed  = [];

    const expYears = parsed.totalExperienceYears || 0;
    if (minExperience !== undefined) {
      if (expYears >= minExperience) criteriaMatched.push(`Experience ≥ ${minExperience} years`);
      else criteriaMissed.push(`Experience < ${minExperience} years`);
    }

    if (requiredSkills?.length) {
      const candidateSkillNames = (parsed.skills || []).map(s => s.name.toLowerCase());
      requiredSkills.forEach(skill => {
        if (candidateSkillNames.some(s => s.includes(skill.toLowerCase())))
          criteriaMatched.push(`Skill: ${skill}`);
        else
          criteriaMissed.push(`Missing skill: ${skill}`);
      });
    }

    const threshold = minScore || 50;
    const passRate  = criteriaMatched.length / Math.max((criteriaMatched.length + criteriaMissed.length), 1);
    let screenStatus;
    if (scores.overallScore >= threshold && passRate >= 0.8)           screenStatus = 'passed';
    else if (scores.overallScore >= threshold * 0.6 && passRate >= 0.5) screenStatus = 'maybe';
    else screenStatus = 'failed';

    candidate.screeningResult = { status: screenStatus, score: scores.overallScore, checkedAt: new Date(), criteriaMatched, criteriaMissed };
    if (screenStatus === 'passed') candidate.status = 'shortlisted';
    if (screenStatus === 'failed') candidate.status = 'rejected';

    const matchedSkills = (requiredSkills || []).filter(skill => {
      const normalized = (resume?.skills || []).map(s => s.name.toLowerCase());
      return normalized.some(s => s.includes(skill.toLowerCase()));
    });
    const missingSkills = (requiredSkills || []).filter(skill => !matchedSkills.includes(skill));
    const previousStatus = candidate.status;
    candidate.appliedFor = jobTitle || candidate.appliedFor || '';
    if (jobProfileId) candidate.jobProfile = jobProfileId;
    candidate.jobMatch = {
      score: scores.overallScore,
      matchedSkills,
      missingSkills,
      recommendation: scores.overallScore >= 80 ? 'Highly Recommended' : scores.overallScore >= 60 ? 'Recommended' : scores.overallScore >= 40 ? 'Consider' : 'Not Recommended',
      jobTitle: jobTitle || candidate.appliedFor || '',
    };
    if (screenStatus === 'passed') candidate.status = 'shortlisted';
    if (screenStatus === 'failed') candidate.status = 'rejected';
    await candidate.save();

    if (screenStatus === 'passed' || screenStatus === 'failed') {
      await notifyCandidateStatusChange({
        candidate,
        previousStatus,
        currentStatus: candidate.status,
      });
    }

    return { candidateId: candidate._id, fullName: candidate.fullName, email: candidate.email, status: screenStatus, score: scores.overallScore, criteriaMatched, criteriaMissed };
  }));

  const summary = {
    total:       results.length,
    passed:      results.filter(r => r.status === 'passed').length,
    failed:      results.filter(r => r.status === 'failed').length,
    maybe:       results.filter(r => r.status === 'maybe').length,
    avgScore:    Math.round(results.reduce((s, r) => s + r.score, 0) / (results.length || 1)),
  };

  res.json({ success: true, data: results, summary });
};

// @desc  Get screening criteria templates
// @route GET /api/screening/templates
const getTemplates = async (req, res) => {
  const templates = [
    { id: 1, name: 'Software Engineer', jobTitle: 'Software Engineer', minExperience: 2, requiredSkills: ['JavaScript','React','Node.js'], minScore: 60 },
    { id: 2, name: 'Senior Developer',  jobTitle: 'Senior Developer',  minExperience: 5, requiredSkills: ['JavaScript','TypeScript','AWS','Docker'], minScore: 70 },
    { id: 3, name: 'Data Scientist',    jobTitle: 'Data Scientist',    minExperience: 3, requiredSkills: ['Python','Machine Learning','SQL'], minScore: 65 },
    { id: 4, name: 'DevOps Engineer',   jobTitle: 'DevOps Engineer',   minExperience: 3, requiredSkills: ['Docker','Kubernetes','AWS','CI/CD'], minScore: 65 },
    { id: 5, name: 'UX Designer',       jobTitle: 'UX Designer',       minExperience: 2, requiredSkills: ['Figma','UI/UX','Prototyping'], minScore: 55 },
  ];
  res.json({ success: true, data: templates });
};

module.exports = { screenCandidate, batchScreen, getTemplates };
