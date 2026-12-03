import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import PostCard from '../components/feed/PostCard.jsx';

function Composer({ onPosted, user }) {
  const [content, setContent] = useState('');
  const [type, setType] = useState('text');
  const [anonymous, setAnonymous] = useState(false);
  const [options, setOptions] = useState(['', '']);
  const [err, setErr] = useState('');

  const validOptions = options.map((o) => o.trim()).filter(Boolean);
  const canPost = !!content.trim() && (type !== 'poll' || validOptions.length >= 2);

  const updateOption = (idx, val) => setOptions((opts) => opts.map((o, i) => (i === idx ? val : o)));
  const addOption = () => setOptions((opts) => (opts.length < 4 ? [...opts, ''] : opts));
  const removeOption = (idx) => setOptions((opts) => (opts.length > 2 ? opts.filter((_, i) => i !== idx) : opts));

  const displayName = anonymous ? 'Anonymous' : (user?.fullName || user?.username || 'Student');
  const avatarLetter = anonymous ? '?' : displayName.charAt(0).toUpperCase();
  const composerAvatar = user?.avatarUrl || user?.avatar_url || '';

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    try {
      const payload = type === 'poll'
        ? { content, type, anonymous, options: validOptions }
        : { content, type, anonymous };
      await api.post('/posts', payload);
      setContent('');
      setOptions(['', '']);
      onPosted();
    } catch (x) {
      setErr(x.message);
    }
  };

  return (
    <form className="card composer" onSubmit={submit}>
      <div className="composer-top">
        <div className={`composer-avatar ${anonymous ? 'is-anon' : ''}`}>
          {!anonymous && composerAvatar ? (
            <img src={composerAvatar} alt={displayName} />
          ) : (
            avatarLetter
          )}
        </div>

        <div className="composer-body">
          <div className="composer-username">@{displayName}</div>

          <textarea
            className="composer-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={type === 'poll' ? 'Ask a poll question...' : 'Share something with the campus...'}
            maxLength={2000}
            rows={2}
          />

          {type === 'poll' && (
            <div className="poll-inputs">
              {options.map((opt, idx) => (
                <div className="row" key={idx}>
                  <input
                    value={opt}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    placeholder={`Option ${idx + 1}`}
                    aria-label={`Option ${idx + 1}`}
                    maxLength={120}
                  />
                  {idx >= 2 && (
                    <button
                      type="button"
                      className="btn btn-ghost small"
                      onClick={() => removeOption(idx)}
                      aria-label={`Remove option ${idx + 1}`}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {options.length < 4 && (
                <button type="button" className="btn btn-ghost small" onClick={addOption}>
                  + Add option
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="row composer-footer">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Post type">
          <option value="text">Post</option>
          <option value="question">Question</option>
          <option value="discussion">Discussion</option>
          <option value="poll">Poll</option>
        </select>

        <label className="check">
          <input
            type="checkbox"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
          />
          Post anonymously
        </label>

        <span className="grow" />
        <button className="btn" disabled={!canPost}>Post</button>
      </div>

      {anonymous && (
        <p className="muted small composer-note">
          Other students won't see your name. Moderators can review reported posts.
        </p>
      )}
      {err && <p className="error" role="alert">{err}</p>}
    </form>
  );
}

function CampusWidgets({ postCount }) {
  const pulseLevel = postCount > 5 ? 'High Energy' : 'Active Commons';

  return (
    <aside className="widgets-column" aria-label="Campus highlights">
      <div className="card">
        <h3>Upcoming Campus Events</h3>
        <div className="event-list">
          <div className="event-item">
            <div className="event-title">Tech & Career Fair</div>
            <div className="event-meta">Main Auditorium · 2:00 PM</div>
            <div className="event-tag">#CAREER-FAIR</div>
          </div>
          <div className="event-item">
            <div className="event-title">Coffee with Faculty</div>
            <div className="event-meta">Student Commons · 4:30 PM</div>
            <div className="event-tag">#NETWORKING</div>
          </div>
          <div className="event-item">
            <div className="event-title">Hackathon Kickoff</div>
            <div className="event-meta">Innovation Lab · Friday</div>
            <div className="event-tag">#CAMPUS-BUILD</div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Live Campus Pulse</h3>
        <div className="pulse-track" role="img" aria-label={`Campus activity level: ${pulseLevel}`}>
          <div className="pulse-fill" />
          <div className="pulse-needle" />
        </div>
        <p className="pulse-status">{pulseLevel} · {postCount} active threads</p>
      </div>
    </aside>
  );
}

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async (before) => {
    const d = await api.get('/posts' + (before ? `?before=${before}` : ''));
    setPosts((p) => (before ? [...p, ...d.posts] : d.posts));
    setNext(d.next);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSelectUser = (author) => {
    if (!author) return;
    navigate('/profile', { state: { viewedUser: author } });
  };

  return (
    <div className="dashboard-grid">
      <div className="feed-column">
        <h1>Home</h1>
        <Composer onPosted={() => load()} user={user} />
        {loading && <div className="card skeleton" />}
        {!loading && posts.length === 0 && (
          <div className="card empty">
            <h3>It's quiet here</h3>
            <p>Be the first to post something.</p>
          </div>
        )}
        {posts.map((p) => (
          <PostCard
            key={p.id}
            post={p}
            onChange={() => load()}
            onSelectUser={handleSelectUser}
          />
        ))}
        {next && (
          <button className="btn btn-ghost" onClick={() => load(next)}>
            Load more
          </button>
        )}
      </div>

      <CampusWidgets postCount={posts.length} />
    </div>
  );
}