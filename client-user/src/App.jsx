import './App.css';
import { AuthProvider, useAuth } from '@shared/context/AuthContext';
import LoginPage from '@shared/pages/LoginPage';
import HomePage from './pages/HomePage';

function AppInner() {
  const { user, loading } = useAuth();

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
  return <HomePage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppInner />
    </AuthProvider>
  );
}
