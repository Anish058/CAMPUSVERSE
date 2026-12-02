const pool = require('../config/db');

exports.requireLogin = (req, res, next) =>
  req.session.userId ? next() : res.status(401).json({ error: 'Please log in' });

// Always re-reads role/status from the DB so a suspension takes effect immediately.
exports.requireVerified = async (req, res, next) => {
  try {
    if (!req.session.userId) return res.status(401).json({ error: 'Please log in' });
    const [[u]] = await pool.query('SELECT id, role, status FROM users WHERE id = ?', [req.session.userId]);
    if (!u || u.status !== 'verified') return res.status(403).json({ error: 'Account not verified' });
    req.user = u;
    next();
  } catch (e) { next(e); }
};

exports.requireRole = (...roles) => [
  exports.requireVerified,
  (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed' }),
];
