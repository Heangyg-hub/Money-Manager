import { createContext, useContext, useState, useEffect, useCallback } from 'react';

const AuthContext = createContext(null);

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'auth_token';
const EXPIRES_KEY = 'auth_token_expires_at';
const USER_KEY = 'auth_user';
const AUTH_TIMEOUT_MS = 20_000;

export const AUTH_SESSION_EXPIRED_EVENT = 'auth:session-expired';

function readStoredToken() {
  const tk = localStorage.getItem(TOKEN_KEY);
  const exp = localStorage.getItem(EXPIRES_KEY);
  if (!tk) return null;
  if (exp && Date.now() > parseInt(exp, 10)) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    localStorage.removeItem(USER_KEY);
    return null;
  }
  return tk;
}

function readStoredUser(requireAdmin = false) {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.id) return null;
    if (requireAdmin && parsed.role !== 'admin') return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredUser(user) {
  try {
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function isAuthSessionExpired() {
  const exp = localStorage.getItem(EXPIRES_KEY);
  return Boolean(exp && Date.now() > parseInt(exp, 10));
}

export function clearAuthStorage() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXPIRES_KEY);
  localStorage.removeItem(USER_KEY);
}

function normalizeUser(raw) {
  if (!raw) return null;
  return {
    id: raw.id ?? raw._id,
    username: raw.username,
    displayName: (raw.displayName && String(raw.displayName).trim()) || raw.username || '',
    phoneNumber: raw.phoneNumber || '',
    avatarUrl: raw.avatarUrl || '',
    role: raw.role,
  };
}

export function AuthProvider({ children, requireAdmin = false }) {
  const [token, setToken] = useState(readStoredToken);
  const [user, setUser] = useState(() => (readStoredToken() ? readStoredUser(requireAdmin) : null));
  const [loading, setLoading] = useState(() => Boolean(readStoredToken() && !readStoredUser(requireAdmin)));

  const logout = useCallback(() => {
    clearAuthStorage();
    setToken(null);
    setUser(null);
  }, []);

  // Verify token on mount / when token changes (stale-while-revalidate when cached user exists)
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

    const hasCachedUser = Boolean(readStoredUser(requireAdmin));

    fetch(`${API_BASE}/api/auth/me`, {
      signal: AbortSignal.timeout(AUTH_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => {
        if (r.status === 401 || r.status === 403) {
          const err = new Error('unauthorized');
          err.unauthorized = true;
          throw err;
        }
        if (!r.ok) throw new Error('invalid');
        return r.json();
      })
      .then((u) => {
        const normalized = normalizeUser(u);
        if (requireAdmin && normalized?.role !== 'admin') {
          const err = new Error('admin_required');
          err.unauthorized = true;
          throw err;
        }
        writeStoredUser(normalized);
        setUser(normalized);
      })
      .catch((err) => {
        if (err?.unauthorized || !hasCachedUser) {
          logout();
        }
      })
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
    const signal = AbortSignal.timeout(AUTH_TIMEOUT_MS);
    let data;
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        signal,
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      data = await res.json();
      if (!res.ok) throw new Error(data?.message || 'Login failed');
    } catch (err) {
      if (signal.aborted) throw new Error('Sign-in timed out after 20 seconds. Please try again.');
      if (err instanceof TypeError) throw new Error('Cannot reach the sign-in server. Check your connection and try again.');
      if (err instanceof SyntaxError) throw new Error('The sign-in server returned an unexpected response. Please try again.');
      throw err;
    }
    if (!data?.token || !data.user) throw new Error('Incomplete sign-in response. Please try again.');

    const normalized = normalizeUser(data.user);
    if (requireAdmin && normalized?.role !== 'admin') {
      throw new Error('Administrator access required. Please sign in with an admin account.');
    }

    const expiresAt = data.expiresAt ?? Date.now() + 24 * 60 * 60 * 1000;
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(EXPIRES_KEY, String(expiresAt));
    writeStoredUser(normalized);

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
    writeStoredUser(normalized);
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
    writeStoredUser(normalized);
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
