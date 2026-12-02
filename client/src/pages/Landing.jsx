import { Link } from 'react-router-dom';

export default function Landing() {
  return (
    <main className="landing">
      <div className="landing-inner">
        <span className="logo">CampusVerse</span>
        <h1>Your campus.<br />Your people.<br />Your world.</h1>
        <p>The private home for ISMT students: post, ask, laugh, and say the things you'd never put your name on.</p>
        <div className="row">
          <Link className="btn btn-light" to="/register">Join with your student details</Link>
          <Link className="btn btn-ghost-light" to="/login">Log in</Link>
        </div>
      </div>
    </main>
  );
}
