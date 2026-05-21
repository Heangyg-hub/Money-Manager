import React, { useState } from 'react';

export default function Sidebar({ activeView, setActiveView, user, isAdmin, onLogout, onResetData }) {
  const [collapsed, setCollapsed] = useState(false);

  const menuItems = [
    { id: 'dashboard',  label: 'Dashboard',        icon: '📊' },
    { id: 'bank',       label: 'Currency Bank',     icon: '🏦' },
    { id: 'expenses',   label: 'Expenses',          icon: '💸' },
    { id: 'goals',      label: 'Saving Goals',      icon: '🎯' },
    { id: 'history',    label: 'Financial History', icon: '📜' },
    { id: 'formula',    label: 'Formula Plan',      icon: '🧮' },
    { id: 'exchange',   label: 'Exchange Rate',     icon: '💱' },
  ];

  const adminItem = { id: 'admin', label: 'User Management', icon: '👥' };

  const displayName = user?.displayName || user?.username || 'User';
  const roleLabel   = user?.role === 'admin' ? 'Administrator' : 'User';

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
      <aside className={`app-sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <img src="/logo.svg" alt="MoneyApp Logo" className="sidebar-logo" />
          {!collapsed && <span className="sidebar-brand-text">MoneyApp</span>}
        </div>

        {/* Collapse toggle */}
        <button
          className="sidebar-collapse-btn"
          onClick={() => setCollapsed(c => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '›' : '‹'}
        </button>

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

        {/* User profile + reset + logout at bottom */}
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-user-avatar" data-role={user?.role}>
              {displayName[0]?.toUpperCase()}
            </div>
            {!collapsed && (
              <div className="sidebar-user-info">
                <div className="sidebar-user-name">{displayName}</div>
                <div className="sidebar-user-role">{roleLabel}</div>
              </div>
            )}
          </div>
          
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
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            {!collapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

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
            <span className="mobile-nav-icon">👥</span>
            <span className="mobile-nav-label">Users</span>
          </button>
        )}

        <button className="mobile-nav-btn" onClick={onLogout}>
          <span className="mobile-nav-icon">🚪</span>
          <span className="mobile-nav-label">Logout</span>
        </button>
      </nav>
    </>
  );
}
