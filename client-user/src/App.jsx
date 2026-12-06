import './App.css';
import './styles/theme-christmas.css';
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

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <SecurityProvider>
            <AppInner />
          </SecurityProvider>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
