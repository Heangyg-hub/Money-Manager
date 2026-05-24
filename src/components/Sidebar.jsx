import React, { useState } from 'react';
import { APP_LOGO } from '../constants/branding';
import { useAuth } from '../context/AuthContext';
import ProfileModal from './ProfileModal';
import ProfileAvatar from './ProfileAvatar';
import SidebarStorage from './SidebarStorage';
import {
  DashboardIcon,
  BankIcon,
  ExpensesIcon,
  GoalsIcon,
  HistoryIcon,
  FormulaIcon,
  ExchangeIcon,
  UsersIcon,
  LogoutIcon
} from './Icons';

export default function Sidebar({ activeView, setActiveView, user: userProp, isAdmin, onLogout, onResetData }) {
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { user: authUser, updateProfile, refreshUser } = useAuth();
  const user = authUser ?? userProp;

  const menuItems = [
    { id: 'dashboard',  label: 'Dashboard',        icon: <DashboardIcon /> },
    { id: 'bank',       label: 'Currency Bank',     icon: <BankIcon /> },
    { id: 'expenses',   label: 'Expenses',          icon: <ExpensesIcon /> },
    { id: 'goals',      label: 'Saving Goals',      icon: <GoalsIcon /> },
    { id: 'history',    label: 'Financial History', icon: <HistoryIcon /> },
    { id: 'formula',    label: 'Formula Plan',      icon: <FormulaIcon /> },
    { id: 'exchange',   label: 'Exchange Rate',     icon: <ExchangeIcon /> },
  ];

  const adminItem = { id: 'admin', label: 'User Management', icon: <UsersIcon /> };

  const displayName = user?.displayName || user?.username || 'User';
  const roleLabel = user?.role === 'admin' ? 'Administrator' : 'Member';

  const openProfile = async () => {
    try {
      await refreshUser();
    } catch {
      /* open with cached user */
    }
    setProfileOpen(true);
  };

  const renderNavBtn = (item) => (
    <button
      key={item.id}
      className={`sidebar-nav-btn ${activeView === item.id ? 'active' : ''} ${item.id === 'admin' ? 'sidebar-nav-btn--admin' : ''}`}
      onClick={() => setActiveView(item.id)}
      title={item.label}
      id={`nav-${item.id}`}
    >
      <span className="sidebar-nav-icon">{item.icon}</span>
      {!collapsed && <span className="sidebar-nav-label">{item.label}</span>}
    </button>
  );

  return (
    <>
      {/* ── Desktop / Tablet Sidebar ── */}
      <div className={`sidebar-shell ${collapsed ? 'sidebar-shell--collapsed' : ''}`}>
        <aside className={`app-sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <img src={APP_LOGO} alt="Money Manager" className="sidebar-logo" />
        </div>

        {/* Nav items */}
        <nav className="sidebar-menu">
          {menuItems.map(renderNavBtn)}

          {/* Admin-only separator + item */}
          {isAdmin && (
            <>
              <div className="sidebar-divider" />
              {renderNavBtn(adminItem)}
            </>
          )}
        </nav>

        <SidebarStorage collapsed={collapsed} />

        {/* User profile + logout at bottom */}
        <div className="sidebar-footer">
          <button
            type="button"
            className="sidebar-profile-card"
            onClick={openProfile}
            title={collapsed ? `${displayName} · ${roleLabel}` : 'Edit profile'}
          >
            <ProfileAvatar
              avatarUrl={user?.avatarUrl}
              name={displayName}
              role={user?.role}
            />
            {!collapsed && (
              <div className="sidebar-profile-info">
                <div className="sidebar-profile-name">{displayName}</div>
                <div className="sidebar-profile-role">{roleLabel}</div>
              </div>
            )}
          </button>

          <ProfileModal
            open={profileOpen}
            onClose={() => setProfileOpen(false)}
            user={user}
            onSave={updateProfile}
            onRefresh={refreshUser}
          />

          {/* <button
            className="sidebar-reset-btn"
            onClick={onResetData}
            title="Reset All Data"
            id="sidebar-reset-btn"
          >
            <span>🧹</span>
            {!collapsed && <span>Reset All Data</span>}
          </button> */}

          <button
            className="sidebar-logout-btn"
            onClick={onLogout}
            title="Logout"
            id="sidebar-logout-btn"
          >
            <LogoutIcon size={16} />
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

        {/* Outside aside so overflow never clips the full circle */}
        <button
          type="button"
          className="sidebar-collapse-btn"
          onClick={() => setCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '›' : '‹'}
        </button>
      </div>

      {/* ── Mobile Bottom Navigation ── */}
      <nav className="mobile-bottom-nav">
        {menuItems.map(item => (
          <button
            key={item.id}
            className={`mobile-nav-btn ${activeView === item.id ? 'active' : ''}`}
            onClick={() => setActiveView(item.id)}
          >
            <span className="mobile-nav-icon">{item.icon}</span>
            <span className="mobile-nav-label">{item.label}</span>
          </button>
        ))}
        {isAdmin && (
          <button
            className={`mobile-nav-btn ${activeView === 'admin' ? 'active' : ''}`}
            onClick={() => setActiveView(adminItem.id)}
          >
            <span className="mobile-nav-icon"><UsersIcon size={22} /></span>
            <span className="mobile-nav-label">Users</span>
          </button>
        )}

        <button className="mobile-nav-btn" onClick={onLogout}>
          <span className="mobile-nav-icon"><LogoutIcon size={22} /></span>
          <span className="mobile-nav-label">Logout</span>
        </button>
      </nav>
    </>
  );
}
