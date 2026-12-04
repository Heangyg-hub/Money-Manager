import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext(null);

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'auth_token';
const EXPIRES_KEY = 'auth_token_expires_at';

export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired';

function readStoredToken() {
  const tk = localStorage.getItem(TOKEN_KEY);
  const exp = localStorage.getItem(EXPIRES_KEY);
  if (!tk) return null;
  if (exp && Date.now() > parseInt(exp, 10)) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    return null;
  }
  return tk;
}

export function isAuthSessionExpired() {
  const exp = localStorage.getItem(EXPIRES_KEY);
  return Boolean(exp && Date.now() > parseInt(exp, 10));
}

export function clearAuthStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_KEY);
}

function normalizeUser(raw) {
  if (!raw) return null;
  return {
    id: raw.id ?? raw._id,
    username: raw.username,
    displayName: (raw.displayName && String(raw.displayName).trim()) || raw.username || '',
    avatarUrl: raw.avatarUrl || '',
    role: raw.role,
  };
}

export function AuthProvider({ children, requireAdmin = false }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(readStoredToken);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    clearAuthStorage();
    setToken(null);
    setUser(null);
  }, []);

  // Verify token on mount / when token changes
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    if (isAuthSessionExpired()) {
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
      .then((u) => {
        const normalized = normalizeUser(u);
        if (requireAdmin && normalized?.role !== 'admin') {
          throw new Error('admin_required');
        }
        setUser(normalized);
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  }, [token, logout, requireAdmin]);

  // While the app is open, sign out when the daily session window ends
  useEffect(() => {
    if (!token) return undefined;

    const tick = () => {
      if (isAuthSessionExpired()) logout();
    };

    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [token, logout]);

  // Global 401 from fetch interceptor
  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, onExpired);
  }, [logout]);

  const login = async (username, password) => {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Login failed');

    const normalized = normalizeUser(data.user);
    if (requireAdmin && normalized?.role !== 'admin') {
      throw new Error('Administrator access required. Please sign in with an admin account.');
    }

    const expiresAt = data.expiresAt ?? Date.now() + 24 * 60 * 60 * 1000;
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(EXPIRES_KEY, String(expiresAt));

    setToken(data.token);
    setUser(normalized);
    return normalized;
  };

  const refreshUser = useCallback(async () => {
    if (!token) return null;
    const res = await fetch(`${API_BASE}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Could not load profile.');
    const normalized = normalizeUser(data);
    setUser(normalized);
    return normalized;
  }, [token]);

  const updateProfile = useCallback(async (payload) => {
    if (!token) throw new Error('Not signed in.');
    const res = await fetch(`${API_BASE}/api/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || 'Profile update failed');
    const normalized = normalizeUser(data);
    setUser(normalized);
    return normalized;
  }, [token]);

  return (
    <AuthContext.Provider value={{ user, token, login, logout, updateProfile, refreshUser, loading, isAdmin: user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
