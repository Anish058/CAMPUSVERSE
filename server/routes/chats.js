const { Router } = require('express');
const pool = require('../config/db');
const friendsRouter = require('./friends');

const { areUsersFriends } = friendsRouter;
const router = Router();

function normalizePair(a, b) {
    const idA = Number(a);
    const idB = Number(b);
    return idA < idB ? [idA, idB] : [idB, idA];
}

async function openConversationWithTarget(meId, otherId, res) {
    if (!otherId || Number.isNaN(otherId) || otherId === meId) {
        return res.status(400).json({ message: 'Invalid target user.' });
    }

    const isFriend = await areUsersFriends(meId, otherId);
    if (!isFriend) {
        return res.status(403).json({ message: 'Accept friend request before messaging.' });
    }

    const [users] = await pool.query(
        'SELECT id, username, avatar_url FROM users WHERE id = ? LIMIT 1',
        [otherId]
    );
    if (!users.length) {
        return res.status(404).json({ message: 'User not found.' });
    }

    const [userOneId, userTwoId] = normalizePair(meId, otherId);

    await pool.query(
        `
      INSERT INTO conversations (user_one_id, user_two_id, last_message_at)
      VALUES (?, ?, NOW())
      ON DUPLICATE KEY UPDATE id = id
      `,
        [userOneId, userTwoId]
    );

    const [convRows] = await pool.query(
        `
      SELECT id, last_message_text, last_message_at
      FROM conversations
      WHERE user_one_id = ? AND user_two_id = ?
      LIMIT 1
      `,
        [userOneId, userTwoId]
    );

    const target = users[0];
    return res.json({
        conversation: {
            id: convRows[0].id,
            lastMessageText: convRows[0].last_message_text || '',
            lastMessageAt: convRows[0].last_message_at,
            unreadCount: 0,
            otherUser: {
                id: target.id,
                name: target.username,
                username: target.username,
                avatarUrl: target.avatar_url || '',
                avatar_url: target.avatar_url || '',
            },
        },
    });
}

// GET /api/chats
router.get('/', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);

        const [rows] = await pool.query(
            `
      SELECT
        c.id,
        c.last_message_text,
        c.last_message_at,
        u.id AS other_id,
        u.username AS other_name,
        u.username AS other_username,
        u.avatar_url AS other_avatar_url,
        (
          SELECT COUNT(*)
          FROM messages m
          WHERE m.conversation_id = c.id
            AND m.sender_id <> ?
            AND m.read_at IS NULL
        ) AS unread_count
      FROM conversations c
      JOIN users u
        ON u.id = CASE
          WHEN c.user_one_id = ? THEN c.user_two_id
          ELSE c.user_one_id
        END
      WHERE c.user_one_id = ? OR c.user_two_id = ?
      ORDER BY c.last_message_at DESC, c.id DESC
      `,
            [meId, meId, meId, meId]
        );

        const chats = rows.map((r) => ({
            id: r.id,
            lastMessageText: r.last_message_text || '',
            lastMessageAt: r.last_message_at,
            unreadCount: Number(r.unread_count || 0),
            otherUser: {
                id: r.other_id,
                name: r.other_name,
                username: r.other_username,
                avatarUrl: r.other_avatar_url || '',
                avatar_url: r.other_avatar_url || '',
            },
        }));

        res.json({ chats });
    } catch (err) {
        console.error('GET /api/chats error:', err);
        res.status(500).json({ message: 'Failed to load chats.' });
    }
});

// POST /api/chats/with-username/:username - only allowed if accepted friends
router.post('/with-username/:username', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const uname = String(req.params.username || '').trim();
        if (!uname) {
            return res.status(400).json({ message: 'Invalid username.' });
        }

        const [users] = await pool.query(
            'SELECT id FROM users WHERE username = ? LIMIT 1',
            [uname]
        );
        if (!users.length) {
            return res.status(404).json({ message: 'User not found.' });
        }

        return await openConversationWithTarget(meId, Number(users[0].id), res);
    } catch (err) {
        console.error('POST /api/chats/with-username/:username error:', err);
        res.status(500).json({ message: 'Failed to open conversation.' });
    }
});

// POST /api/chats/with/:userId - only allowed if accepted friends
router.post('/with/:userId', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const otherId = Number(req.params.userId);
        return await openConversationWithTarget(meId, otherId, res);
    } catch (err) {
        console.error('POST /api/chats/with/:userId error:', err);
        res.status(500).json({ message: 'Failed to open conversation.' });
    }
});

// GET /api/chats/:conversationId/messages
router.get('/:conversationId/messages', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const convId = Number(req.params.conversationId);

        const [convRows] = await pool.query(
            'SELECT id, user_one_id, user_two_id FROM conversations WHERE id = ? LIMIT 1',
            [convId]
        );
        if (!convRows.length) {
            return res.status(404).json({ message: 'Conversation not found.' });
        }

        const conv = convRows[0];
        if (Number(conv.user_one_id) !== meId && Number(conv.user_two_id) !== meId) {
            return res.status(403).json({ message: 'Access denied.' });
        }

        await pool.query(
            `
      UPDATE messages
      SET read_at = NOW()
      WHERE conversation_id = ?
        AND sender_id <> ?
        AND read_at IS NULL
      `,
            [convId, meId]
        );

        const [msgRows] = await pool.query(
            `
      SELECT id, conversation_id, sender_id, body, read_at, created_at
      FROM messages
      WHERE conversation_id = ?
      ORDER BY id ASC
      LIMIT 200
      `,
            [convId]
        );

        res.json({
            messages: msgRows.map((m) => ({
                id: m.id,
                conversationId: m.conversation_id,
                senderId: m.sender_id,
                body: m.body,
                readAt: m.read_at,
                createdAt: m.created_at,
                mine: Number(m.sender_id) === meId,
            })),
        });
    } catch (err) {
        console.error('GET /api/chats/:conversationId/messages error:', err);
        res.status(500).json({ message: 'Failed to load messages.' });
    }
});

// POST /api/chats/:conversationId/messages - only allowed if accepted friends
router.post('/:conversationId/messages', async (req, res) => {
    try {
        const meId = Number(req.user?.id ?? req.session?.userId);
        const convId = Number(req.params.conversationId);
        const body = String(req.body?.body || '').trim();

        if (!body) {
            return res.status(400).json({ message: 'Message cannot be empty.' });
        }
        if (body.length > 2000) {
            return res.status(400).json({ message: 'Message is too long.' });
        }

        const [convRows] = await pool.query(
            'SELECT id, user_one_id, user_two_id FROM conversations WHERE id = ? LIMIT 1',
            [convId]
        );
        if (!convRows.length) {
            return res.status(404).json({ message: 'Conversation not found.' });
        }

        const conv = convRows[0];
        const u1 = Number(conv.user_one_id);
        const u2 = Number(conv.user_two_id);
        if (u1 !== meId && u2 !== meId) {
            return res.status(403).json({ message: 'Access denied.' });
        }

        const otherId = u1 === meId ? u2 : u1;
        if (!(await areUsersFriends(meId, otherId))) {
            return res.status(403).json({ message: 'You can only message accepted friends.' });
        }

        const [insertRes] = await pool.query(
            `
      INSERT INTO messages (conversation_id, sender_id, body)
      VALUES (?, ?, ?)
      `,
            [convId, meId, body]
        );

        await pool.query(
            `
      UPDATE conversations
      SET last_message_text = ?, last_message_at = NOW()
      WHERE id = ?
      `,
            [body, convId]
        );

        const [createdRows] = await pool.query(
            `
      SELECT id, conversation_id, sender_id, body, read_at, created_at
      FROM messages
      WHERE id = ?
      LIMIT 1
      `,
            [insertRes.insertId]
        );

        const m = createdRows[0];
        res.status(201).json({
            message: {
                id: m.id,
                conversationId: m.conversation_id,
                senderId: m.sender_id,
                body: m.body,
                readAt: m.read_at,
                createdAt: m.created_at,
                mine: true,
            },
        });
    } catch (err) {
        console.error('POST /api/chats/:conversationId/messages error:', err);
        res.status(500).json({ message: 'Failed to send message.' });
    }
});

module.exports = router;