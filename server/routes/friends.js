const { Router } = require('express');
const pool = require('../config/db');

const router = Router();

async function areUsersFriends(userA, userB) {
    const a = Number(userA);
    const b = Number(userB);
    if (!a || !b || a === b) return false;
    const pairKey = `${Math.min(a, b)}:${Math.max(a, b)}`;
    const [rows] = await pool.query(
        `SELECT id FROM friendships WHERE pair_key = ? AND status = 'accepted' LIMIT 1`,
        [pairKey]
    );
    return rows.length > 0;
}

// GET /api/friends/status/:otherUserId
router.get('/status/:otherUserId', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const otherId = Number(req.params.otherUserId);
        if (!otherId || otherId === meId) {
            return res.json({ status: 'self', friendshipId: null });
        }

        const pairKey = `${Math.min(meId, otherId)}:${Math.max(meId, otherId)}`;
        const [rows] = await pool.query(
            `SELECT id, requester_id, addressee_id, status FROM friendships WHERE pair_key = ? LIMIT 1`,
            [pairKey]
        );

        if (!rows.length) {
            return res.json({ status: 'none', friendshipId: null });
        }

        const row = rows[0];
        if (row.status === 'accepted') {
            return res.json({ status: 'friends', friendshipId: row.id });
        }
        if (row.status === 'pending') {
            return res.json({
                status: Number(row.requester_id) === meId ? 'outgoing_pending' : 'incoming_pending',
                friendshipId: row.id,
            });
        }
        return res.json({ status: 'none', friendshipId: row.id });
    } catch (err) {
        console.error('GET /api/friends/status/:otherUserId error:', err);
        res.status(500).json({ message: 'Failed to check friend status.' });
    }
});

// GET /api/friends - incoming requests + accepted friends
router.get('/', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);

        const [incomingRows] = await pool.query(
            `
      SELECT f.id AS friendship_id, f.created_at, u.id, u.name, u.username, u.avatar_url
      FROM friendships f
      JOIN users u ON u.id = f.requester_id
      WHERE f.addressee_id = ? AND f.status = 'pending'
      ORDER BY f.created_at DESC
      `,
            [meId]
        );

        const [friendRows] = await pool.query(
            `
      SELECT f.id AS friendship_id, u.id, u.name, u.username, u.avatar_url
      FROM friendships f
      JOIN users u
        ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
      WHERE (f.requester_id = ? OR f.addressee_id = ?) AND f.status = 'accepted'
      ORDER BY u.name ASC
      `,
            [meId, meId, meId]
        );

        res.json({
            incoming: incomingRows.map((r) => ({
                friendshipId: r.friendship_id,
                createdAt: r.created_at,
                user: {
                    id: r.id,
                    name: r.name,
                    username: r.username,
                    avatarUrl: r.avatar_url || '',
                    avatar_url: r.avatar_url || '',
                },
            })),
            friends: friendRows.map((r) => ({
                friendshipId: r.friendship_id,
                user: {
                    id: r.id,
                    name: r.name,
                    username: r.username,
                    avatarUrl: r.avatar_url || '',
                    avatar_url: r.avatar_url || '',
                },
            })),
        });
    } catch (err) {
        console.error('GET /api/friends error:', err);
        res.status(500).json({ message: 'Failed to load friends.' });
    }
});

// POST /api/friends/request/:targetUserId
router.post('/request/:targetUserId', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const targetId = Number(req.params.targetUserId);
        if (!targetId || targetId === meId) {
            return res.status(400).json({ message: 'Invalid target user.' });
        }

        const [users] = await pool.query('SELECT id FROM users WHERE id = ? LIMIT 1', [targetId]);
        if (!users.length) {
            return res.status(404).json({ message: 'User not found.' });
        }

        const pairKey = `${Math.min(meId, targetId)}:${Math.max(meId, targetId)}`;
        const [existing] = await pool.query(
            `SELECT id, requester_id, addressee_id, status FROM friendships WHERE pair_key = ? LIMIT 1`,
            [pairKey]
        );

        if (existing.length) {
            const row = existing[0];
            if (row.status === 'accepted') {
                return res.json({ status: 'friends', friendshipId: row.id });
            }
            if (row.status === 'pending') {
                return res.json({
                    status: Number(row.requester_id) === meId ? 'outgoing_pending' : 'incoming_pending',
                    friendshipId: row.id,
                });
            }
            await pool.query(
                `UPDATE friendships SET requester_id = ?, addressee_id = ?, status = 'pending' WHERE id = ?`,
                [meId, targetId, row.id]
            );
            return res.status(201).json({ status: 'outgoing_pending', friendshipId: row.id });
        }

        const [ins] = await pool.query(
            `INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, 'pending')`,
            [meId, targetId]
        );
        res.status(201).json({ status: 'outgoing_pending', friendshipId: ins.insertId });
    } catch (err) {
        console.error('POST /api/friends/request/:targetUserId error:', err);
        res.status(500).json({ message: 'Failed to send friend request.' });
    }
});

// POST /api/friends/:friendshipId/accept
router.post('/:friendshipId/accept', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const id = Number(req.params.friendshipId);

        const [rows] = await pool.query(
            `SELECT id, addressee_id, status FROM friendships WHERE id = ? LIMIT 1`,
            [id]
        );
        if (!rows.length) return res.status(404).json({ message: 'Request not found.' });
        if (Number(rows[0].addressee_id) !== meId) {
            return res.status(403).json({ message: 'Only the recipient can accept this request.' });
        }

        await pool.query(`UPDATE friendships SET status = 'accepted' WHERE id = ?`, [id]);
        res.json({ status: 'friends', friendshipId: id });
    } catch (err) {
        console.error('POST /api/friends/:friendshipId/accept error:', err);
        res.status(500).json({ message: 'Failed to accept request.' });
    }
});

// POST /api/friends/:friendshipId/decline
router.post('/:friendshipId/decline', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const id = Number(req.params.friendshipId);

        const [rows] = await pool.query(
            `SELECT id, addressee_id, status FROM friendships WHERE id = ? LIMIT 1`,
            [id]
        );
        if (!rows.length) return res.status(404).json({ message: 'Request not found.' });
        if (Number(rows[0].addressee_id) !== meId) {
            return res.status(403).json({ message: 'Only the recipient can decline this request.' });
        }

        await pool.query(`UPDATE friendships SET status = 'declined' WHERE id = ?`, [id]);
        res.json({ status: 'none', friendshipId: id });
    } catch (err) {
        console.error('POST /api/friends/:friendshipId/decline error:', err);
        res.status(500).json({ message: 'Failed to decline request.' });
    }
});

router.areUsersFriends = areUsersFriends;
module.exports = router;