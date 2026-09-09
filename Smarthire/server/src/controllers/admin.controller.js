const User      = require('../models/User');
const Candidate = require('../models/Candidate');
const Resume    = require('../models/Resume');

// @desc  Get all users
// @route GET /api/admin/users
const getUsers = async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json({ success: true, data: users });
};

// @desc  Create user
// @route POST /api/admin/users
const createUser = async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ success: false, message: 'name, email and password required' });

  const user = await User.create({ name, email, password, role: role || 'recruiter' });
  res.status(201).json({ success: true, data: user });
};

// @desc  Update user
// @route PUT /api/admin/users/:id
const updateUser = async (req, res) => {
  const { name, email, role, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });

  if (name     !== undefined) user.name     = name;
  if (email    !== undefined) user.email    = email;
  if (role     !== undefined) user.role     = role;
  if (isActive !== undefined) user.isActive = isActive;

  await user.save();
  res.json({ success: true, data: user });
};

// @desc  Delete user
// @route DELETE /api/admin/users/:id
const deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (user._id.toString() === req.user._id.toString())
    return res.status(400).json({ success: false, message: 'Cannot delete your own account' });
  await User.deleteOne({ _id: user._id });
  res.json({ success: true, message: 'User deleted' });
};

// @desc  Get system stats
// @route GET /api/admin/stats
const getStats = async (req, res) => {
  const [users, candidates, resumes] = await Promise.all([
    User.countDocuments(),
    Candidate.countDocuments(),
    Resume.countDocuments(),
  ]);
  res.json({ success: true, data: { users, candidates, resumes } });
};

module.exports = { getUsers, createUser, updateUser, deleteUser, getStats };
