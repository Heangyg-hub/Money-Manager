import React, { useState } from 'react';
import { APP_LOGO } from '../constants/branding';
import { useAuth } from '../context/AuthContext';
import ProfileModal from './ProfileModal';
import ProfileAvatar from './ProfileAvatar';
import {
  DashboardIcon,
  BankIcon,
  ExpensesIcon,
  GoalsIcon,
  HistoryIcon,
  FormulaIcon,
  ExchangeIcon,
  LogoutIcon
} from './Icons';

const DEFAULT_USER_ITEMS = [
  { id: 'dashboard',  label: 'Dashboard',        icon: <DashboardIcon /> },
  { id: 'bank',       label: 'Currency Bank',     icon: <BankIcon /> },
  { id: 'expenses',   label: 'Expenses',          icon: <ExpensesIcon /> },
  { id: 'goals',      label: 'Saving Goals',      icon: <GoalsIcon /> },
  { id: 'history',    label: 'Financial History', icon: <HistoryIcon /> },
  { id: 'formula',    label: 'Formula Plan',      icon: <FormulaIcon /> },
  { id: 'exchange',   label: 'Exchange Rate',     icon: <ExchangeIcon /> },
];

export default function Sidebar({
  activeView,
  setActiveView,
  user: userProp,
  onLogout,
  onResetAccount,
  items = DEFAULT_USER_ITEMS,
  renderExtra,
  renderProfileSettings,
  hideMobileBottomNav = false,
  profileTriggerRef,
  brandBadge,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const { user: authUser, updateProfile, refreshUser } = useAuth();
  const user = authUser ?? userProp;

  const hasOverflowMobileNav = items.length > 4;
  const primaryMobileItems = hasOverflowMobileNav ? items.slice(0, 4) : items;
  const overflowMobileItems = hasOverflowMobileNav ? items.slice(4) : [];
  const isOverflowActive = overflowMobileItems.some((item) => item.id === activeView);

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
      className={`sidebar-nav-btn ${activeView === item.id ? 'active' : ''}`}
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
            {!collapsed && brandBadge && (
              <span className="sidebar-brand-badge">{brandBadge}</span>
            )}
          </div>

          {/* Nav items */}
          <nav className="sidebar-menu">
            {items.map(renderNavBtn)}
          </nav>

          {typeof renderExtra === 'function' ? renderExtra(collapsed) : null}

          {/* User profile + logout at bottom */}
          <div className="sidebar-footer">
            <button
              type="button"
              ref={profileTriggerRef}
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
              renderSettings={renderProfileSettings}
              onLogout={hideMobileBottomNav ? onLogout : undefined}
              onResetAccount={onResetAccount}
            />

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
      {!hideMobileBottomNav && (
        <>
          <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {primaryMobileItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-btn ${activeView === item.id ? 'active' : ''}`}
            onClick={() => {
              setActiveView(item.id);
              setMoreOpen(false);
            }}
          >
            <span className="mobile-nav-icon">{item.icon}</span>
            <span className="mobile-nav-label">{item.mobileLabel || item.label}</span>
          </button>
        ))}

        <button
          type="button"
          className={`mobile-nav-btn ${moreOpen || isOverflowActive ? 'active' : ''}`}
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-expanded={moreOpen}
        >
          <span className="mobile-nav-icon">⋯</span>
          <span className="mobile-nav-label">More</span>
        </button>
      </nav>

      {/* ── Mobile "More" Slide-up Sheet ── */}
      {moreOpen && (
        <div
          className="mobile-more-backdrop"
          onClick={(e) => e.target === e.currentTarget && setMoreOpen(false)}
        >
          <div className="mobile-more-sheet" role="dialog" aria-label="More options">
            <div className="mobile-more-handle" />
            <button
              type="button"
              className="mobile-more-profile"
              onClick={() => {
                setMoreOpen(false);
                openProfile();
              }}
            >
              <ProfileAvatar
                avatarUrl={user?.avatarUrl}
                name={displayName}
                role={user?.role}
              />
              <div className="sidebar-profile-info">
                <div className="sidebar-profile-name">{displayName}</div>
                <div className="sidebar-profile-role">{roleLabel} · Tap to edit</div>
              </div>
            </button>

            <div className="mobile-more-grid">
              {overflowMobileItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-more-item ${activeView === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveView(item.id);
                    setMoreOpen(false);
                  }}
                >
                  <span className="mobile-more-item-icon">{item.icon}</span>
                  <span className="mobile-more-item-label">{item.label}</span>
                </button>
              ))}
              <button
                type="button"
                className="mobile-more-item mobile-more-item--logout"
                onClick={() => {
                  setMoreOpen(false);
                  onLogout();
                }}
              >
                <span className="mobile-more-item-icon"><LogoutIcon size={20} /></span>
                <span className="mobile-more-item-label">Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </>
  );
}
