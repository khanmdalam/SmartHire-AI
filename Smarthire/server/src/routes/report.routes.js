const express = require('express');
const router  = express.Router();
const { generateReport, getReports, getReport, deleteReport } = require('../controllers/report.controller');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/',   generateReport);
router.get('/',    getReports);
router.get('/:id', getReport);
router.delete('/:id', deleteReport);

module.exports = router;
