const express = require('express');
const router  = express.Router();
const { getCandidates, getCandidate, updateCandidate, deleteCandidate, getTopCandidates, bulkUpdateStatus } = require('../controllers/candidate.controller');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/top',         getTopCandidates);
router.post('/bulk-status', bulkUpdateStatus);
router.get('/',            getCandidates);
router.get('/:id',         getCandidate);
router.put('/:id',         updateCandidate);
router.delete('/:id',      deleteCandidate);

module.exports = router;
