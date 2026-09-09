const express = require('express');
const router  = express.Router();
const { screenCandidate, batchScreen, getTemplates } = require('../controllers/screening.controller');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/templates',          getTemplates);
router.post('/screen/:candidateId', screenCandidate);
router.post('/batch',             batchScreen);

module.exports = router;
