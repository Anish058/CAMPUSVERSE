const router = require('express').Router();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { requireLogin } = require('../middleware/auth');

const safe = (u) => ({
  id: u.id,
  fullName: u.full_name,
  username: u.username,
  course: u.course,
  semester: u.semester,
  role: u.role,
  status: u.status,
  avatarUrl: u.avatar_url || null,
});

router.post('/register', async (req, res, next) => {
  try {
    const { fullName, username, email, password, course, semester, studentId } = req.body;
    const sem = Number(semester);
    if (!fullName?.trim() || !/^[a-zA-Z0-9_]{3,30}$/.test(username || '') || !/^\S+@\S+\.\S+$/.test(email || '') ||
      (password || '').length < 8 || !course?.trim() || !(sem >= 1 && sem <= 8))
      return res.status(400).json({ error: 'Check your details: username 3-30 letters/numbers/_, valid email, password 8+ characters, semester 1-8.' });
    const hash = await bcrypt.hash(password, 12);
    const [r] = await pool.query(
      'INSERT INTO users (full_name, username, email, password_hash, course, semester) VALUES (?,?,?,?,?,?)',
      [fullName.trim(), username, email.toLowerCase(), hash, course.trim(), sem]);
    await pool.query('INSERT INTO student_verifications (user_id, student_id_number) VALUES (?,?)', [r.insertId, (studentId || '').slice(0, 50) || null]);
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'That username or email is already in use.' });
    next(e);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const [[u]] = await pool.query('SELECT * FROM users WHERE email = ?', [(req.body.email || '').toLowerCase()]);
    const ok = u && await bcrypt.compare(req.body.password || '', u.password_hash);
    if (!ok) return res.status(401).json({ error: 'Wrong email or password.' });
    req.session.regenerate((err) => { // new session id on login prevents session fixation
      if (err) return next(err);
      req.session.userId = u.id;
      res.json({ user: safe(u) });
    });
  } catch (e) { next(e); }
});

router.post('/logout', (req, res) => req.session.destroy(() => { res.clearCookie('cv.sid'); res.json({ ok: true }); }));

router.get('/me', requireLogin, async (req, res, next) => {
  try {
    const [[u]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.session.userId]);
    u ? res.json({ user: safe(u) }) : res.status(401).json({ error: 'Please log in' });
  } catch (e) { next(e); }
});

router.post('/avatar', requireLogin, async (req, res, next) => {
  try {
    const { avatarUrl } = req.body;
    if (avatarUrl !== null) {
      if (
        typeof avatarUrl !== 'string' ||
        !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(avatarUrl) ||
        avatarUrl.length > 45000
      ) {
        return res.status(400).json({ error: 'Invalid image format or file too large.' });
      }
    }
    await pool.query('UPDATE users SET avatar_url = ? WHERE id = ?', [avatarUrl, req.session.userId]);
    const [[u]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.session.userId]);
    res.json({ user: safe(u) });
  } catch (e) { next(e); }
});

module.exports = router;