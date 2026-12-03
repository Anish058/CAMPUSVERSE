import { NavLink } from 'react-router-dom';
import { Home, MessageCircle, User, ShieldCheck, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';

export default function AppShell({ children }) {
  const { user, logout } = useAuth();
  return (
    <div className="shell">
      <nav className="nav" aria-label="Main">
        <span className="logo dark nav-logo">CampusVerse</span>
        <NavLink to="/home"><Home size={22} /><span>Home</span></NavLink>
        <NavLink to="/chats"><MessageCircle size={22} /><span>Messages</span></NavLink>
        <NavLink to="/profile" state={{ viewedUser: null }}><User size={22} /><span>Profile</span></NavLink>
        {user.role !== 'student' && <NavLink to="/admin"><ShieldCheck size={22} /><span>Admin</span></NavLink>}
        <button onClick={logout}><LogOut size={22} /><span>Log out</span></button>
      </nav>
      <div className="content">{children}</div>
    </div>
  );
}