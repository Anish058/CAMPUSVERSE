import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import PostCard from '../components/feed/PostCard.jsx';

function Composer({ onPosted }) {
  const [content, setContent] = useState('');
  const [type, setType] = useState('text');
  const [anonymous, setAnonymous] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { await api.post('/posts', { content, type, anonymous }); setContent(''); onPosted(); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="card composer" onSubmit={submit}>
      <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="What's happening on campus?" maxLength={2000} rows={3} />
      <div className="row">
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Post type">
          <option value="text">Post</option><option value="question">Question</option><option value="discussion">Discussion</option>
        </select>
        <label className="check"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />Post anonymously</label>
        <span className="grow" /><button className="btn" disabled={!content.trim()}>Post</button>
      </div>
      {anonymous && <p className="muted small">Other students won't see your name. Moderators can review reported posts.</p>}
      {err && <p className="error" role="alert">{err}</p>}
    </form>
  );
}

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [next, setNext] = useState(null);
  const [loading, setLoading] = useState(true);
  const load = async (before) => {
    const d = await api.get('/posts' + (before ? `?before=${before}` : ''));
    setPosts((p) => (before ? [...p, ...d.posts] : d.posts)); setNext(d.next); setLoading(false);
  };
  useEffect(() => { load(); }, []);
  return (
    <>
      <h1>Home</h1>
      <Composer onPosted={() => load()} />
      {loading && <div className="card skeleton" />}
      {!loading && posts.length === 0 && <div className="card empty"><h3>It's quiet here</h3><p>Be the first to post something.</p></div>}
      {posts.map((p) => <PostCard key={p.id} post={p} onChange={() => load()} />)}
      {next && <button className="btn btn-ghost" onClick={() => load(next)}>Load more</button>}
    </>
  );
}
