const router = require('express').Router();
const pool = require('../config/db');
const { requireVerified } = require('../middleware/auth');
router.use(requireVerified);

const ADJ = ['Quiet', 'Curious', 'Sleepy', 'Brave', 'Sunny', 'Midnight', 'Gentle', 'Wandering'];
const ANI = ['Panda', 'Fox', 'Owl', 'Otter', 'Yak', 'Lynx', 'Heron', 'Gecko'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

async function aliasFor(postId, userId) {
  await pool.query('INSERT IGNORE INTO anonymous_aliases (post_id, user_id, alias) VALUES (?,?,?)',
    [postId, userId, `${pick(ADJ)} ${pick(ANI)} ${Math.floor(Math.random() * 90 + 10)}`]);
}

// The ONLY place an author becomes public: anonymous rows never expose name, username or id.
const shape = (r, me) => ({
  id: r.id, type: r.type, content: r.content, createdAt: r.created_at, edited: !!r.edited_at,
  likes: r.likes, comments: r.comments, liked: !!r.liked, anonymous: !!r.is_anonymous,
  mine: r.author_id === me,
  author: r.is_anonymous ? { name: r.alias || 'Anonymous', username: null } : { name: r.full_name, username: r.username },
});

router.get('/', async (req, res, next) => {
  try {
    const before = Number(req.query.before) || 2147483647;
    const [rows] = await pool.query(
      `SELECT p.*, u.full_name, u.username, a.alias,
        (SELECT COUNT(*) FROM reactions r WHERE r.post_id = p.id) likes,
        (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id AND c.is_deleted = 0) comments,
        EXISTS(SELECT 1 FROM reactions r WHERE r.post_id = p.id AND r.user_id = ?) liked
       FROM posts p JOIN users u ON u.id = p.author_id
       LEFT JOIN anonymous_aliases a ON a.post_id = p.id AND a.user_id = p.author_id
       WHERE p.is_deleted = 0 AND p.id < ? ORDER BY p.id DESC LIMIT 10`, [req.user.id, before]);
    res.json({ posts: rows.map((r) => shape(r, req.user.id)), next: rows.length === 10 ? rows[9].id : null });
  } catch (e) { next(e); }
});

router.post('/', async (req, res, next) => {
  try {
    const { content, type = 'text', anonymous = false } = req.body;
    if (!content?.trim() || content.length > 2000) return res.status(400).json({ error: 'Write 1-2000 characters.' });
    if (!['text', 'question', 'discussion', 'announcement'].includes(type)) return res.status(400).json({ error: 'Bad post type.' });
    if (type === 'announcement' && req.user.role === 'student') return res.status(403).json({ error: 'Only staff can post announcements.' });
    const [r] = await pool.query('INSERT INTO posts (author_id, type, content, is_anonymous) VALUES (?,?,?,?)',
      [req.user.id, type, content.trim(), anonymous ? 1 : 0]);
    if (anonymous) await aliasFor(r.insertId, req.user.id);
    res.status(201).json({ id: r.insertId });
  } catch (e) { next(e); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const c = (req.body.content || '').trim();
    if (!c || c.length > 2000) return res.status(400).json({ error: 'Write 1-2000 characters.' });
    const [r] = await pool.query('UPDATE posts SET content = ?, edited_at = NOW() WHERE id = ? AND author_id = ? AND is_deleted = 0', [c, req.params.id, req.user.id]);
    r.affectedRows ? res.json({ ok: true }) : res.status(404).json({ error: 'Post not found.' });
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const [r] = await pool.query('UPDATE posts SET is_deleted = 1 WHERE id = ? AND author_id = ?', [req.params.id, req.user.id]);
    r.affectedRows ? res.json({ ok: true }) : res.status(404).json({ error: 'Post not found.' });
  } catch (e) { next(e); }
});

router.post('/:id/like', async (req, res, next) => {
  try {
    const [ins] = await pool.query('INSERT IGNORE INTO reactions (user_id, post_id) VALUES (?,?)', [req.user.id, req.params.id]);
    if (!ins.affectedRows) await pool.query('DELETE FROM reactions WHERE user_id = ? AND post_id = ?', [req.user.id, req.params.id]);
    res.json({ liked: !!ins.affectedRows });
  } catch (e) { next(e); }
});

router.get('/:id/comments', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.*, u.full_name, u.username, a.alias FROM comments c JOIN users u ON u.id = c.author_id
       LEFT JOIN anonymous_aliases a ON a.post_id = c.post_id AND a.user_id = c.author_id
       WHERE c.post_id = ? AND c.is_deleted = 0 ORDER BY c.id`, [req.params.id]);
    res.json({ comments: rows.map((r) => ({ id: r.id, content: r.content, createdAt: r.created_at,
      author: r.is_anonymous ? { name: r.alias || 'Anonymous', username: null } : { name: r.full_name, username: r.username } })) });
  } catch (e) { next(e); }
});

router.post('/:id/comments', async (req, res, next) => {
  try {
    const content = (req.body.content || '').trim();
    if (!content || content.length > 1000) return res.status(400).json({ error: 'Write 1-1000 characters.' });
    const anon = req.body.anonymous ? 1 : 0;
    if (anon) await aliasFor(req.params.id, req.user.id);
    await pool.query('INSERT INTO comments (post_id, author_id, content, is_anonymous) VALUES (?,?,?,?)', [req.params.id, req.user.id, content, anon]);
    res.status(201).json({ ok: true });
  } catch (e) { e.code === 'ER_NO_REFERENCED_ROW_2' ? res.status(404).json({ error: 'Post not found.' }) : next(e); }
});

router.post('/:id/report', async (req, res, next) => {
  try {
    await pool.query('INSERT INTO reports (reporter_id, post_id, category, details) VALUES (?,?,?,?)',
      [req.user.id, req.params.id, req.body.category, (req.body.details || '').slice(0, 500) || null]);
    res.status(201).json({ ok: true });
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'You already reported this post.' });
    if (e.code === 'WARN_DATA_TRUNCATED' || e.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Invalid report.' });
    next(e);
  }
});
module.exports = router;
