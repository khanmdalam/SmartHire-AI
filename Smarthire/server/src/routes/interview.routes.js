const express = require('express');
const router = express.Router();
const {
  getInterviews,
  getInterview,
  createInterview,
  updateInterview,
  deleteInterview,
  updateInterviewStatus,
  submitFeedback,
  generateQuestions,
} = require('../controllers/interview.controller');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', authorize('admin', 'hr', 'recruiter'), getInterviews);
router.get('/:id', authorize('admin', 'hr', 'recruiter'), getInterview);
router.post('/', authorize('admin', 'hr', 'recruiter'), createInterview);
router.put('/:id', authorize('admin', 'hr', 'recruiter'), updateInterview);
router.patch('/:id/status', authorize('admin', 'hr', 'recruiter'), updateInterviewStatus);
router.post('/:id/feedback', authorize('admin', 'hr'), submitFeedback);
router.delete('/:id', authorize('admin', 'hr', 'recruiter'), deleteInterview);
router.post('/ai/questions', authorize('admin', 'hr', 'recruiter'), generateQuestions);

module.exports = router;
