  const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'ytm_money_secret_key_2025';
// Sessions expire after one day; users must sign in again for security.
const JWT_EXPIRES = process.env.JWT_EXPIRES || '1d';

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, username: user.username, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
};

const getTokenExpiresAt = (token) => {
  const decoded = jwt.decode(token);
  return decoded?.exp ? decoded.exp * 1000 : Date.now() + 24 * 60 * 60 * 1000;
};

const formatUserPayload = (user) => ({
  id: user._id,
  username: user.username,
  displayName: user.displayName || user.username,
  phoneNumber: user.phoneNumber || '',
  avatarUrl: user.avatarUrl || '',
  role: user.role,
});

// POST /api/auth/login
const login = async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ message: 'Username and password are required.' });

    const user = await User.findOne({ username, isActive: true });
    if (!user) return res.status(401).json({ message: 'Invalid credentials.' });

    const isMatch = await user.matchPassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials.' });

    const token = generateToken(user);
    res.json({
      token,
      expiresAt: getTokenExpiresAt(token),
      user: formatUserPayload(user),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error during login.' });
  }
};

// GET /api/auth/me  (verify token)
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user || !user.isActive) return res.status(401).json({ message: 'User not found.' });
    res.json(formatUserPayload(user));
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// ── Admin-only controllers ────────────────────────────────────────────────────

// GET /api/auth/users  (admin only)
const getUsers = async (req, res) => {
  try {
    const users = await User.find({}).select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/auth/users  (admin only — create account)
const createUser = async (req, res) => {
  try {
    const { username, password, displayName, role } = req.body;
    if (!username || !password)
      return res.status(400).json({ message: 'Username and password are required.' });

    const exists = await User.findOne({ username });
    if (exists) return res.status(409).json({ message: 'Username already exists.' });

    const newUser = await User.create({
      username,
      password,
      displayName: displayName || username,
      role: role === 'admin' ? 'admin' : 'user',
      createdBy: req.user.id,
    });

    res.status(201).json({
      id: newUser._id,
      username: newUser.username,
      displayName: newUser.displayName,
      role: newUser.role,
      isActive: newUser.isActive,
      createdAt: newUser.createdAt,
    });
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// PUT /api/auth/profile  (logged-in user — update own profile)
const updateProfile = async (req, res) => {
  try {
    const { displayName, phoneNumber, avatarUrl, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user.id);
    if (!user || !user.isActive) return res.status(401).json({ message: 'User not found.' });

    if (displayName !== undefined) {
      const trimmed = String(displayName).trim();
      if (trimmed.length < 1 || trimmed.length > 80) {
        return res.status(400).json({ message: 'Display name must be 1–80 characters.' });
      }
      user.displayName = trimmed;
    }

    if (phoneNumber !== undefined) {
      const cleaned = String(phoneNumber).trim();
      if (cleaned && !/^[+\d\s()-]{6,20}$/.test(cleaned)) {
        return res.status(400).json({ message: 'Please enter a valid mobile number (6–20 digits).' });
      }
      user.phoneNumber = cleaned;
    }

    if (avatarUrl !== undefined) {
      user.avatarUrl = avatarUrl ? String(avatarUrl).trim() : '';
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      if (String(newPassword).length < 6) {
        return res.status(400).json({ message: 'New password must be at least 6 characters.' });
      }
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) return res.status(401).json({ message: 'Current password is incorrect.' });
      user.password = newPassword;
    }

    await user.save();
    res.json(formatUserPayload(user));
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// PUT /api/auth/users/:id  (admin only — update)
const updateUser = async (req, res) => {
  try {
    const { displayName, role, isActive, password } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    // Prevent deactivating own account
    if (isActive === false && req.params.id === req.user.id) {
      return res.status(400).json({ message: 'Cannot deactivate your own account.' });
    }

    // Prevent demoting the only admin
    if (user.role === 'admin' && role === 'user') {
      const adminCount = await User.countDocuments({ role: 'admin', isActive: true });
      if (adminCount <= 1) return res.status(400).json({ message: 'Cannot remove the last admin.' });
    }

    if (displayName !== undefined) user.displayName = displayName;
    if (role !== undefined) user.role = role === 'admin' ? 'admin' : 'user';
    if (isActive !== undefined) user.isActive = isActive;
    if (password) user.password = password; // will be hashed by pre-save

    await user.save();
    res.json({
      id: user._id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      isActive: user.isActive,
    });
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// DELETE /api/auth/users/:id  (admin only)
const deleteUser = async (req, res) => {
  try {
    if (req.params.id === req.user.id)
      return res.status(400).json({ message: 'Cannot delete your own account.' });

    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ message: 'User deleted.' });
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// POST /api/auth/seed-admin  (one-time setup — creates first admin if none exists)
const seedAdmin = async (req, res) => {
  try {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ message: 'Seed route is disabled in production.' });
    }
    const count = await User.countDocuments({ role: 'admin' });
    if (count > 0) return res.status(409).json({ message: 'Admin already exists.' });

    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ message: 'Username and password required.' });

    const admin = await User.create({ username, password, displayName: username, role: 'admin' });
    res.status(201).json({ message: 'Admin created.', username: admin.username });
  } catch (err) {
    res.status(500).json({ message: 'Server error.' });
  }
};

// DELETE /api/auth/reset-data — Wipes all financial data for the logged-in user
const Expense = require('../models/Expense');
const CurrencyBank = require('../models/CurrencyBank');
const Goal = require('../models/Goal');
const Deposit = require('../models/Deposit');
const PeriodSnapshot = require('../models/PeriodSnapshot');
const SalaryInfo = require('../models/SalaryInfo');
const UserPayrollState = require('../models/UserPayrollState');
const HistoryClaimSalary = require('../models/HistoryClaimSalary');

const resetUserData = async (req, res) => {
  try {
    const userId = req.user.id;

    // Delete all financial records of this user (keep login account & profile intact)
    await Promise.all([
      Expense.deleteMany({ userId }),
      CurrencyBank.deleteMany({ userId }),
      Goal.deleteMany({ userId }),
      Deposit.deleteMany({ userId }),
      PeriodSnapshot.deleteMany({ userId }),
      SalaryInfo.deleteMany({ userId }),
      UserPayrollState.deleteMany({ userId }),
      HistoryClaimSalary.deleteMany({ userId }),
    ]);

    res.json({ message: 'All user data has been reset successfully.' });
  } catch (err) {
    console.error('Reset user data error:', err);
    res.status(500).json({ message: 'Server error during data reset.' });
  }
};

module.exports = { login, getMe, getUsers, createUser, updateUser, deleteUser, seedAdmin, resetUserData, updateProfile };
