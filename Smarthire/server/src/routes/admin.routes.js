const express = require('express');
const router  = express.Router();
const { getUsers, createUser, updateUser, deleteUser, getStats } = require('../controllers/admin.controller');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect, authorize('admin'));

router.get('/stats',     getStats);
router.get('/users',     getUsers);
router.post('/users',    createUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

module.exports = router;
