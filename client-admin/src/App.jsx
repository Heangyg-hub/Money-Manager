import { useState } from 'react';
import { AuthProvider, useAuth } from '@shared/context/AuthContext';
import LoginPage from '@shared/pages/LoginPage';
import Sidebar from '@shared/components/Sidebar';
import { ExchangeIcon, UsersIcon } from '@shared/components/Icons';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminExchangeRatePage from './pages/AdminExchangeRatePage';

const ADMIN_NAV_ITEMS = [
  { id: 'users', label: 'User Management', mobileLabel: 'Users', icon: <UsersIcon /> },
  { id: 'exchange-rate', label: 'Exchange Rate', mobileLabel: 'Rates', icon: <ExchangeIcon /> },
];

function AdminShell() {
  const { user, logout } = useAuth();
  const [activeView, setActiveView] = useState('users');

  return (
    <div className="app-container">
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        user={user}
        onLogout={logout}
        items={ADMIN_NAV_ITEMS}
        brandBadge="Admin"
      />
      <div className="main-content">
        {activeView === 'users' && <AdminUsersPage />}
        {activeView === 'exchange-rate' && <AdminExchangeRatePage />}
      </div>
    </div>
  );
}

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

  if (!user) {
    return (
      <LoginPage
        eyebrow="Administration"
        title="Money Manager Admin"
        subtitle="Sign in with an administrator account to manage users"
        footerText="Restricted to system administrators"
      />
    );
  }

  return <AdminShell />;
}

export default function App() {
  return (
    <AuthProvider requireAdmin>
      <AppInner />
    </AuthProvider>
  );
}
