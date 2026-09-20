const path = require('path');
const fs   = require('fs');
const Resume    = require('../models/Resume');
const Candidate = require('../models/Candidate');
const { createNotificationForRoles } = require('../utils/notificationService');
const { parseResumeText } = require('../utils/resumeParser');
const { scoreResume }     = require('../utils/scorer');
const { extractText }     = require('../utils/fileExtractor');

// @desc  Download existing resume file
// @route GET /api/resumes/:id/download
const downloadResume = async (req, res) => {
  const resume = await Resume.findById(req.params.id);
  if (!resume) {
    return res.status(404).json({ success: false, message: 'Resume not found' });
  }

  const fileName = path.basename(resume.fileUrl || resume.fileName || 'resume');
  const filePath = path.join(__dirname, '../../uploads', fileName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ success: false, message: 'Resume file not found' });
  }

  const originalName = String(resume.fileName || fileName || 'resume');
  res.setHeader('Content-Disposition', `attachment; filename="${originalName.replace(/"/g, '')}"`);
  res.setHeader('Content-Type', resume.mimeType || 'application/octet-stream');
  res.sendFile(filePath);
};

// @desc  Upload & parse resume
// @route POST /api/resumes/upload
const uploadResume = async (req, res) => {
  if (!req.file)
    return res.status(400).json({ success: false, message: 'No file uploaded' });

  const fileUrl = `/uploads/${req.file.filename}`;

  // Create resume record
  const resume = await Resume.create({
    uploadedBy: req.user._id,
    fileName:   req.file.originalname,
    fileUrl,
    fileSize:   req.file.size,
    mimeType:   req.file.mimetype,
    status:     'parsing',
    jobTitle:       req.body.jobTitle || '',
    jobDescription: req.body.jobDescription || '',
  });

  // Extract text from file
  let rawText = '';
  try {
    rawText = await extractText(req.file.path, req.file.mimetype, req.file.originalname);
  } catch (e) {
    console.error('Text extraction error:', e.message);
  }

  // Parse
  const parsed = parseResumeText(rawText);

  // Score
  const scores = scoreResume(parsed, req.body.jobTitle, req.body.jobDescription);

  // Update resume with parsed data + scores
  Object.assign(resume, {
    rawText,
    ...parsed,
    ...scores,
    status: 'parsed',
  });
  await resume.save();

  // Upsert candidate
  let candidate = await Candidate.findOne({ email: parsed.email });
  if (!candidate && parsed.email) {
    candidate = await Candidate.create({
      fullName:     parsed.fullName || 'Unknown',
      email:        parsed.email,
      phone:        parsed.phone,
      location:     parsed.location,
      linkedinUrl:  parsed.linkedinUrl,
      githubUrl:    parsed.githubUrl,
      currentTitle: parsed.experience?.[0]?.title || '',
      summary:      parsed.summary,
      overallScore: scores.overallScore,
      category:     scores.category,
      latestResume: resume._id,
      resumes:      [resume._id],
      appliedFor:   req.body.jobTitle || '',
      addedBy:      req.user._id,
    });
  } else if (candidate) {
    candidate.resumes.addToSet(resume._id);
    candidate.latestResume = resume._id;
    if (scores.overallScore > candidate.overallScore) {
      candidate.overallScore = scores.overallScore;
      candidate.category     = scores.category;
    }
    await candidate.save();
  }

  if (candidate) {
    resume.candidate = candidate._id;
    await resume.save();

    await createNotificationForRoles({
      roles: ['hr', 'recruiter', 'admin'],
      title: 'New Candidate',
      message: `New candidate applied for ${candidate.appliedFor || 'the open role'}.`,
      type: 'CANDIDATE_APPLIED',
      relatedId: candidate._id,
      relatedType: 'Candidate',
    });
  }

  const resumeOwnerName = resume.fullName || candidate?.fullName || 'candidate';
  const resumeUploadMessage = resumeOwnerName && resumeOwnerName !== 'candidate'
    ? `Resume uploaded for ${resumeOwnerName} and is ready for screening.`
    : 'New resume has been uploaded and is ready for screening.';

  await createNotificationForRoles({
    roles: ['hr', 'recruiter', 'admin'],
    title: 'New Resume Uploaded',
    message: resumeUploadMessage,
    type: 'RESUME_UPLOADED',
    relatedId: resume._id,
    relatedType: 'Resume',
  });

  res.status(201).json({ success: true, data: { resume, candidate } });
};

// @desc  Get all resumes
// @route GET /api/resumes
const getResumes = async (req, res) => {
  const page  = parseInt(req.query.page)  || 1;
  const limit = parseInt(req.query.limit) || 10;
  const skip  = (page - 1) * limit;

  const filter = {};
  if (req.query.status)   filter.status   = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.search) {
    const re = new RegExp(req.query.search, 'i');
    filter.$or = [{ fullName: re }, { email: re }, { fileName: re }];
  }

  const [resumes, total] = await Promise.all([
    Resume.find(filter)
      .populate('uploadedBy', 'name email')
      .populate('candidate', 'fullName status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Resume.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: resumes,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
};

// @desc  Get single resume
// @route GET /api/resumes/:id
const getResume = async (req, res) => {
  const resume = await Resume.findById(req.params.id)
    .populate('uploadedBy', 'name email')
    .populate('candidate');
  if (!resume) return res.status(404).json({ success: false, message: 'Resume not found' });
  res.json({ success: true, data: resume });
};

// @desc  Delete resume
// @route DELETE /api/resumes/:id
const deleteResume = async (req, res) => {
  const resume = await Resume.findById(req.params.id);
  if (!resume) return res.status(404).json({ success: false, message: 'Resume not found' });

  // Remove file from disk
  const filePath = path.join(__dirname, '../../uploads', path.basename(resume.fileUrl));
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  await Resume.deleteOne({ _id: resume._id });
  res.json({ success: true, message: 'Resume deleted' });
};

// @desc  Re-score resume against new job
// @route POST /api/resumes/:id/rescore
const rescoreResume = async (req, res) => {
  const resume = await Resume.findById(req.params.id);
  if (!resume) return res.status(404).json({ success: false, message: 'Resume not found' });

  const parsed = {
    skills: resume.skills, experience: resume.experience,
    education: resume.education, certifications: resume.certifications,
    totalExperienceYears: resume.totalExperienceYears, summary: resume.summary,
  };

  const scores = scoreResume(parsed, req.body.jobTitle, req.body.jobDescription);
  Object.assign(resume, scores, {
    jobTitle: req.body.jobTitle || resume.jobTitle,
    jobDescription: req.body.jobDescription || resume.jobDescription,
  });
  await resume.save();

  res.json({ success: true, data: resume });
};

module.exports = { uploadResume, getResumes, getResume, downloadResume, deleteResume, rescoreResume };
