import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

function Frame({ title, children }) {
  return (
    <main className="auth"><div className="card auth-card">
      <Link to="/" className="logo dark">CampusVerse</Link><h2>{title}</h2>{children}
    </div></main>
  );
}

export function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  if (user) return <Navigate to={user.status === 'verified' ? '/home' : '/verification-pending'} replace />;
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { const u = await login(f.email, f.password); nav(u.status === 'verified' ? '/home' : '/verification-pending'); }
    catch (x) { setErr(x.message); }
  };
  return (
    <Frame title="Welcome back">
      <form onSubmit={submit}>
        <label>Email<input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
        <label>Password<input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn">Log in</button>
      </form>
      <p className="muted">New here? <Link to="/register">Create an account</Link></p>
    </Frame>
  );
}

export function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ fullName: '', username: '', email: '', password: '', course: '', semester: '1', studentId: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    try { await api.post('/auth/register', f); nav('/login'); } catch (x) { setErr(x.message); }
  };
  return (
    <Frame title="Join CampusVerse">
      <form onSubmit={submit}>
        <label>Full name<input required value={f.fullName} onChange={set('fullName')} /></label>
        <label>Username<input required value={f.username} onChange={set('username')} /></label>
        <label>Email<input type="email" required value={f.email} onChange={set('email')} /></label>
        <label>Password (8+ characters)<input type="password" required minLength={8} value={f.password} onChange={set('password')} /></label>
        <label>Course<input required value={f.course} onChange={set('course')} placeholder="e.g. BSc IT" /></label>
        <label>Semester<select value={f.semester} onChange={set('semester')}>{[1,2,3,4,5,6,7,8].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Student ID number (helps us verify you)<input value={f.studentId} onChange={set('studentId')} /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn">Create account</button>
      </form>
      <p className="muted">Already registered? <Link to="/login">Log in</Link></p>
    </Frame>
  );
}

export function Pending() {
  const { user, loading, logout, refresh } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.status === 'verified') return <Navigate to="/home" replace />;
  const msg = { pending: 'An admin is checking your details. Check back soon.', rejected: 'Your verification was not approved. Contact the CampusVerse team.', suspended: 'Your account is suspended.' }[user.status];
  return (
    <Frame title="Verification pending">
      <p>{msg}</p>
      <div className="row"><button className="btn" onClick={refresh}>Check status</button><button className="btn btn-ghost" onClick={logout}>Log out</button></div>
    </Frame>
  );
}
