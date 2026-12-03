import { NavLink } from 'react-router-dom';
import { Home, User, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

// Left rail on desktop, bottom tab bar on mobile (same markup, CSS changes the layout).
export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <span className="logo dark nav-logo">CampusVerse</span>
        <NavLink to="/home"><Home size={22} /><span>Home</span></NavLink>
        <NavLink to="/profile"><User size={22} /><span>Profile</span></NavLink>
        {user.role !== 'student' && <NavLink to="/admin"><ShieldCheck size={22} /><span>Admin</span></NavLink>}
        <button onClick={logout}><LogOut size={22} /><span>Log out</span></button>
      </nav>
      <div className="content">{children}</div>
    </div>
  );
}