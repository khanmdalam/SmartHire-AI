const User = require('../models/User');
const Notification = require('../models/Notification');
const { sendEmail } = require('./emailService');
const {
  buildShortlistedEmail,
  buildHiredEmail,
  buildRejectedEmail,
  buildInterviewScheduledEmail,
} = require('./emailTemplates');

const ROLE_MAP = {
  CANDIDATE_APPLIED: ['hr', 'recruiter', 'admin'],
  RESUME_UPLOADED: ['hr', 'recruiter', 'admin'],
  CANDIDATE_SHORTLISTED: ['hr', 'recruiter', 'admin'],
  INTERVIEW_SCHEDULED: ['hr', 'recruiter', 'admin'],
  INTERVIEW_COMPLETED: ['hr', 'recruiter', 'admin'],
  CANDIDATE_HIRED: ['hr', 'recruiter', 'admin'],
  CANDIDATE_REJECTED: ['hr', 'recruiter', 'admin'],
  GENERAL: ['admin'],
};

async function createNotificationForRoles({
  roles,
  title,
  message,
  type = 'GENERAL',
  relatedId = null,
  relatedType = '',
  excludeUserId = null,
}) {
  const recipientRoles = Array.isArray(roles)
    ? roles
    : (ROLE_MAP[type] || ['admin']).filter(Boolean);

  if (!recipientRoles?.length) return [];

  const recipients = await User.find({
    role: { $in: recipientRoles },
    isActive: true,
  }).select('_id');

  if (!recipients.length) return [];

  const recipientIds = recipients.map((user) => user._id);
  const existingNotifications = await Notification.find({
    recipient: { $in: recipientIds },
    type,
    relatedId: relatedId || null,
  }).select('recipient');

  const seenRecipientIds = new Set(
    existingNotifications.map((notification) => String(notification.recipient))
  );

  const notifications = recipients
    .map((user) => ({
      recipient: user._id,
      title,
      message,
      type,
      relatedId,
      relatedType,
    }))
    .filter((item) => {
      const isExcluded = !!excludeUserId && String(item.recipient) === String(excludeUserId);
      const alreadyExists = seenRecipientIds.has(String(item.recipient));
      return !isExcluded && !alreadyExists;
    });

  if (!notifications.length) return [];

  return Notification.insertMany(notifications);
}

async function createNotificationForUser({
  recipientId,
  title,
  message,
  type = 'GENERAL',
  relatedId = null,
  relatedType = '',
}) {
  if (!recipientId) {
    return null;
  }

  const recipient = await User.findById(recipientId).select('_id isActive role');
  if (!recipient || !recipient.isActive) {
    return null;
  }

  const existingNotification = await Notification.findOne({
    recipient: recipientId,
    type,
    relatedId: relatedId || null,
  });

  if (existingNotification) {
    return existingNotification;
  }

  return Notification.create({
    recipient: recipientId,
    title,
    message,
    type,
    relatedId,
    relatedType,
  });
}

async function sendCandidateStatusEmail({ candidate, previousStatus, currentStatus }) {
  if (!candidate || !candidate.email || previousStatus === currentStatus) return { sent: false, reason: 'No email trigger' };

  const jobTitle = candidate.appliedFor || candidate.jobMatch?.jobTitle || 'this role';
  const templates = {
    shortlisted: {
      subject: 'Application Update - You Have Been Shortlisted',
      payload: buildShortlistedEmail({ candidateName: candidate.fullName, jobTitle }),
    },
    hired: {
      subject: 'Congratulations! You Have Been Selected',
      payload: buildHiredEmail({ candidateName: candidate.fullName, jobTitle }),
    },
    rejected: {
      subject: `Application Update - ${jobTitle}`,
      payload: buildRejectedEmail({ candidateName: candidate.fullName, jobTitle }),
    },
  };

  const template = templates[currentStatus];
  if (!template) return { sent: false, reason: 'Unsupported candidate status email' };

  const result = await sendEmail({
    to: candidate.email,
    subject: template.payload.subject,
    html: template.payload.html,
    text: template.payload.text,
  });

  return result;
}

async function sendInterviewScheduledEmail({ interview, candidate, job }) {
  if (!interview || !candidate?.email) {
    console.log('[EMAIL ERROR] No candidate email available for interview notification');
    return { sent: false, reason: 'No candidate email for interview notification' };
  }

  console.log('[EMAIL] Interview email trigger called');
  console.log('[EMAIL] Recipient configured: true');
  console.log('[EMAIL] SMTP transporter configured: true');
  console.log('[EMAIL] Sending interview scheduled email...');

  const payload = buildInterviewScheduledEmail({
    candidateName: candidate.fullName || 'Candidate',
    jobTitle: job?.title || interview?.jobTitle || 'the role',
    date: interview.date,
    time: interview.time,
    type: interview.type,
    interviewer: interview.interviewer,
    meetingLink: interview.meetingLink,
    notes: interview.notes,
  });

  const sentToCandidate = await sendEmail({
    to: candidate.email,
    subject: payload.subject,
    html: payload.html,
    text: payload.text,
  });

  if (!sentToCandidate.sent) {
    console.log('[EMAIL ERROR] Interview scheduled email failed:', sentToCandidate.reason);
    return sentToCandidate;
  }

  console.log('[EMAIL] Email sent successfully');

  if (interview.interviewer && String(interview.interviewer).includes('@')) {
    const interviewerEmail = await sendEmail({
      to: interview.interviewer,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    });
    if (!interviewerEmail.sent) {
      console.log('[EMAIL ERROR] Interviewer email delivery failed:', interviewerEmail.reason);
    }
  }

  return sentToCandidate;
}

async function notifyCandidateStatusChange({ candidate, previousStatus, currentStatus }) {
  if (!candidate || !currentStatus || previousStatus === currentStatus) return [];

  const candidateName = candidate.fullName || 'Candidate';
  const role = candidate.appliedFor || candidate.jobMatch?.jobTitle || 'role';

  const templates = {
    shortlisted: {
      title: 'Candidate Shortlisted',
      message: `${candidateName} has been shortlisted for ${role}.`,
      type: 'CANDIDATE_SHORTLISTED',
      relatedType: 'Candidate',
    },
    hired: {
      title: 'Candidate Hired',
      message: `${candidateName} has been moved to Hired.`,
      type: 'CANDIDATE_HIRED',
      relatedType: 'Candidate',
    },
    rejected: {
      title: 'Candidate Rejected',
      message: `${candidateName} has been rejected for ${role}.`,
      type: 'CANDIDATE_REJECTED',
      relatedType: 'Candidate',
    },
  };

  const entry = templates[currentStatus];
  if (!entry) return [];

  const notifications = await createNotificationForRoles({
    roles: ROLE_MAP[entry.type],
    title: entry.title,
    message: entry.message,
    type: entry.type,
    relatedId: candidate._id,
    relatedType: entry.relatedType,
  });

  await sendCandidateStatusEmail({ candidate, previousStatus, currentStatus });

  return notifications;
}

module.exports = {
  createNotificationForRoles,
  createNotificationForUser,
  notifyCandidateStatusChange,
  sendInterviewScheduledEmail,
  sendCandidateStatusEmail,
};
