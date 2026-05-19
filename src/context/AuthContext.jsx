import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext(null);

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => {
    const tk = localStorage.getItem('auth_token');
    const exp = localStorage.getItem('auth_token_expires_at');
    if (tk && exp && Date.now() > parseInt(exp, 10)) {
      localStorage.removeItem('auth_token');
      localStorage.removeItem('auth_token_expires_at');
      return null;
    }
    return tk;
  });
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_token_expires_at');
    setToken(null);
    setUser(null);
  }, []);

  // Verify token on mount / when token changes
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    const expiresAt = localStorage.getItem('auth_token_expires_at');
    if (expiresAt && Date.now() > parseInt(expiresAt, 10)) {
      logout();
      setLoading(false);
      return;
    }

    fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        if (!r.ok) throw new Error('invalid');
        return r.json();
      })
      .then((u) => setUser(u))
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [token, logout]);

  const login = async (username, password, remember = false) => {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Login failed');
    
    localStorage.setItem('auth_token', data.token);
    if (remember) {
      localStorage.removeItem('auth_token_expires_at');
    } else {
      localStorage.setItem('auth_token_expires_at', (Date.now() + 24 * 60 * 60 * 1000).toString());
    }

    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout, loading, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
