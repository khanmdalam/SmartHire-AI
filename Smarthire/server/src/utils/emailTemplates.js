const escapeHtml = (value = '') => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const formatDate = (value) => {
  if (!value) return 'To be confirmed';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatTime = (value) => {
  if (!value) return 'To be confirmed';
  return value;
};

const baseTemplate = ({ subject, heading, message, bodyHtml }) => `
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0; padding:0; background:#f4f7fb; font-family:Arial, Helvetica, sans-serif; color:#1f2937;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7fb; padding:32px 0;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:640px; background:#ffffff; border-radius:12px; overflow:hidden; border:1px solid #e5e7eb;">
            <tr>
              <td style="background:linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%); padding:24px 32px; color:#ffffff;">
                <div style="font-size:24px; font-weight:700; letter-spacing:0.5px;">SmartHire AI</div>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <div style="font-size:28px; font-weight:700; color:#111827; margin-bottom:12px;">${escapeHtml(heading)}</div>
                <div style="font-size:16px; line-height:1.7; color:#374151; margin-bottom:20px;">${message}</div>
                ${bodyHtml}
                <div style="margin-top:28px; padding-top:20px; border-top:1px solid #e5e7eb; font-size:14px; color:#4b5563; line-height:1.7;">
                  Regards,<br />
                  <strong>SmartHire AI</strong>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

const buildInterviewScheduledEmail = ({
  candidateName,
  jobTitle,
  date,
  time,
  type,
  interviewer,
  meetingLink,
  notes,
}) => {
  const subject = `Interview Scheduled - ${jobTitle || 'Role'}`;
  const safeName = escapeHtml(candidateName || 'Candidate');
  const safeJobTitle = escapeHtml(jobTitle || 'the role');
  const safeDate = escapeHtml(formatDate(date));
  const safeTime = escapeHtml(formatTime(time));
  const safeType = escapeHtml(type || 'Online');
  const safeInterviewer = escapeHtml(interviewer || 'Assigned interviewer');
  const safeMeetingLink = meetingLink ? `<a href="${escapeHtml(meetingLink)}" style="color:#2563eb;">${escapeHtml(meetingLink)}</a>` : '<span style="color:#6b7280;">Not available yet</span>';
  const safeNotes = escapeHtml(notes || 'No additional notes provided.');

  const html = baseTemplate({
    subject,
    heading: 'Interview Scheduled',
    message: `Hello ${safeName},<br /><br />Your interview for the ${safeJobTitle} position has been scheduled.`,
    bodyHtml: `
      <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse; background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px; color:#111827; font-size:15px;">
        <tr>
          <td style="width:180px; font-weight:700; color:#374151;">Date</td>
          <td>${safeDate}</td>
        </tr>
        <tr>
          <td style="width:180px; font-weight:700; color:#374151;">Time</td>
          <td>${safeTime}</td>
        </tr>
        <tr>
          <td style="width:180px; font-weight:700; color:#374151;">Interview Type</td>
          <td>${safeType}</td>
        </tr>
        <tr>
          <td style="width:180px; font-weight:700; color:#374151;">Interviewer</td>
          <td>${safeInterviewer}</td>
        </tr>
        <tr>
          <td style="width:180px; font-weight:700; color:#374151;">Meeting Link</td>
          <td>${safeMeetingLink}</td>
        </tr>
        <tr>
          <td style="width:180px; font-weight:700; color:#374151;">Notes</td>
          <td>${safeNotes}</td>
        </tr>
      </table>
    `,
  });

  return { subject, html, text: `Hello ${candidateName || 'Candidate'},\n\nYour interview for the ${jobTitle || 'role'} position has been scheduled.\nDate: ${formatDate(date)}\nTime: ${formatTime(time)}\nInterview Type: ${type || 'Online'}\nInterviewer: ${interviewer || 'Assigned interviewer'}\nMeeting Link: ${meetingLink || 'Not available yet'}\nNotes: ${notes || 'No additional notes provided.'}` };
};

const buildShortlistedEmail = ({ candidateName, jobTitle }) => {
  const subject = 'Application Update - You Have Been Shortlisted';
  const safeName = escapeHtml(candidateName || 'Candidate');
  const safeJobTitle = escapeHtml(jobTitle || 'this role');

  const html = baseTemplate({
    subject,
    heading: 'You Have Been Shortlisted',
    message: `Hello ${safeName},<br /><br />We are pleased to inform you that your application for the ${safeJobTitle} position has moved to the shortlisted stage.`,
    bodyHtml: `
      <div style="background:#ecfdf5; border:1px solid #bbf7d0; border-radius:10px; padding:18px; color:#166534; font-size:15px; line-height:1.7;">
        We appreciate your time and interest in this opportunity. Our team will review your profile further and contact you with the next steps.
      </div>
    `,
  });

  return { subject, html, text: `Hello ${candidateName || 'Candidate'},\n\nWe are pleased to inform you that your application for the ${jobTitle || 'role'} position has moved to the shortlisted stage.\nWe appreciate your interest and will contact you with the next steps.` };
};

const buildHiredEmail = ({ candidateName, jobTitle }) => {
  const subject = 'Congratulations! You Have Been Selected';
  const safeName = escapeHtml(candidateName || 'Candidate');
  const safeJobTitle = escapeHtml(jobTitle || 'this role');

  const html = baseTemplate({
    subject,
    heading: 'Congratulations!',
    message: `Hello ${safeName},<br /><br />We are delighted to share that you have been selected for the ${safeJobTitle} opportunity.`,
    bodyHtml: `
      <div style="background:#fef3c7; border:1px solid #fcd34d; border-radius:10px; padding:18px; color:#92400e; font-size:15px; line-height:1.7;">
        We are excited to welcome you to the next stage. Our hiring team will reach out with the next steps and onboarding details shortly.
      </div>
    `,
  });

  return { subject, html, text: `Hello ${candidateName || 'Candidate'},\n\nWe are delighted to share that you have been selected for the ${jobTitle || 'role'} opportunity.\nOur hiring team will contact you with the next steps shortly.` };
};

const buildRejectedEmail = ({ candidateName, jobTitle }) => {
  const subject = `Application Update - ${jobTitle || 'Role'}`;
  const safeName = escapeHtml(candidateName || 'Candidate');
  const safeJobTitle = escapeHtml(jobTitle || 'this role');

  const html = baseTemplate({
    subject,
    heading: 'Application Update',
    message: `Hello ${safeName},<br /><br />Thank you for your interest in the ${safeJobTitle} position. After careful consideration, we have decided to move forward with other candidates for this opportunity.`,
    bodyHtml: `
      <div style="background:#f3f4f6; border:1px solid #e5e7eb; border-radius:10px; padding:18px; color:#374151; font-size:15px; line-height:1.7;">
        We sincerely appreciate the time you invested in the process and value your interest in our company. We encourage you to keep an eye on future openings that may align with your experience and expertise.
      </div>
    `,
  });

  return { subject, html, text: `Hello ${candidateName || 'Candidate'},\n\nThank you for your interest in the ${jobTitle || 'role'} position. After careful consideration, we have decided to move forward with other candidates for this opportunity.\nWe value your time and encourage you to apply again for future openings.` };
};

module.exports = {
  buildInterviewScheduledEmail,
  buildShortlistedEmail,
  buildHiredEmail,
  buildRejectedEmail,
};
