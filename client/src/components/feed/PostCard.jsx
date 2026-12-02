import { useState } from 'react';
import { Heart, MessageCircle, Flag, Trash2, EyeOff } from 'lucide-react';
import { api } from '../../services/api.js';

const CATEGORIES = ['harassment', 'bullying', 'spam', 'inappropriate', 'impersonation', 'private_info', 'other'];

export default function PostCard({ post, onChange }) {
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [anon, setAnon] = useState(false);
  const [note, setNote] = useState('');

  const like = async () => { const r = await api.post(`/posts/${post.id}/like`); setLiked(r.liked); setLikes(likes + (r.liked ? 1 : -1)); };
  const loadComments = () => api.get(`/posts/${post.id}/comments`).then((d) => setComments(d.comments));
  const toggle = () => { if (!open) loadComments(); setOpen(!open); };
  const send = async (e) => { e.preventDefault(); if (!text.trim()) return; await api.post(`/posts/${post.id}/comments`, { content: text, anonymous: anon }); setText(''); loadComments(); };
  const remove = async () => { if (confirm('Delete this post?')) { await api.del(`/posts/${post.id}`); onChange(); } };
  const report = async () => {
    const category = prompt(`Why are you reporting this?\n${CATEGORIES.join(', ')}`);
    if (!category) return;
    try { await api.post(`/posts/${post.id}/report`, { category: category.trim() }); setNote('Report sent. Thank you.'); } catch (x) { setNote(x.message); }
  };

  return (
    <article className="card post">
      <header>
        <div className={'avatar' + (post.anonymous ? ' anon' : '')} aria-hidden>{post.anonymous ? <EyeOff size={18} /> : post.author.name[0]}</div>
        <div><strong>{post.author.name}</strong>
          <div className="muted small">{post.author.username ? '@' + post.author.username + ' · ' : 'Anonymous · '}{new Date(post.createdAt).toLocaleString()}{post.edited && ' · edited'}</div></div>
        {post.type !== 'text' && <span className="tag">{post.type}</span>}
      </header>
      <p className="body">{post.content}</p>
      <footer>
        <button className={liked ? 'act on' : 'act'} onClick={like} aria-pressed={liked}><Heart size={18} />{likes}</button>
        <button className="act" onClick={toggle}><MessageCircle size={18} />{post.comments}</button>
        <span className="grow" />
        {post.mine ? <button className="act" onClick={remove} aria-label="Delete post"><Trash2 size={18} /></button>
                   : <button className="act" onClick={report} aria-label="Report post"><Flag size={18} /></button>}
      </footer>
      {note && <p className="muted small">{note}</p>}
      {open && (
        <div className="comments">
          {comments.map((c) => <p key={c.id}><strong>{c.author.name}</strong> {c.content}</p>)}
          <form onSubmit={send} className="row">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a comment" maxLength={1000} />
            <label className="check"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />Anonymous</label>
            <button className="btn">Post</button>
          </form>
        </div>
      )}
    </article>
  );
}
