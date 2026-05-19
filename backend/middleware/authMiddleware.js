const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'ytm_money_secret_key_2025';

// Verify JWT token
const protect = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) return res.status(401).json({ message: 'No token provided.' });

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // { id, username, role }
    next();
  } catch {
    return res.status(401).json({ message: 'Token invalid or expired.' });
  }
};

// Admin role guard
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin')
    return res.status(403).json({ message: 'Admin access required.' });
  next();
};

module.exports = { protect, adminOnly };
