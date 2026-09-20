const fs = require('fs');
const path = require('path');

const envCandidates = [
  path.join(__dirname, '.env'),
  path.join(__dirname, '..', '.env'),
];
const envPath = envCandidates.find((candidate) => fs.existsSync(candidate));
if (envPath) {
  require('dotenv').config({ path: envPath });
} else {
  require('dotenv').config();
}
require('express-async-errors');

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const cookieParser = require('cookie-parser');

const connectDB = require('./config/db');
const { errorHandler, notFound } = require('./middleware/errorMiddleware');

// Route imports
const authRoutes      = require('./routes/auth.routes');
const resumeRoutes    = require('./routes/resume.routes');
const candidateRoutes = require('./routes/candidate.routes');
const screeningRoutes = require('./routes/screening.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const reportRoutes    = require('./routes/report.routes');
const adminRoutes     = require('./routes/admin.routes');
const jobRoutes       = require('./routes/job.routes');
const interviewRoutes = require('./routes/interview.routes');
const notificationRoutes = require('./routes/notification.routes');

const app = express();

// Connect to MongoDB
connectDB();

// ── Core Middleware ────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,
  methods: ['GET','POST','PUT','DELETE','PATCH','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ── Static files (uploaded resumes) ───────────────────────────────
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ── Health check ──────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'SmartHire API', ts: new Date().toISOString() });
});

// ── API Routes ────────────────────────────────────────────────────
app.use('/api/auth',       authRoutes);
app.use('/api/resumes',    resumeRoutes);
app.use('/api/candidates', candidateRoutes);
app.use('/api/screening',  screeningRoutes);
app.use('/api/jobs',       jobRoutes);
app.use('/api/interviews', interviewRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/analytics',  analyticsRoutes);
app.use('/api/reports',    reportRoutes);
app.use('/api/admin',      adminRoutes);

// ── Error handlers ────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log(`\n🚀 SmartHire server running on http://localhost:${PORT}`);
  console.log(`   ENV: ${process.env.NODE_ENV || 'development'}\n`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => process.exit(0));
});
process.on('unhandledRejection', (err) => {
  console.error('Unhandled Rejection:', err.message);
  server.close(() => process.exit(1));
});
