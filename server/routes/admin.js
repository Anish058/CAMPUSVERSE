const router = require('express').Router();
const pool = require('../config/db');
const { requireRole } = require('../middleware/auth');

// --- Verification (admin only) ---
router.get('/verifications', requireRole('admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.username, u.email, u.course, u.semester, v.student_id_number
       FROM student_verifications v JOIN users u ON u.id = v.user_id WHERE v.status = 'pending' ORDER BY v.id`);
    res.json({ items: rows });
  } catch (e) { next(e); }
});

router.post('/verifications/:userId', requireRole('admin'), async (req, res, next) => {
  try {
    const approve = !!req.body.approve;
    await pool.query('UPDATE student_verifications SET status = ?, reviewed_by = ?, reviewed_at = NOW(), rejection_reason = ? WHERE user_id = ?',
      [approve ? 'approved' : 'rejected', req.user.id, approve ? null : (req.body.reason || '').slice(0, 255), req.params.userId]);
    await pool.query('UPDATE users SET status = ? WHERE id = ? AND role = "student"', [approve ? 'verified' : 'rejected', req.params.userId]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// --- Reports (moderator + admin). Post authors are NOT included here. ---
router.get('/reports', requireRole('moderator', 'admin'), async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT r.id, r.category, r.details, r.created_at, p.id post_id, p.content
       FROM reports r JOIN posts p ON p.id = r.post_id WHERE r.status = 'open' ORDER BY r.id`);
    res.json({ items: rows });
  } catch (e) { next(e); }
});

router.post('/reports/:id/resolve', requireRole('moderator', 'admin'), async (req, res, next) => {
  try {
    const remove = req.body.action === 'remove_post';
    const [[rep]] = await pool.query('SELECT post_id FROM reports WHERE id = ? AND status = "open"', [req.params.id]);
    if (!rep) return res.status(404).json({ error: 'Report not found.' });
    if (remove) await pool.query('UPDATE posts SET is_deleted = 1 WHERE id = ?', [rep.post_id]);
    await pool.query('UPDATE reports SET status = ? WHERE id = ?', [remove ? 'resolved' : 'dismissed', req.params.id]);
    await pool.query('INSERT INTO moderation_actions (moderator_id, report_id, action, reason) VALUES (?,?,?,?)',
      [req.user.id, req.params.id, remove ? 'remove_post' : 'dismiss', (req.body.reason || '').slice(0, 255) || null]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
module.exports = router;
