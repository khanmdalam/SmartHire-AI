const express = require('express');
const router = express.Router();
const { getJobs, getJob, createJob, updateJob, deleteJob, updateJobStatus } = require('../controllers/job.controller');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', getJobs);
router.get('/:id', getJob);
router.post('/', authorize('admin', 'recruiter', 'hr'), createJob);
router.put('/:id', authorize('admin', 'recruiter', 'hr'), updateJob);
router.patch('/:id/status', authorize('admin', 'recruiter', 'hr'), updateJobStatus);
router.delete('/:id', authorize('admin', 'recruiter', 'hr'), deleteJob);

module.exports = router;
