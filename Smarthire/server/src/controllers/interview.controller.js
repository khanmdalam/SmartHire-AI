const Interview = require('../models/Interview');
const Candidate = require('../models/Candidate');
const Job = require('../models/Job');
const { createNotificationForRoles, createNotificationForUser, sendInterviewScheduledEmail } = require('../utils/notificationService');

const normalizeStatus = (value) => {
  if (!value) return 'scheduled';
  const normalized = String(value).trim().toLowerCase();
  const map = {
    scheduled: 'scheduled',
    completed: 'completed',
    pending: 'pending',
    cancelled: 'cancelled',
    rescheduled: 'rescheduled',
    'no show': 'no_show',
    'no_show': 'no_show',
  };
  return map[normalized] || 'scheduled';
};

const buildQuestionSet = ({ candidate, job, round, questionCount }) => {
  const jobSkills = (job?.requiredSkills || []).slice(0, 5);
  const candidateSkills = (candidate?.latestResume?.skills || candidate?.skills || []).slice(0, 5).map(item => item.name || item);
  const experienceYears = candidate?.latestResume?.totalExperienceYears || candidate?.totalYears || 2;
  const roundKey = String(round || 'Technical').toLowerCase();
  const total = Math.min(Math.max(Number(questionCount) || 5, 1), 12);

  const technicalBase = [
    `Explain your approach to solving a real-world problem using ${jobSkills[0] || 'modern web technologies'} in a production environment.`,
    `Describe how you would architect a scalable ${job?.title || 'application'} feature for a growing user base.`,
    `How do you debug a performance bottleneck in a full-stack application?`,
    `Walk me through how you would ensure code quality and maintainability in a team project.`,
    `What trade-offs would you consider when choosing data structures or APIs for this role?`,
    `How do you optimize application performance when dealing with large datasets and concurrent users?`,
    `Describe the difference between synchronous and asynchronous processing in a web application.`,
    `How do you validate and secure APIs before shipping them to production?`,
  ];

  const hrBase = [
    `Tell me about a time you worked effectively in a team with different priorities and personalities.`,
    `How do you handle conflict or disagreement with a teammate during a project?`,
    `What motivates you in your current role and what are you looking for next?`,
    `Describe a situation where you had to learn something quickly and apply it under pressure.`,
    `What kind of work environment helps you perform your best?`,
  ];

  const behavioralBase = [
    `Give an example of a challenge you solved using analytical thinking and collaboration.`,
    `Describe a time when you had to balance speed and quality in a deliverable.`,
    `Tell me about a project where you took ownership and drove it to completion.`,
    `How have you handled feedback from a manager or peer in the past?`,
    `What would you do when requirements change mid-project?`,
  ];

  const roleSpecificBase = [
    `How have you used ${jobSkills.join(', ') || 'core technical skills'} in your recent work?`,
    `Describe a project where you applied your experience in a role similar to ${job?.title || 'this position'}.`,
    `What would you prioritize in your first 30 days for this role?`,
    `How do your skills align with the requirements for ${job?.title || 'the role'}?`,
    `How would you contribute to a team working on ${job?.title || 'a product'}?`,
  ];

  const set = {
    technicalQuestions: technicalBase.slice(0, total),
    hrQuestions: hrBase.slice(0, Math.min(3, total)),
    behavioralQuestions: behavioralBase.slice(0, Math.min(3, total)),
    roleSpecificQuestions: roleSpecificBase.slice(0, Math.min(3, total)),
  };

  if (roundKey.includes('hr')) {
    set.technicalQuestions = technicalBase.slice(0, Math.min(2, total));
    set.hrQuestions = hrBase.slice(0, total);
  }

  if (roundKey.includes('technical')) {
    set.technicalQuestions = technicalBase.slice(0, total);
  }

  if (roundKey.includes('manager')) {
    set.behavioralQuestions = behavioralBase.slice(0, total);
  }

  const resumeSkillsText = candidateSkills.length ? candidateSkills.join(', ') : 'core technical stack';
  const experienceText = experienceYears || 2;

  set.technicalQuestions = set.technicalQuestions.map((question, index) =>
    index === 0 ? `Based on your experience of ${experienceText} years and skills in ${resumeSkillsText}, ${question}` : question
  );

  return set;
};

const getInterviews = async (req, res) => {
  const { search, job, round, status, type, date } = req.query;
  const filter = {};

  if (job) filter.jobId = job;
  if (round) filter.round = round;
  if (status) filter.status = normalizeStatus(status);
  if (type) filter.type = String(type);

  if (search) {
    const candidateQuery = await Candidate.find({ fullName: { $regex: search, $options: 'i' } }).select('_id');
    const ids = candidateQuery.map(item => item._id);
    filter.candidateId = { $in: ids.length ? ids : ['000000000000000000000000'] };
  }

  if (date) {
    const targetDate = new Date(date);
    const start = new Date(targetDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(targetDate);
    end.setHours(23, 59, 59, 999);
    filter.date = { $gte: start, $lte: end };
  }

  const interviews = await Interview.find(filter)
    .populate('candidateId', 'fullName email phone currentTitle overallScore latestResume jobMatch')
    .populate('jobId', 'title department requiredSkills location employmentType')
    .populate('createdBy', 'name role')
    .sort({ date: 1, time: 1 });

  res.json({ success: true, data: interviews });
};

const getInterview = async (req, res) => {
  const interview = await Interview.findById(req.params.id)
    .populate('candidateId', 'fullName email phone currentTitle overallScore latestResume jobMatch')
    .populate('jobId', 'title department requiredSkills location employmentType description')
    .populate('createdBy', 'name role');

  if (!interview) {
    return res.status(404).json({ success: false, message: 'Interview not found' });
  }

  res.json({ success: true, data: interview });
};

const createInterview = async (req, res) => {
  const { candidateId, jobId, interviewer, round, type, date, time, meetingLink, notes } = req.body;

  if (!candidateId || !jobId || !interviewer || !date || !time) {
    return res.status(400).json({ success: false, message: 'Candidate, job, interviewer, date, and time are required' });
  }

  const [candidateExists, jobExists] = await Promise.all([
    Candidate.findById(candidateId),
    Job.findById(jobId),
  ]);

  if (!candidateExists) {
    return res.status(404).json({ success: false, message: 'Candidate not found' });
  }

  if (!jobExists) {
    return res.status(404).json({ success: false, message: 'Job not found' });
  }

  const interview = await Interview.create({
    candidateId,
    jobId,
    interviewer,
    round: round || 'Technical',
    type: type || 'Online',
    date: new Date(date),
    time,
    meetingLink: meetingLink || '',
    notes: notes || '',
    status: 'scheduled',
    createdBy: req.user._id,
  });

  const populated = await interview.populate('candidateId', 'fullName email phone currentTitle overallScore latestResume jobMatch');
  await populated.populate('jobId', 'title department requiredSkills location employmentType');

  const jobTitle = populated.jobId?.title || 'the role';
  const candidateName = populated.candidateId?.fullName || 'Candidate';

  try {
    console.log('[NOTIFICATION] Interview Scheduled event triggered');
    console.log('[NOTIFICATION] Recipient HR ID:', req.user?._id);

    const notificationResult = await createNotificationForUser({
      recipientId: req.user?._id,
      title: 'Interview Scheduled',
      message: `Interview scheduled for ${candidateName} for ${jobTitle}.`,
      type: 'INTERVIEW_SCHEDULED',
      relatedId: interview._id,
      relatedType: 'Interview',
    });

    if (notificationResult) {
      console.log('[NOTIFICATION] Interview notification created successfully');
    }
  } catch (error) {
    console.log('[NOTIFICATION ERROR]', error.message);
  }

  try {
    await sendInterviewScheduledEmail({
      interview: populated,
      candidate: candidateExists,
      job: jobExists,
    });
  } catch (error) {
    console.log('[EMAIL ERROR] Interview email sending failed after interview creation:', error.message);
  }

  res.status(201).json({ success: true, data: populated });
};

const updateInterview = async (req, res) => {
  const interview = await Interview.findById(req.params.id);
  if (!interview) {
    return res.status(404).json({ success: false, message: 'Interview not found' });
  }

  const allowedFields = ['candidateId', 'jobId', 'interviewer', 'round', 'type', 'date', 'time', 'meetingLink', 'notes', 'status'];
  const updates = { ...req.body };

  Object.keys(updates).forEach((key) => {
    if (allowedFields.includes(key)) {
      if (key === 'status') {
        interview[key] = normalizeStatus(updates[key]);
      } else if (key === 'date') {
        interview[key] = new Date(updates[key]);
      } else {
        interview[key] = updates[key];
      }
    }
  });

  await interview.save();
  const populated = await interview.populate('candidateId', 'fullName email phone currentTitle overallScore latestResume jobMatch');
  await populated.populate('jobId', 'title department requiredSkills location employmentType');
  res.json({ success: true, data: populated });
};

const deleteInterview = async (req, res) => {
  const interview = await Interview.findById(req.params.id);
  if (!interview) {
    return res.status(404).json({ success: false, message: 'Interview not found' });
  }

  await interview.deleteOne();
  res.json({ success: true, message: 'Interview deleted' });
};

const updateInterviewStatus = async (req, res) => {
  const { status } = req.body;
  const normalized = normalizeStatus(status);

  const interview = await Interview.findById(req.params.id);
  if (!interview) {
    return res.status(404).json({ success: false, message: 'Interview not found' });
  }

  const previousStatus = interview.status;
  interview.status = normalized;
  await interview.save();

  if (previousStatus !== 'completed' && normalized === 'completed') {
    const candidate = await Candidate.findById(interview.candidateId).select('fullName');
    await createNotificationForRoles({
      roles: ['hr', 'recruiter', 'admin'],
      title: 'Interview Completed',
      message: `Interview with ${candidate?.fullName || 'Candidate'} has been completed.`,
      type: 'INTERVIEW_COMPLETED',
      relatedId: interview._id,
      relatedType: 'Interview',
      excludeUserId: req.user?._id,
    });
  }

  const populated = await interview.populate('candidateId', 'fullName email phone currentTitle overallScore latestResume jobMatch');
  await populated.populate('jobId', 'title department requiredSkills location employmentType');
  res.json({ success: true, data: populated });
};

const submitFeedback = async (req, res) => {
  const { technicalSkills, communication, problemSolving, overall, additionalFeedback, recommendation } = req.body;

  const interview = await Interview.findById(req.params.id);
  if (!interview) {
    return res.status(404).json({ success: false, message: 'Interview not found' });
  }

  const requiredRatings = {
    technicalSkills,
    communication,
    problemSolving,
    overall,
  };

  const invalidRating = Object.entries(requiredRatings).find(([_, value]) => {
    const numericValue = Number(value);
    return value === undefined || value === null || Number.isNaN(numericValue) || numericValue < 1 || numericValue > 5;
  });

  if (invalidRating) {
    return res.status(400).json({
      success: false,
      message: `Invalid rating for ${invalidRating[0]}. Ratings must be between 1 and 5.`,
    });
  }

  const normalized = {
    technicalSkills: Number(technicalSkills),
    communication: Number(communication),
    problemSolving: Number(problemSolving),
    overall: Number(overall),
  };

  const previousStatus = interview.status;

  interview.ratings = normalized;
  interview.feedback = {
    technicalSkills: normalized.technicalSkills,
    communication: normalized.communication,
    problemSolving: normalized.problemSolving,
    overall: normalized.overall,
    additionalFeedback: additionalFeedback || '',
  };
  interview.recommendation = recommendation || interview.recommendation || 'Hold';
  interview.status = 'completed';

  await interview.save();

  if (previousStatus !== 'completed' && interview.status === 'completed') {
    const candidate = await Candidate.findById(interview.candidateId).select('fullName');
    await createNotificationForRoles({
      roles: ['hr', 'recruiter', 'admin'],
      title: 'Interview Completed',
      message: `Interview with ${candidate?.fullName || 'Candidate'} has been completed.`,
      type: 'INTERVIEW_COMPLETED',
      relatedId: interview._id,
      relatedType: 'Interview',
      excludeUserId: req.user?._id,
    });
  }

  const populated = await interview.populate('candidateId', 'fullName email phone currentTitle overallScore latestResume jobMatch');
  await populated.populate('jobId', 'title department requiredSkills location employmentType');
  res.json({ success: true, data: populated });
};

const generateQuestions = async (req, res) => {
  const { candidateId, jobId, round, questionCount } = req.body;

  if (!candidateId || !jobId) {
    return res.status(400).json({ success: false, message: 'candidateId and jobId are required' });
  }

  const [candidate, job] = await Promise.all([
    Candidate.findById(candidateId).populate('latestResume'),
    Job.findById(jobId),
  ]);

  if (!candidate) {
    return res.status(404).json({ success: false, message: 'Candidate not found' });
  }

  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found' });
  }

  const payload = buildQuestionSet({ candidate, job, round, questionCount });
  res.json({ success: true, data: payload });
};

module.exports = {
  getInterviews,
  getInterview,
  createInterview,
  updateInterview,
  deleteInterview,
  updateInterviewStatus,
  submitFeedback,
  generateQuestions,
};
