const nodemailer = require('nodemailer');

const getTransporter = async () => {
  const host = process.env.EMAIL_HOST;
  const port = Number(process.env.EMAIL_PORT);
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASSWORD;

  const isConfigured = Boolean(host && port && user && pass);
  console.log('[EMAIL] SMTP configured:', isConfigured);

  if (!isConfigured) {
    console.log('[EMAIL ERROR] SMTP configuration missing. Check EMAIL_HOST, EMAIL_PORT, EMAIL_USER, and EMAIL_PASSWORD.');
    return null;
  }

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT),
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
    tls: {
      rejectUnauthorized: false,
    },
  });

  try {
    await transporter.verify();
    console.log('[EMAIL] SMTP connection successful');
    return transporter;
  } catch (error) {
    console.log(`[EMAIL ERROR] SMTP connection failed: ${error.message}`);
    return null;
  }
};

const sendEmail = async ({ to, subject, html, text }) => {
  if (!to) {
    console.log('[EMAIL ERROR] No recipient email address provided');
    return { sent: false, reason: 'No recipient email address provided' };
  }

  console.log('[EMAIL] Interview email trigger called');
  console.log('[EMAIL] Recipient configured:', Boolean(to));

  const transporter = await getTransporter();
  console.log('[EMAIL] SMTP transporter configured:', Boolean(transporter));

  if (!transporter) {
    return { sent: false, reason: 'Email configuration missing' };
  }

  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  try {
    console.log('[EMAIL] Sending interview scheduled email...');
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });

    console.log('[EMAIL] Email sent successfully');
    console.log(`[EMAIL] Message ID: ${info.messageId}`);
    return {
      sent: true,
      messageId: info.messageId,
      accepted: info.accepted || [],
      rejected: info.rejected || [],
    };
  } catch (error) {
    console.log(`[EMAIL ERROR] ${error.message}`);
    return {
      sent: false,
      reason: error.message,
    };
  }
};

module.exports = { sendEmail };
