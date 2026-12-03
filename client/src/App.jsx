import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppShell from './components/layout/AppShell.jsx';
import Landing from './pages/Landing.jsx';
import { Login, Register, Pending } from './pages/Auth.jsx';
import Home from './pages/Home.jsx';
import Profile from './pages/Profile.jsx';
import Admin from './pages/Admin.jsx';

// Guard: decides where each kind of visitor is allowed to go. (The server enforces this too.)
function Guard({ children, staff }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.status !== 'verified') return <Navigate to="/verification-pending" replace />;
  if (staff && user.role === 'student') return <Navigate to="/home" replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verification-pending" element={<Pending />} />
      <Route path="/home" element={<Guard><Home /></Guard>} />
      <Route path="/profile" element={<Guard><Profile /></Guard>} />
      <Route path="/admin" element={<Guard staff><Admin /></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}