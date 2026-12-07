import { useEffect } from 'react';
import './App.css';
import './styles/theme-christmas.css';
import './styles/theme-naga.css';
import { AuthProvider, useAuth } from '@shared/context/AuthContext';
import { ThemeProvider } from '@shared/context/ThemeContext';
import { LanguageProvider } from '@shared/context/LanguageContext';
import { SecurityProvider, useSecurity } from '@shared/context/SecurityContext';
import LoginPage from '@shared/pages/LoginPage';
import PasscodeLockScreen from '@shared/components/PasscodeLockScreen';
import HomePage from './pages/HomePage';

function AppInner() {
  const { user, loading } = useAuth();
  const { locked } = useSecurity();

  useEffect(() => {
    if (loading || typeof window === 'undefined') return undefined;
    const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';

    if (!user) {
      localStorage.removeItem('activeView');
      if (currentPath !== '/login') {
        window.history.replaceState(null, '', '/login');
      }
      const guardPopState = () => {
        if (window.location.pathname !== '/login') {
          window.history.replaceState(null, '', '/login');
        }
      };
      window.addEventListener('popstate', guardPopState);
      return () => window.removeEventListener('popstate', guardPopState);
    }

    if (currentPath === '/login') {
      window.history.replaceState(null, '', '/');
    }
    return undefined;
  }, [user, loading]);

  if (loading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', background: 'var(--gradient-bg)'
      }}>
        <span className="login-spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
      </div>
    );
  }

  if (!user) return <LoginPage />;
  if (locked) return <PasscodeLockScreen mode="unlock" />;
  return <HomePage />;
}

function ThemeWithAuth({ children }) {
  const { user, loading } = useAuth();
  const { locked } = useSecurity();
  return (
    <ThemeProvider allowBgMusic={Boolean(!loading && user && !locked)}>
      {children}
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <SecurityProvider>
          <ThemeWithAuth>
            <AppInner />
          </ThemeWithAuth>
        </SecurityProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
