const jwt = require('jsonwebtoken');
require('dotenv').config();

function auth(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch { return res.status(401).json({ error: 'Invalid token' }); }
}

const requireOEM = (req, res, next) =>
  req.user.role === 'oem' ? next() : res.status(403).json({ error: 'OEM only' });

const requireAdmin = (req, res, next) =>
  ['oem', 'admin'].includes(req.user.role) ? next() : res.status(403).json({ error: 'Admin only' });

module.exports = { auth, requireOEM, requireAdmin };
