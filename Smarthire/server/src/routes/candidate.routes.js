const express = require('express');
const router  = express.Router();
const {
  getCandidates,
  getCandidate,
  updateCandidate,
  updateCandidateStage,
  deleteCandidate,
  getTopCandidates,
  bulkUpdateStatus,
  compareCandidates,
} = require('../controllers/candidate.controller');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/top',         getTopCandidates);
router.post('/bulk-status', authorize('admin', 'hr', 'recruiter'), bulkUpdateStatus);
router.post('/compare',    authorize('admin', 'hr', 'recruiter'), compareCandidates);
router.patch('/:id/stage',  authorize('admin', 'hr', 'recruiter'), updateCandidateStage);
router.get('/',            getCandidates);
router.get('/:id',         getCandidate);
router.put('/:id',         updateCandidate);
router.delete('/:id',      deleteCandidate);

module.exports = router;
