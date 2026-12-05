
import { useEffect, useState } from 'react';
import { Heart, MessageCircle, Flag, Trash2, EyeOff } from 'lucide-react';
import { api } from '../../services/api.js';

const CATEGORIES = ['harassment', 'bullying', 'spam', 'inappropriate', 'impersonation', 'private_info', 'other'];

export default function PostCard({ post, onChange, onSelectUser }) {
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likes);
  const [pollOptions, setPollOptions] = useState(post.poll_options || []);
  const [votedOptionId, setVotedOptionId] = useState(post.user_voted_option_id ?? null);
  const [voting, setVoting] = useState(false);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [anon, setAnon] = useState(false);
  const [note, setNote] = useState('');
  const [liking, setLiking] = useState(false);

  useEffect(() => {
    setPollOptions(post.poll_options || []);
    setVotedOptionId(post.user_voted_option_id ?? null);
  }, [post.poll_options, post.user_voted_option_id]);

  // INSTANT LIKE / UNLIKE
  const like = async () => {
    if (liking) return;

    const previousLiked = liked;
    const previousLikes = likes;
    const nextLiked = !previousLiked;

    // Update UI immediately
    setLiked(nextLiked);
    setLikes((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    setLiking(true);

    try {
      const r = await api.post(`/posts/${post.id}/like`);

      // Reconcile with server response
      setLiked(r.liked);
      setLikes((count) =>
        Math.max(0, count + (r.liked === nextLiked ? 0 : r.liked ? 1 : -1))
      );
    } catch (error) {
      // Restore previous state if request fails
      setLiked(previousLiked);
      setLikes(previousLikes);
      setNote(error.message || 'Could not update like.');
    } finally {
      setLiking(false);
    }
  };

  // POLL VOTING
  const vote = async (optionId) => {
    if (voting || optionId === votedOptionId) return;

    setVoting(true);
    setNote('');

    try {
      const r = await api.post(`/posts/${post.id}/vote`, { optionId });
      setPollOptions(r.poll_options);
      setVotedOptionId(r.user_voted_option_id);
    } catch (x) {
      setNote(x.message);
    } finally {
      setVoting(false);
    }
  };

  // COMMENTS
  const loadComments = () =>
    api.get(`/posts/${post.id}/comments`).then((d) => setComments(d.comments));

  const toggle = () => {
    if (!open) loadComments();
    setOpen(!open);
  };

  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;

    await api.post(`/posts/${post.id}/comments`, {
      content: text,
      anonymous: anon,
    });

    setText('');
    loadComments();
  };

  // DELETE
  const remove = async () => {
    if (confirm('Delete this post?')) {
      await api.del(`/posts/${post.id}`);
      onChange();
    }
  };

  // REPORT
  const report = async () => {
    const category = prompt(`Why are you reporting this?\n${CATEGORIES.join(', ')}`);
    if (!category) return;

    try {
      await api.post(`/posts/${post.id}/report`, { category: category.trim() });
      setNote('Report sent. Thank you.');
    } catch (x) {
      setNote(x.message);
    }
  };

  const canOpenProfile = !post.anonymous && Boolean(post.author && (post.author.username || post.author.id || post.author.name));
  const authorAvatar = post.author?.avatarUrl || post.author?.avatar_url || '';
  const authorName = post.author?.name || post.author?.username || 'Anonymous';

  const handleAuthorClick = () => {
    if (!canOpenProfile || !onSelectUser) return;

    onSelectUser({
      ...post.author,
      avatarUrl: authorAvatar,
      avatar_url: authorAvatar,
    });
  };

  const totalVotes = pollOptions.reduce((sum, o) => sum + o.vote_count, 0);
  const hasVoted = votedOptionId != null;

  return (
    <article className="card post">
      <header>
        <div
          className={'avatar' + (post.anonymous ? ' anon' : '')}
          onClick={canOpenProfile ? handleAuthorClick : undefined}
          role={canOpenProfile ? 'button' : undefined}
          tabIndex={canOpenProfile ? 0 : undefined}
          onKeyDown={canOpenProfile ? (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleAuthorClick();
            }
          } : undefined}
          style={canOpenProfile ? { cursor: 'pointer' } : undefined}
          title={canOpenProfile ? `View ${authorName}'s profile` : undefined}
          aria-hidden={!canOpenProfile}
        >
          {post.anonymous ? (
            <EyeOff size={18} />
          ) : authorAvatar ? (
            <img src={authorAvatar} alt={authorName} />
          ) : (
            authorName[0]
          )}
        </div>

        <div
          onClick={canOpenProfile ? handleAuthorClick : undefined}
          style={canOpenProfile ? { cursor: 'pointer' } : undefined}
        >
          <strong>{authorName}</strong>
          <div className="muted small">
            {post.author?.username ? '@' + post.author.username + ' · ' : 'Anonymous · '}
            {new Date(post.createdAt).toLocaleString()}
            {post.edited && ' · edited'}
          </div>
        </div>

        {post.type !== 'text' && <span className="tag">{post.type}</span>}
      </header>

      <p className="body">{post.content}</p>

      {post.type === 'poll' && pollOptions.length > 0 && (
        <div className="poll" role="group" aria-label="Poll options">
          {pollOptions.map((opt) => {
            const pct = totalVotes > 0 ? Math.round((opt.vote_count / totalVotes) * 100) : 0;
            const selected = opt.id === votedOptionId;

            return (
              <button
                key={opt.id}
                type="button"
                className={'poll-opt' + (hasVoted ? ' voted' : '') + (selected ? ' selected' : '')}
                onClick={() => vote(opt.id)}
                disabled={voting}
                aria-pressed={selected}
              >
                <span className="poll-bar" style={{ width: hasVoted ? `${pct}%` : '0%' }} aria-hidden />
                <span className="poll-radio" aria-hidden />
                <span className="poll-label">{opt.option_text}</span>
                {hasVoted && <span className="poll-stat small">{pct}% ({opt.vote_count})</span>}
              </button>
            );
          })}

          {hasVoted && (
            <div className="muted small">
              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
            </div>
          )}
        </div>
      )}

      <footer>
        <button
          className={liked ? 'act on' : 'act'}
          onClick={like}
          disabled={liking}
          aria-pressed={liked}
        >
          <Heart
            size={18}
            className={liked ? 'heart-pop' : ''}
            fill={liked ? 'currentColor' : 'none'}
          />
          {likes}
        </button>

        <button className="act" onClick={toggle}>
          <MessageCircle size={18} />
          {post.comments}
        </button>

        <span className="grow" />

        {post.mine ? (
          <button className="act" onClick={remove} aria-label="Delete post">
            <Trash2 size={18} />
          </button>
        ) : (
          <button className="act" onClick={report} aria-label="Report post">
            <Flag size={18} />
          </button>
        )}
      </footer>

      {note && <p className="muted small">{note}</p>}

      {open && (
        <div className="comments">
          {comments.map((c) => {
            const commentAvatar = c.author?.avatarUrl || c.author?.avatar_url || '';
            const commentName = c.author?.name || c.author?.username || 'Anonymous';

            return (
              <div key={c.id} className="row" style={{ margin: '8px 0', alignItems: 'center' }}>
                <div className="avatar" style={{ width: 28, height: 28, fontSize: 12, borderRadius: 8 }} aria-hidden>
                  {commentAvatar ? (
                    <img src={commentAvatar} alt={commentName} />
                  ) : (
                    commentName[0]
                  )}
                </div>
                <p style={{ margin: 0, flex: 1 }}>
                  <strong>{commentName}</strong> {c.content}
                </p>
              </div>
            );
          })}

          <form onSubmit={send} className="row">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Add a comment"
              maxLength={1000}
            />
            <label className="check">
              <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
              Anonymous
            </label>
            <button className="btn">Post</button>
          </form>
        </div>
      )}
    </article>
  );
}
