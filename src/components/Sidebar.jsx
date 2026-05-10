import React, { useState } from 'react';

export default function Sidebar({ activeView, setActiveView }) {
  const [collapsed, setCollapsed] = useState(false);

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'bank', label: 'Currency Bank', icon: '🏦' },
    { id: 'expenses', label: 'Expenses', icon: '💸' },
    { id: 'goals', label: 'Saving Goals', icon: '🎯' },
    { id: 'history', label: 'Financial History', icon: '📜' },
    { id: 'formula', label: 'Formula Plan', icon: '🧮' },
  ];

  return (
    <>
      {/* ── Desktop / Tablet Sidebar ── */}
      <aside className={`app-sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Brand */}
        <div className="sidebar-brand">
          <img src="/logo.svg" alt="MoneyApp Logo" className="sidebar-logo" />
          {!collapsed && <span className="sidebar-brand-text">MoneyApp</span>}
        </div>

        {/* Collapse toggle (desktop only) */}
        <button
          className="sidebar-collapse-btn"
          onClick={() => setCollapsed(c => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '›' : '‹'}
        </button>

        {/* Nav items */}
        <nav className="sidebar-menu">
          {menuItems.map(item => (
            <button
              key={item.id}
              className={`sidebar-nav-btn ${activeView === item.id ? 'active' : ''}`}
              onClick={() => setActiveView(item.id)}
              title={item.label}
            >
              <span className="sidebar-nav-icon">{item.icon}</span>
              {!collapsed && <span className="sidebar-nav-label">{item.label}</span>}
            </button>
          ))}
        </nav>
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
      </nav>
    </>
  );
}
