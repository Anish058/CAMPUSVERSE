
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppShell from './components/layout/AppShell.jsx';
import SmoothScroll from './components/layout/SmoothScroll.jsx';

import Landing from './pages/Landing.jsx';
import { Login, Register, Pending } from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Chats from './pages/Chats.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';

function Guard({ children, staff }) {
  const { user, loading } = useAuth();

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.status !== 'verified') {
    return <Navigate to="/verification-pending" replace />;
  }
  if (staff && user.role === 'student') {
    return <Navigate to="/home" replace />;
  }

  return <AppShell>{children}</AppShell>;
}

function ProfileRoute() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const viewedUser = location.state?.viewedUser || null;

  return (
    <Profile
      user={user}
      viewedUser={viewedUser}
      onBackToMyProfile={() =>
        navigate('/profile', { replace: true, state: null })
      }
    />
  );
}

export default function App() {
  return (
    <SmoothScroll>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/verification-pending" element={<Pending />} />

        <Route path="/home" element={<Guard><Home /></Guard>} />
        <Route path="/chats" element={<Guard><Chats /></Guard>} />
        <Route path="/profile" element={<Guard><ProfileRoute /></Guard>} />
        <Route path="/admin" element={<Guard staff><Admin /></Guard>} />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </SmoothScroll>
  );
}
