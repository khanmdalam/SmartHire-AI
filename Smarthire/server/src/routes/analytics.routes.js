const express = require('express');
const router  = express.Router();
const { getDashboard, getSkillsAnalytics, getPipelineAnalytics } = require('../controllers/analytics.controller');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/dashboard', getDashboard);
router.get('/skills',    getSkillsAnalytics);
router.get('/pipeline',  getPipelineAnalytics);

module.exports = router;
