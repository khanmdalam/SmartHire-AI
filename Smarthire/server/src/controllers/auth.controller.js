const jwt = require('jsonwebtoken');
const User = require('../models/User');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// @desc  Register user
// @route POST /api/auth/register
const register = async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ success: false, message: 'Name, email and password are required' });

  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ success: false, message: 'Email already registered' });

  const user = await User.create({ name, email, password, role: role || 'recruiter' });
  const token = generateToken(user._id);

  res.status(201).json({ success: true, token, user });
};

// @desc  Login user
// @route POST /api/auth/login
const login = async (req, res, next) => {
  const { email, password } = req.body;
  try {
    console.log('Login attempt for:', email);
    if (!email || !password)
      return res.status(400).json({ success: false, message: 'Email and password are required' });

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ success: false, message: 'Invalid email or password' });

    if (!user.isActive)
      return res.status(401).json({ success: false, message: 'Account deactivated. Contact admin.' });

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user._id);
    res.json({ success: true, token, user });
  } catch (err) {
    console.error('Error in login:', err);
    next(err);
  }
};

// @desc  Get current user
// @route GET /api/auth/me
const getMe = async (req, res) => {
  res.json({ success: true, user: req.user });
};

// @desc  Update profile
// @route PUT /api/auth/profile
const updateProfile = async (req, res) => {
  const { name, email, avatar, currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');

  if (name)  user.name  = name;
  if (email) user.email = email;
  if (avatar !== undefined) user.avatar = avatar || '';

  if (newPassword) {
    if (!currentPassword)
      return res.status(400).json({ success: false, message: 'Current password required' });
    const match = await user.matchPassword(currentPassword);
    if (!match)
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    user.password = newPassword;
  }

  await user.save();
  res.json({ success: true, user });
};

module.exports = { register, login, getMe, updateProfile };
