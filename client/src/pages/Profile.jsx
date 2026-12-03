import { useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

function compressAvatar(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const size = 200;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext('2d');

            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

            resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Could not read image file.'));
        };
        img.src = url;
    });
}

export default function Profile() {
    const { user, refresh } = useAuth();
    const fileRef = useRef(null);
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState('');
    const [err, setErr] = useState('');

    if (!user) return null;

    const displayName = user.fullName || user.username || 'Student';

    const handleFile = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setErr('');
        setMsg('');
        if (!file.type.startsWith('image/')) {
            setErr('Please choose a valid image file (JPG, PNG, or WebP).');
            return;
        }
        setSaving(true);
        try {
            const dataUrl = await compressAvatar(file);
            await api.post('/auth/avatar', { avatarUrl: dataUrl });
            await refresh();
            setMsg('Profile picture updated! Everyone on campus can see it now.');
        } catch (x) {
            setErr(x.message);
        } finally {
            setSaving(false);
            e.target.value = '';
        }
    };

    const removeAvatar = async () => {
        setSaving(true);
        setErr('');
        setMsg('');
        try {
            await api.post('/auth/avatar', { avatarUrl: null });
            await refresh();
            setMsg('Profile picture removed.');
        } catch (x) {
            setErr(x.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div style={{ maxWidth: 620 }}>
            <h1>Profile</h1>

            <div className="card">
                <div className="row" style={{ gap: 18, alignItems: 'center' }}>
                    <div
                        className="avatar"
                        style={{ width: 84, height: 84, fontSize: 32, borderRadius: 18 }}
                    >
                        {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt={displayName} />
                        ) : (
                            displayName.charAt(0).toUpperCase()
                        )}
                    </div>

                    <div style={{ flex: 1 }}>
                        <h2 style={{ margin: 0 }}>{displayName}</h2>
                        <p className="muted small" style={{ margin: '2px 0 10px', fontFamily: "'JetBrains Mono', monospace" }}>
                            @{user.username} · {user.course} (Sem {user.semester})
                        </p>

                        <div className="row">
                            <input
                                ref={fileRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                onChange={handleFile}
                                hidden
                            />
                            <button
                                type="button"
                                className="btn"
                                disabled={saving}
                                onClick={() => fileRef.current?.click()}
                            >
                                <Camera size={16} style={{ marginRight: 6 }} />
                                {saving ? 'Saving...' : 'Change Photo'}
                            </button>

                            {user.avatarUrl && (
                                <button
                                    type="button"
                                    className="btn btn-ghost"
                                    disabled={saving}
                                    onClick={removeAvatar}
                                >
                                    <Trash2 size={16} style={{ marginRight: 6 }} />
                                    Remove
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {msg && <p style={{ color: 'var(--mint)', fontWeight: 600, marginTop: 14, marginBottom: 0 }}>{msg}</p>}
                {err && <p className="error" style={{ marginTop: 14, marginBottom: 0 }}>{err}</p>}
            </div>
        </div>
    );
}