const Candidate = require('../models/Candidate');
const Resume    = require('../models/Resume');

// @desc  Get dashboard analytics
// @route GET /api/analytics/dashboard
const getDashboard = async (req, res) => {
  const [
    totalCandidates,
    totalResumes,
    statusCounts,
    categoryCounts,
    recentCandidates,
    topScorers,
    monthlyTrend,
  ] = await Promise.all([
    Candidate.countDocuments(),
    Resume.countDocuments({ status: 'parsed' }),
    Candidate.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Candidate.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Candidate.find().sort({ createdAt: -1 }).limit(5).populate('latestResume','overallScore category'),
    Candidate.find().sort({ overallScore: -1 }).limit(5).populate('latestResume','skillScore experienceScore'),
    Resume.aggregate([
      { $match: { status: 'parsed' } },
      { $group: {
        _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
        count: { $sum: 1 },
        avgScore: { $avg: '$overallScore' },
      }},
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 },
    ]),
  ]);

  const avgScore = await Resume.aggregate([
    { $match: { status: 'parsed' } },
    { $group: { _id: null, avg: { $avg: '$overallScore' } } },
  ]);

  const scoreDistribution = await Resume.aggregate([
    { $match: { status: 'parsed' } },
    { $bucket: {
      groupBy: '$overallScore',
      boundaries: [0, 20, 40, 60, 80, 101],
      default: 'other',
      output: { count: { $sum: 1 } },
    }},
  ]);

  // Skills frequency
  const topSkills = await Resume.aggregate([
    { $match: { status: 'parsed' } },
    { $unwind: '$skills' },
    { $group: { _id: '$skills.name', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 15 },
  ]);

  const statusMap  = {};
  statusCounts.forEach(s  => { statusMap[s._id]  = s.count; });
  const categoryMap = {};
  categoryCounts.forEach(c => { categoryMap[c._id] = c.count; });

  res.json({
    success: true,
    data: {
      overview: {
        totalCandidates,
        totalResumes,
        avgScore: Math.round(avgScore[0]?.avg || 0),
        shortlisted: statusMap.shortlisted || 0,
        hired:       statusMap.hired       || 0,
        rejected:    statusMap.rejected    || 0,
        inReview:    statusMap.in_review   || 0,
      },
      statusDistribution:   statusMap,
      categoryDistribution: categoryMap,
      scoreDistribution,
      monthlyTrend,
      topSkills,
      recentCandidates,
      topScorers,
    },
  });
};

// @desc  Get skills analytics
// @route GET /api/analytics/skills
const getSkillsAnalytics = async (req, res) => {
  const topSkills = await Resume.aggregate([
    { $match: { status: 'parsed' } },
    { $unwind: '$skills' },
    { $group: {
      _id: { name: '$skills.name', category: '$skills.category' },
      count: { $sum: 1 },
      avgScore: { $avg: '$overallScore' },
    }},
    { $sort: { count: -1 } },
    { $limit: 30 },
    { $project: { name: '$_id.name', category: '$_id.category', count: 1, avgScore: { $round: ['$avgScore', 1] }, _id: 0 } },
  ]);
  res.json({ success: true, data: topSkills });
};

// @desc  Get pipeline analytics
// @route GET /api/analytics/pipeline
const getPipelineAnalytics = async (req, res) => {
  const pipeline = await Candidate.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 }, avgScore: { $avg: '$overallScore' } } },
    { $project: { status: '$_id', count: 1, avgScore: { $round: ['$avgScore', 1] }, _id: 0 } },
  ]);
  res.json({ success: true, data: pipeline });
};

module.exports = { getDashboard, getSkillsAnalytics, getPipelineAnalytics };
