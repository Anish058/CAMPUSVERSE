import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Send, MessageSquare, CheckCheck, Check, X } from 'lucide-react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

function getAvatar(u) {
    return u?.avatarUrl || u?.avatar_url || '';
}

function getLabel(u) {
    return u?.name || u?.username || 'Student';
}

export default function Chats() {
    const { user } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();

    const [chats, setChats] = useState([]);
    const [incoming, setIncoming] = useState([]);
    const [friends, setFriends] = useState([]);
    const [activeChatId, setActiveChatId] = useState(null);
    const [messages, setMessages] = useState([]);
    const [draft, setDraft] = useState('');
    const [search, setSearch] = useState('');
    const [loadingChats, setLoadingChats] = useState(true);
    const [sending, setSending] = useState(false);
    const [err, setErr] = useState('');

    const bottomRef = useRef(null);
    const handledTargetRef = useRef(null);

    const activeChat = chats.find((c) => Number(c.id) === Number(activeChatId)) || null;

    const loadChats = async () => {
        try {
            const d = await api.get('/chats');
            const list = d.chats || [];
            setChats(list);
            setActiveChatId((prev) => prev ?? (list[0]?.id ?? null));
        } catch (e) {
            setErr(e.message || 'Could not load conversations.');
        } finally {
            setLoadingChats(false);
        }
    };

    const loadFriendsData = async () => {
        try {
            const d = await api.get('/friends');
            setIncoming(d.incoming || []);
            setFriends(d.friends || []);
        } catch {
            // ignore if not loaded yet
        }
    };

    const loadMessages = async (convId) => {
        if (!convId) return;
        try {
            const d = await api.get(`/chats/${convId}/messages`);
            setMessages(d.messages || []);
        } catch (e) {
            setErr(e.message || 'Could not load messages.');
        }
    };

    const startChatWithFriend = async (friendUser) => {
        if (!friendUser?.id) return;
        setErr('');
        try {
            const res = await api.post(`/chats/with/${friendUser.id}`);
            const conv = res.conversation;
            setActiveChatId(conv.id);
            await loadChats();
            await loadMessages(conv.id);
        } catch (e) {
            setErr(e.message || 'You can only chat with accepted friends.');
        }
    };

    const handleAcceptIncoming = async (friendshipId) => {
        try {
            await api.post(`/friends/${friendshipId}/accept`);
            await loadFriendsData();
            await loadChats();
        } catch (e) {
            setErr(e.message || 'Failed to accept friend request.');
        }
    };

    const handleDeclineIncoming = async (friendshipId) => {
        try {
            await api.post(`/friends/${friendshipId}/decline`);
            await loadFriendsData();
        } catch (e) {
            setErr(e.message || 'Failed to decline friend request.');
        }
    };

    useEffect(() => {
        loadFriendsData();
        const target = location.state?.chatWithUser;
        const targetId = target?.id;
        if (!targetId || Number(targetId) === Number(user?.id)) {
            loadChats();
            return;
        }

        const dedupeKey = `${targetId}`;
        if (handledTargetRef.current === dedupeKey) return;
        handledTargetRef.current = dedupeKey;

        (async () => {
            await startChatWithFriend(target);
            await loadChats();
        })();
    }, [location.state?.chatWithUser, user?.id]);

    useEffect(() => {
        if (!activeChatId) {
            setMessages([]);
            return;
        }

        loadMessages(activeChatId);

        const interval = setInterval(() => {
            loadMessages(activeChatId);
            loadChats();
            loadFriendsData();
        }, 2500);

        return () => clearInterval(interval);
    }, [activeChatId]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length, activeChatId]);

    const handleSend = async (e) => {
        e.preventDefault();
        const clean = draft.trim();
        if (!clean || !activeChatId || sending) return;

        setSending(true);
        setErr('');
        try {
            const res = await api.post(`/chats/${activeChatId}/messages`, { body: clean });
            setDraft('');
            if (res.message) {
                setMessages((prev) => [...prev, res.message]);
            } else {
                await loadMessages(activeChatId);
            }
            await loadChats();
        } catch (x) {
            setErr(x.message || 'Failed to send message.');
        } finally {
            setSending(false);
        }
    };

    const filteredChats = chats.filter((c) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        const name = (c.otherUser?.name || '').toLowerCase();
        const uname = (c.otherUser?.username || '').toLowerCase();
        const preview = (c.lastMessageText || '').toLowerCase();
        return name.includes(q) || uname.includes(q) || preview.includes(q);
    });

    const openPartnerProfile = () => {
        if (!activeChat?.otherUser) return;
        navigate('/profile', { state: { viewedUser: activeChat.otherUser } });
    };

    return (
        <section style={{ maxWidth: 960, margin: '0 auto' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <h1 style={{ margin: 0 }}>Messages</h1>
                <span className="tag" style={{ background: 'var(--lime)' }}>
                    {friends.length} {friends.length === 1 ? 'friend' : 'friends'}
                </span>
            </div>

            {err && (
                <p className="error" role="alert" style={{ marginBottom: 12 }}>
                    {err}
                </p>
            )}

            {/* Incoming Friend Requests */}
            {incoming.length > 0 && (
                <div className="card" style={{ marginBottom: 14, padding: 12, background: 'var(--bg)' }}>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace", marginBottom: 8 }}>
                        FRIEND REQUESTS ({incoming.length})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {incoming.map((reqItem) => {
                            const reqUser = reqItem.user;
                            const rName = getLabel(reqUser);
                            const rAvatar = getAvatar(reqUser);
                            return (
                                <div
                                    key={reqItem.friendshipId}
                                    className="row"
                                    style={{ justifyContent: 'space-between', alignItems: 'center', gap: 10 }}
                                >
                                    <div
                                        className="row"
                                        style={{ gap: 10, cursor: 'pointer' }}
                                        onClick={() => navigate('/profile', { state: { viewedUser: reqUser } })}
                                    >
                                        <div className="avatar" style={{ width: 34, height: 34, minWidth: 34, minHeight: 34, borderRadius: 10 }}>
                                            {rAvatar ? <img src={rAvatar} alt={rName} /> : rName[0].toUpperCase()}
                                        </div>
                                        <strong>{rName}</strong>
                                    </div>
                                    <div className="row" style={{ gap: 6 }}>
                                        <button
                                            type="button"
                                            className="btn"
                                            style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                                            onClick={() => handleAcceptIncoming(reqItem.friendshipId)}
                                        >
                                            <Check size={14} />
                                            <span style={{ marginLeft: 4 }}>Accept</span>
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-ghost"
                                            style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                                            onClick={() => handleDeclineIncoming(reqItem.friendshipId)}
                                        >
                                            <X size={14} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Accepted Friends Quick-Chat Strip */}
            {friends.length > 0 && (
                <div className="row" style={{ gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
                    <span className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        FRIENDS:
                    </span>
                    {friends.map((f) => (
                        <button
                            key={f.friendshipId}
                            type="button"
                            className="btn btn-ghost"
                            style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                            onClick={() => startChatWithFriend(f.user)}
                        >
                            {getLabel(f.user)}
                        </button>
                    ))}
                </div>
            )}

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(250px, 320px) minmax(0, 1fr)',
                    gap: 16,
                    alignItems: 'stretch',
                }}
            >
                <aside className="card" style={{ marginBottom: 0, padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search chats..."
                        aria-label="Search chats"
                    />

                    {loadingChats ? (
                        <p className="muted small" style={{ margin: '8px 0' }}>Loading conversations...</p>
                    ) : filteredChats.length === 0 ? (
                        <div style={{ padding: '18px 8px', textAlign: 'center' }}>
                            <MessageSquare size={22} style={{ opacity: 0.6 }} />
                            <p className="muted small" style={{ marginTop: 8 }}>
                                Add friends and accept requests to start chatting.
                            </p>
                        </div>
                    ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            {filteredChats.map((c) => {
                                const partner = c.otherUser;
                                const pName = getLabel(partner);
                                const pAvatar = getAvatar(partner);
                                const isSelected = Number(c.id) === Number(activeChatId);

                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setActiveChatId(c.id)}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 10,
                                            width: '100%',
                                            textAlign: 'left',
                                            padding: 10,
                                            borderRadius: 12,
                                            border: '1.5px solid var(--ink, #141414)',
                                            background: isSelected ? 'var(--brand-soft, #ede9fe)' : 'var(--surface, #fff)',
                                            cursor: 'pointer',
                                            color: 'inherit',
                                        }}
                                    >
                                        <div className="avatar" style={{ width: 42, height: 42, minWidth: 42, minHeight: 42, borderRadius: 12 }}>
                                            {pAvatar ? <img src={pAvatar} alt={pName} /> : pName[0].toUpperCase()}
                                        </div>

                                        <div style={{ flex: 1, minWidth: 0 }}>
                                            <div className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                                                <strong style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {pName}
                                                </strong>
                                                {c.unreadCount > 0 && (
                                                    <span className="tag" style={{ background: 'var(--yellow)', fontSize: 11, padding: '2px 7px' }}>
                                                        {c.unreadCount}
                                                    </span>
                                                )}
                                            </div>
                                            <div
                                                className="muted small"
                                                style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 2 }}
                                            >
                                                {c.lastMessageText || 'Start the conversation'}
                                            </div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </aside>

                <div
                    className="card"
                    style={{
                        marginBottom: 0,
                        padding: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        minHeight: 480,
                        maxHeight: '72vh',
                        overflow: 'hidden',
                    }}
                >
                    {!activeChat ? (
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
                            <MessageSquare size={28} style={{ opacity: 0.55 }} />
                            <h3 style={{ margin: '10px 0 4px' }}>Select a friend chat</h3>
                            <p className="muted small" style={{ margin: 0 }}>
                                Accept a friend request or click a friend above to start messaging.
                            </p>
                        </div>
                    ) : (
                        <>
                            <div
                                style={{
                                    padding: '12px 16px',
                                    borderBottom: '1.5px solid var(--ink, #141414)',
                                    background: 'var(--bg, #f8f8f6)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                }}
                            >
                                <div
                                    className="avatar"
                                    onClick={openPartnerProfile}
                                    style={{ width: 40, height: 40, minWidth: 40, minHeight: 40, borderRadius: 11, cursor: 'pointer' }}
                                >
                                    {getAvatar(activeChat.otherUser) ? (
                                        <img src={getAvatar(activeChat.otherUser)} alt={getLabel(activeChat.otherUser)} />
                                    ) : (
                                        getLabel(activeChat.otherUser)[0].toUpperCase()
                                    )}
                                </div>
                                <div onClick={openPartnerProfile} style={{ cursor: 'pointer' }}>
                                    <strong>{getLabel(activeChat.otherUser)}</strong>
                                    {activeChat.otherUser?.username && (
                                        <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                                            @{activeChat.otherUser.username}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div
                                style={{
                                    flex: 1,
                                    overflowY: 'auto',
                                    padding: 16,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 10,
                                }}
                            >
                                {messages.length === 0 ? (
                                    <p className="muted small" style={{ textAlign: 'center', margin: 'auto' }}>
                                        No messages yet. Say hi to {getLabel(activeChat.otherUser)}!
                                    </p>
                                ) : (
                                    messages.map((m) => {
                                        const isMine = Boolean(m.mine) || Number(m.senderId) === Number(user?.id);
                                        return (
                                            <div
                                                key={m.id}
                                                style={{
                                                    alignSelf: isMine ? 'flex-end' : 'flex-start',
                                                    maxWidth: '75%',
                                                    padding: '10px 14px',
                                                    borderRadius: 14,
                                                    border: '1.5px solid var(--ink, #141414)',
                                                    background: isMine ? 'var(--lime, #d8f35b)' : 'var(--surface, #ffffff)',
                                                }}
                                            >
                                                <p style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{m.body}</p>
                                                <div
                                                    className="muted small"
                                                    style={{
                                                        marginTop: 4,
                                                        fontSize: 11,
                                                        display: 'flex',
                                                        alignItems: 'center',
                                                        justifyContent: isMine ? 'flex-end' : 'flex-start',
                                                        gap: 4,
                                                        fontFamily: "'JetBrains Mono', monospace",
                                                    }}
                                                >
                                                    <span>{m.createdAt ? new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                                                    {isMine && m.readAt && <CheckCheck size={13} />}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <div ref={bottomRef} />
                            </div>

                            <form
                                onSubmit={handleSend}
                                style={{
                                    padding: 12,
                                    borderTop: '1.5px solid var(--ink, #141414)',
                                    background: 'var(--bg, #f8f8f6)',
                                    display: 'flex',
                                    gap: 8,
                                }}
                            >
                                <input
                                    value={draft}
                                    onChange={(e) => setDraft(e.target.value)}
                                    placeholder={`Message ${getLabel(activeChat.otherUser)}...`}
                                    maxLength={2000}
                                    disabled={sending}
                                />
                                <button type="submit" className="btn" disabled={sending || !draft.trim()}>
                                    <Send size={15} />
                                    <span style={{ marginLeft: 6 }}>Send</span>
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </section>
    );
}