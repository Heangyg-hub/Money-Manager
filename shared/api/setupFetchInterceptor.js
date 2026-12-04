import { AUTH_SESSION_EXPIRED_EVENT, clearAuthStorage, isAuthSessionExpired } from '../context/AuthContext.jsx';

let installed = false;

/**
 * Installs the global window.fetch wrapper once:
 * - Resolves relative /api and /uploads paths against VITE_API_BASE_URL
 * - Attaches Authorization: Bearer <token>
 * - Enforces daily session expiry and broadcasts 401 expiry events
 */
export function setupFetchInterceptor() {
  if (installed) return;
  installed = true;

  const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
  const originalFetch = window.fetch.bind(window);

  window.fetch = async function (url, options = {}) {
    const resolvedUrl =
      typeof url === 'string' && API_BASE && (url.startsWith('/api') || url.startsWith('/uploads'))
        ? `${API_BASE}${url}`
        : url;

    const isLoginRequest =
      typeof resolvedUrl === 'string' &&
      resolvedUrl.includes('/api/auth/login');

    if (!isLoginRequest && isAuthSessionExpired()) {
      clearAuthStorage();
      window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
      return new Response(JSON.stringify({ message: 'Session expired. Please sign in again.' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const token = localStorage.getItem('auth_token');
    if (token) {
      if (!options.headers) {
        options.headers = {};
      }
      if (options.headers instanceof Headers) {
        if (!options.headers.has('Authorization')) {
          options.headers.append('Authorization', `Bearer ${token}`);
        }
      } else {
        options.headers = {
          ...options.headers,
          Authorization: `Bearer ${token}`,
        };
      }
    }

    const response = await originalFetch(resolvedUrl, options);

    if (response.status === 401 && !isLoginRequest) {
      clearAuthStorage();
      window.dispatchEvent(new Event(AUTH_SESSION_EXPIRED_EVENT));
    }

    return response;
  };
}
