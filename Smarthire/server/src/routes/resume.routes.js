const express = require('express');
const router  = express.Router();
const { uploadResume, getResumes, getResume, downloadResume, deleteResume, rescoreResume } = require('../controllers/resume.controller');
const { protect } = require('../middleware/authMiddleware');
const upload  = require('../middleware/uploadMiddleware');

router.use(protect);

router.post('/upload', upload.single('resume'), uploadResume);
router.get('/',        getResumes);
router.get('/:id/download', downloadResume);
router.get('/:id',     getResume);
router.delete('/:id',  deleteResume);
router.post('/:id/rescore', rescoreResume);

module.exports = router;
