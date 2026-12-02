import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { api } from '../services/api.js';

export default function Admin() {
  const { user } = useAuth();
  const [verifs, setVerifs] = useState([]);
  const [reports, setReports] = useState([]);
  const load = () => {
    if (user.role === 'admin') api.get('/admin/verifications').then((d) => setVerifs(d.items));
    api.get('/admin/reports').then((d) => setReports(d.items));
  };
  useEffect(load, []);
  const decide = async (id, approve) => {
    const reason = approve ? null : prompt('Reason for rejecting?');
    await api.post(`/admin/verifications/${id}`, { approve, reason }); load();
  };
  const resolve = async (id, action) => { await api.post(`/admin/reports/${id}/resolve`, { action, reason: prompt('Note (optional)') || '' }); load(); };
  return (
    <>
      <h1>Admin</h1>
      {user.role === 'admin' && (
        <section><h2>Verification requests</h2>
          {verifs.length === 0 && <div className="card empty"><p>No one is waiting.</p></div>}
          {verifs.map((v) => (
            <div className="card row" key={v.id}>
              <div className="grow"><strong>{v.full_name}</strong> (@{v.username})<div className="muted small">{v.email} · {v.course}, semester {v.semester} · ID: {v.student_id_number || 'not given'}</div></div>
              <button className="btn" onClick={() => decide(v.id, true)}>Approve</button>
              <button className="btn btn-ghost" onClick={() => decide(v.id, false)}>Reject</button>
            </div>
          ))}
        </section>
      )}
      <section><h2>Open reports</h2>
        {reports.length === 0 && <div className="card empty"><p>No open reports.</p></div>}
        {reports.map((r) => (
          <div className="card" key={r.id}>
            <span className="tag">{r.category}</span> {r.details && <span className="muted small">{r.details}</span>}
            <p className="body">{r.content}</p>
            <div className="row"><button className="btn" onClick={() => resolve(r.id, 'remove_post')}>Remove post</button>
              <button className="btn btn-ghost" onClick={() => resolve(r.id, 'dismiss')}>Dismiss</button></div>
          </div>
        ))}
      </section>
    </>
  );
}
