import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Sparkles,
    Zap,
    Award,
    MessageSquare,
    MessageCircle,
    UserPlus,
    UserCheck,
    Clock,
    Check,
    X,
    Camera,
    Pin,
    ArrowLeft,
} from 'lucide-react';
import { api } from '../services/api.js';

const STATUS_PRESETS = [
    '⚡ Grinding labs',
    '☕ 3rd coffee today',
    '📚 Open to study',
    '🛠️ Building in progress',
    '😴 Survival mode',
];

const RANKS = [
    { minXp: 0, label: 'E-RANK · SCOUT', nextXp: 50 },
    { minXp: 50, label: 'D-RANK · REGULAR', nextXp: 120 },
    { minXp: 120, label: 'C-RANK · BUILDER', nextXp: 250 },
    { minXp: 250, label: 'B-RANK · CAMPUS ICON', nextXp: 500 },
];

async function compressAvatarToJpeg(file) {
    const bitmap = await createImageBitmap(file);
    const size = 200;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, size, size);

    let quality = 0.85;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);

    while (dataUrl.length > 68000 && quality > 0.35) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
    }
    return dataUrl;
}

function getStoredUser() {
    for (const key of ['user', 'currentUser', 'authUser']) {
        try {
            const raw = localStorage.getItem(key);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && (parsed.name || parsed.username || parsed.id)) return parsed;
            }
        } catch {
            // ignore invalid JSON
        }
    }
    return null;
}

function getUserAvatar(u, fallback = '') {
    return fallback || u?.avatarUrl || u?.avatar_url || '';
}

function getRankInfo(xp = 0) {
    const current = [...RANKS].reverse().find((r) => xp >= r.minXp) || RANKS[0];
    const span = Math.max(1, current.nextXp - current.minXp);
    const pct = Math.min(100, Math.max(8, Math.round(((xp - current.minXp) / span) * 100)));
    return { ...current, pct };
}

export default function Profile({
    user: currentUser,
    viewedUser = null,
    onUserUpdate,
    onBackToMyProfile,
    avatarUrl: propAvatarUrl,
    onAvatarChange,
}) {
    const navigate = useNavigate();
    const resolvedCurrentUser = currentUser || getStoredUser();
    const targetUser = viewedUser || resolvedCurrentUser;

    const isOwnProfile =
        !viewedUser ||
        (resolvedCurrentUser?.username && viewedUser.username === resolvedCurrentUser.username) ||
        (resolvedCurrentUser?.id && viewedUser.id === resolvedCurrentUser.id);

    const [profile, setProfile] = useState(targetUser || null);
    const [avatarUrl, setAvatarUrl] = useState(
        getUserAvatar(targetUser, isOwnProfile ? propAvatarUrl : '')
    );
    const [posts, setPosts] = useState([]);
    const [status, setStatus] = useState(STATUS_PRESETS[0]);
    const [customStatus, setCustomStatus] = useState('');
    const [editingStatus, setEditingStatus] = useState(false);
    const [cohortTag, setCohortTag] = useState('IT · YEAR 2');
    const [spotlightText, setSpotlightText] = useState('Looking for study crew before exams — drop a ping!');
    const [editingSpotlight, setEditingSpotlight] = useState(false);
    const [vouched, setVouched] = useState(false);
    const [vouchesCount, setVouchesCount] = useState(0);
    const [pingSent, setPingSent] = useState(false);
    const [savingAvatar, setSavingAvatar] = useState(false);
    const [friendStatus, setFriendStatus] = useState('none'); // 'none' | 'outgoing_pending' | 'incoming_pending' | 'friends'
    const [friendshipId, setFriendshipId] = useState(null);
    const [friendBusy, setFriendBusy] = useState(false);
    const [note, setNote] = useState('');

    useEffect(() => {
        if (!targetUser) {
            setProfile(null);
            return;
        }

        setProfile(targetUser);
        setEditingStatus(false);
        setEditingSpotlight(false);
        setNote('');

        const userKey = targetUser.username || targetUser.id || 'user';
        const resolvedAvatar =
            getUserAvatar(targetUser, isOwnProfile ? propAvatarUrl : '') ||
            localStorage.getItem(`cv_avatar_${userKey}`) ||
            '';
        setAvatarUrl((prev) => resolvedAvatar || prev);

        const savedMeta = JSON.parse(localStorage.getItem(`cv_profile_${userKey}`) || '{}');
        setStatus(savedMeta.status || STATUS_PRESETS[0]);
        setCohortTag(savedMeta.cohortTag || 'IT · YEAR 2');
        setSpotlightText(savedMeta.spotlightText || 'Looking for study crew before exams — drop a ping!');
        setVouchesCount(typeof savedMeta.vouchesCount === 'number' ? savedMeta.vouchesCount : 0);
        setVouched(typeof savedMeta.vouched === 'boolean' ? savedMeta.vouched : false);

        if (!isOwnProfile && (targetUser.id || targetUser.username)) {
            const statusUrl = targetUser.id
                ? `/friends/status/${targetUser.id}`
                : `/friends/status/by-username/${encodeURIComponent(targetUser.username)}`;
            api
                .get(statusUrl)
                .then((res) => {
                    setFriendStatus(res.status || 'none');
                    setFriendshipId(res.friendshipId || null);
                })
                .catch(() => {
                    setFriendStatus('none');
                    setFriendshipId(null);
                });
        } else {
            setFriendStatus('none');
            setFriendshipId(null);
        }

        api
            .get('/posts')
            .then((d) => {
                const list = d.posts || [];
                const userPosts = list.filter((p) => {
                    if (p.anonymous) return false;
                    if (targetUser.username && p.author?.username) {
                        return p.author.username === targetUser.username;
                    }
                    if (targetUser.id && p.author?.id) {
                        return p.author.id === targetUser.id;
                    }
                    return false;
                });
                setPosts(userPosts);

                const postAvatar = getUserAvatar(userPosts[0]?.author);
                if (postAvatar) {
                    setAvatarUrl((prev) => prev || postAvatar);
                }
            })
            .catch(() => setPosts([]));
    }, [targetUser, isOwnProfile, propAvatarUrl]);

    const persistMeta = (patch) => {
        const userKey = profile?.username || profile?.id || 'user';
        const next = {
            status,
            cohortTag,
            spotlightText,
            vouchesCount,
            vouched,
            ...patch,
        };
        localStorage.setItem(`cv_profile_${userKey}`, JSON.stringify(next));
    };

    const handleAvatarFile = async (e) => {
        if (!isOwnProfile) return;
        const file = e.target.files?.[0];
        if (!file) return;
        setSavingAvatar(true);
        setNote('');
        try {
            const compressed = await compressAvatarToJpeg(file);
            const userKey = profile?.username || profile?.id || 'user';
            setAvatarUrl(compressed);
            localStorage.setItem(`cv_avatar_${userKey}`, compressed);
            await onAvatarChange?.(compressed);
            try {
                await api.patch('/auth/me', { avatarUrl: compressed, avatar_url: compressed });
            } catch {
                // Keep local/parent state if backend endpoint differs
            }
            const updated = { ...profile, avatarUrl: compressed, avatar_url: compressed };
            setProfile(updated);
            onUserUpdate?.(updated);
            setNote('Avatar updated.');
        } catch (err) {
            setNote(err.message || 'Failed to update avatar.');
        } finally {
            setSavingAvatar(false);
            e.target.value = '';
        }
    };

    const saveStatus = (nextVal) => {
        if (!isOwnProfile) return;
        const clean = (nextVal ?? customStatus).trim();
        if (!clean) return;
        setStatus(clean);
        setCustomStatus('');
        setEditingStatus(false);
        persistMeta({ status: clean });
        setNote('Live campus status updated.');
    };

    const saveSpotlight = (e) => {
        e.preventDefault();
        if (!isOwnProfile) return;
        const clean = spotlightText.trim();
        if (!clean) return;
        setSpotlightText(clean);
        setEditingSpotlight(false);
        persistMeta({ spotlightText: clean });
        setNote('Spotlight pinned.');
    };

    const toggleVouch = () => {
        const nextVouched = !vouched;
        const nextCount = Math.max(0, vouchesCount + (nextVouched ? 1 : -1));
        setVouched(nextVouched);
        setVouchesCount(nextCount);
        persistMeta({ vouched: nextVouched, vouchesCount: nextCount });
    };

    const sendStudyPing = () => {
        setPingSent(true);
        setNote(`Study ping sent to @${profile?.username || profile?.name || 'student'}!`);
        setTimeout(() => setPingSent(false), 2500);
    };

    const hasFriendTarget = Boolean(profile?.id || profile?.username);

    const handleAddFriend = async () => {
        if (!hasFriendTarget || friendBusy) return;
        setFriendBusy(true);
        setNote('');
        try {
            const res = profile?.id
                ? await api.post(`/friends/request/${profile.id}`)
                : await api.post('/friends/request', { username: profile.username });
            setFriendStatus(res.status || 'outgoing_pending');
            setFriendshipId(res.friendshipId || null);
            setNote(res.status === 'friends' ? 'You are now friends!' : 'Friend request sent.');
        } catch (err) {
            setNote(err.message || 'Could not send friend request.');
        } finally {
            setFriendBusy(false);
        }
    };

    const handleAcceptRequest = async () => {
        if (!friendshipId || friendBusy) return;
        setFriendBusy(true);
        setNote('');
        try {
            await api.post(`/friends/${friendshipId}/accept`);
            setFriendStatus('friends');
            setNote('Friend request accepted — you can chat now!');
        } catch (err) {
            setNote(err.message || 'Could not accept request.');
        } finally {
            setFriendBusy(false);
        }
    };

    const handleDeclineRequest = async () => {
        if (!friendshipId || friendBusy) return;
        setFriendBusy(true);
        setNote('');
        try {
            await api.post(`/friends/${friendshipId}/decline`);
            setFriendStatus('none');
            setNote('Friend request declined.');
        } catch (err) {
            setNote(err.message || 'Could not decline request.');
        } finally {
            setFriendBusy(false);
        }
    };

    const handleMessageUser = () => {
        if (!hasFriendTarget || friendStatus !== 'friends') return;
        navigate('/chats', { state: { chatWithUser: profile } });
    };

    if (!profile) return null;

    const displayName = profile.name || profile.username || 'Student';
    const activeAvatar = avatarUrl || getUserAvatar(profile);
    const pollsCount = posts.filter((p) => p.type === 'poll').length;
    const xp = posts.length * 15 + pollsCount * 10 + vouchesCount * 12;
    const rank = getRankInfo(xp);

    return (
        <section className="profile-page" style={{ maxWidth: 680, margin: '0 auto' }}>
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h1 style={{ margin: 0 }}>{isOwnProfile ? 'Profile' : `${displayName}'s Profile`}</h1>
                {!isOwnProfile && onBackToMyProfile && (
                    <button type="button" className="btn btn-ghost" onClick={onBackToMyProfile}>
                        <ArrowLeft size={15} />
                        <span style={{ marginLeft: 6 }}>My Profile</span>
                    </button>
                )}
            </div>

            <article className="card" style={{ marginBottom: 18 }}>
                <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
                    <div style={{ position: 'relative' }}>
                        <div
                            className="avatar"
                            style={{ width: 84, height: 84, minWidth: 84, minHeight: 84, borderRadius: 18, fontSize: 28 }}
                        >
                            {activeAvatar ? (
                                <img
                                    src={activeAvatar}
                                    alt={displayName}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                />
                            ) : (
                                displayName[0].toUpperCase()
                            )}
                        </div>
                        {isOwnProfile && (
                            <label
                                className="btn btn-ghost"
                                style={{
                                    position: 'absolute',
                                    right: -6,
                                    bottom: -6,
                                    minHeight: 30,
                                    padding: '4px 8px',
                                    fontSize: 12,
                                    margin: 0,
                                    cursor: 'pointer',
                                }}
                                title="Change Avatar"
                            >
                                <Camera size={14} />
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleAvatarFile}
                                    disabled={savingAvatar}
                                    style={{ display: 'none' }}
                                />
                            </label>
                        )}
                    </div>

                    <div style={{ flex: 1, minWidth: 200 }}>
                        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <div>
                                <h2 style={{ margin: 0, fontSize: 22 }}>{displayName}</h2>
                                {profile.username && (
                                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                                        @{profile.username}
                                    </div>
                                )}
                            </div>
                            <span className="tag" style={{ background: 'var(--brand-soft)' }}>
                                {cohortTag}
                            </span>
                        </div>

                        <div className="row" style={{ marginTop: 12, gap: 8 }}>
                            <span className="tag" style={{ background: 'var(--lime)', fontSize: 12, padding: '4px 10px' }}>
                                {status}
                            </span>
                            {isOwnProfile && (
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
                                    onClick={() => setEditingStatus((v) => !v)}
                                >
                                    {editingStatus ? 'Close' : 'Switch Vibe'}
                                </button>
                            )}
                        </div>

                        {isOwnProfile && editingStatus && (
                            <div className="card" style={{ marginTop: 12, marginBottom: 0, padding: 12, background: 'var(--bg)' }}>
                                <div className="row" style={{ gap: 6, marginBottom: 8 }}>
                                    {STATUS_PRESETS.map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            className="btn btn-ghost"
                                            style={{
                                                minHeight: 30,
                                                padding: '4px 10px',
                                                fontSize: 12,
                                                background: status === preset ? 'var(--lime)' : 'var(--surface)',
                                            }}
                                            onClick={() => saveStatus(preset)}
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>
                                <div className="row" style={{ gap: 8 }}>
                                    <input
                                        value={customStatus}
                                        onChange={(e) => setCustomStatus(e.target.value)}
                                        placeholder="Custom campus status (e.g. Lab report due tonight)"
                                        maxLength={45}
                                    />
                                    <button type="button" className="btn" onClick={() => saveStatus()}>
                                        Set
                                    </button>
                                </div>
                            </div>
                        )}

                        <div className="row" style={{ marginTop: 14, gap: 10, flexWrap: 'wrap' }}>
                            {!isOwnProfile && hasFriendTarget && friendStatus === 'none' && (
                                <button type="button" className="btn" onClick={handleAddFriend} disabled={friendBusy}>
                                    <UserPlus size={16} />
                                    <span style={{ marginLeft: 6 }}>Add Friend</span>
                                </button>
                            )}

                            {!isOwnProfile && hasFriendTarget && friendStatus === 'outgoing_pending' && (
                                <button type="button" className="btn btn-ghost" disabled>
                                    <Clock size={16} />
                                    <span style={{ marginLeft: 6 }}>Request Sent</span>
                                </button>
                            )}

                            {!isOwnProfile && hasFriendTarget && friendStatus === 'incoming_pending' && (
                                <>
                                    <button type="button" className="btn" onClick={handleAcceptRequest} disabled={friendBusy}>
                                        <Check size={16} />
                                        <span style={{ marginLeft: 6 }}>Accept</span>
                                    </button>
                                    <button type="button" className="btn btn-ghost" onClick={handleDeclineRequest} disabled={friendBusy}>
                                        <X size={16} />
                                        <span style={{ marginLeft: 6 }}>Decline</span>
                                    </button>
                                </>
                            )}

                            {!isOwnProfile && hasFriendTarget && friendStatus === 'friends' && (
                                <>
                                    <span className="tag" style={{ background: 'var(--lime)', padding: '6px 10px' }}>
                                        <UserCheck size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                        Friends
                                    </span>
                                    <button type="button" className="btn" onClick={handleMessageUser}>
                                        <MessageCircle size={16} />
                                        <span style={{ marginLeft: 6 }}>Message</span>
                                    </button>
                                </>
                            )}

                            <button type="button" className="btn btn-ghost" onClick={sendStudyPing}>
                                {pingSent ? <Check size={16} /> : <Zap size={16} />}
                                <span style={{ marginLeft: 6 }}>{pingSent ? 'Ping Sent!' : 'Study Ping'}</span>
                            </button>

                            <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ background: vouched ? 'var(--yellow)' : 'var(--surface)' }}
                                onClick={toggleVouch}
                            >
                                <Award size={16} />
                                <span style={{ marginLeft: 6 }}>{vouched ? 'Vouched' : 'Vouch'}</span>
                            </button>
                        </div>
                    </div>
                </div>
            </article>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                    gap: 14,
                    marginBottom: 18,
                }}
            >
                <div className="card" style={{ marginBottom: 0 }}>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        CAMPUS RANK
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 16, marginTop: 4 }}>{rank.label}</div>
                    <div className="pulse-track" style={{ height: 10, margin: '8px 0 4px' }}>
                        <div className="pulse-fill" style={{ width: `${rank.pct}%` }} />
                    </div>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        {xp} XP · {rank.pct}% to next
                    </div>
                </div>

                <div className="card" style={{ marginBottom: 0 }}>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        POSTS & POLLS
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 22, marginTop: 4 }}>
                        {posts.length} <span className="muted small" style={{ fontWeight: 600 }}>posts</span>
                    </div>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
                        {pollsCount} active polls
                    </div>
                </div>

                <div className="card" style={{ marginBottom: 0 }}>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace" }}>
                        VOUCHES
                    </div>
                    <div style={{ fontWeight: 800, fontSize: 22, marginTop: 4 }}>{vouchesCount}</div>
                    <div className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
                        <Sparkles size={12} style={{ verticalAlign: 'middle' }} /> Peer endorsements
                    </div>
                </div>
            </div>

            <article className="card" style={{ marginBottom: 18 }}>
                <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                    <span className="tag" style={{ background: 'var(--yellow)' }}>
                        <Pin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        SPOTLIGHT
                    </span>
                    {isOwnProfile && (
                        <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ minHeight: 28, padding: '2px 10px', fontSize: 12 }}
                            onClick={() => setEditingSpotlight((v) => !v)}
                        >
                            {editingSpotlight ? 'Cancel' : 'Edit Pin'}
                        </button>
                    )}
                </div>

                {isOwnProfile && editingSpotlight ? (
                    <form onSubmit={saveSpotlight} className="row" style={{ gap: 8 }}>
                        <input
                            value={spotlightText}
                            onChange={(e) => setSpotlightText(e.target.value)}
                            maxLength={140}
                            placeholder="Pin a study callout, poll pitch, or hot take..."
                        />
                        <button className="btn" type="submit">Save</button>
                    </form>
                ) : (
                    <p style={{ margin: 0, fontWeight: 600 }}>{spotlightText}</p>
                )}
            </article>

            {note && (
                <p className="muted small" style={{ fontFamily: "'JetBrains Mono', monospace", marginBottom: 14 }}>
                    {note}
                </p>
            )}

            <h2 style={{ fontSize: 18, marginBottom: 12 }}>
                <MessageSquare size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Recent Posts
            </h2>

            {posts.length === 0 ? (
                <div className="card empty">
                    <p className="muted" style={{ margin: 0 }}>
                        {isOwnProfile
                            ? 'No public posts yet. Head to Home to drop your first post or poll!'
                            : `No public posts from ${displayName} yet.`}
                    </p>
                </div>
            ) : (
                posts.map((p) => (
                    <article key={p.id} className="card post">
                        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                            <strong>{displayName}</strong>
                            {p.type !== 'text' && <span className="tag">{p.type}</span>}
                        </div>
                        <p className="body" style={{ margin: '6px 0' }}>{p.content}</p>
                        <div className="muted small">
                            {p.createdAt ? new Date(p.createdAt).toLocaleString() : ''}
                        </div>
                    </article>
                ))
            )}
        </section>
    );
}