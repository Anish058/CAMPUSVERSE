import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../services/api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const refresh = () => api.get('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
  useEffect(() => { refresh().finally(() => setLoading(false)); }, []);
  const login = async (email, password) => { const d = await api.post('/auth/login', { email, password }); setUser(d.user); return d.user; };
  const logout = async () => { await api.post('/auth/logout'); setUser(null); };
  return <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>{children}</AuthContext.Provider>;
}
