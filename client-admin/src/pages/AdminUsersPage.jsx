import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@shared/context/AuthContext';
import ProfileAvatar from '@shared/components/ProfileAvatar';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

const EMPTY_FORM = { username: '', password: '', displayName: '', role: 'user' };

export default function AdminUsersPage() {
  const { token, user } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [search, setSearch] = useState('');

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const authHeaders = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/users`, { headers: authHeaders });
      const data = await res.json();
      if (res.ok) setUsers(data);
    } catch {
      showToast('Failed to load users.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (u) => {
    setEditId(u._id);
    setForm({ username: u.username, password: '', displayName: u.displayName || '', role: u.role });
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditId(null); setForm(EMPTY_FORM); };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.password) delete payload.password;
      const url = editId
        ? `${API_BASE}/api/auth/users/${editId}`
        : `${API_BASE}/api/auth/users`;
      const method = editId ? 'PUT' : 'POST';
      const res = await fetch(url, { method, headers: authHeaders, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Save failed');
      showToast(editId ? 'User updated successfully.' : 'User created successfully.');
      closeModal();
      fetchUsers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      const res = await fetch(`${API_BASE}/api/auth/users/${u._id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      showToast(`User ${!u.isActive ? 'activated' : 'deactivated'}.`);
      fetchUsers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const confirmDelete = (u) => setDeleteTarget(u);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(`${API_BASE}/api/auth/users/${deleteTarget._id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      showToast('User deleted.');
      setDeleteTarget(null);
      fetchUsers();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const filtered = users.filter(
    (u) =>
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      (u.displayName || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="admin-page">
      {/* Toast */}
      {toast && (
        <div className={`admin-toast admin-toast--${toast.type}`} role="alert">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {toast.type === 'success'
              ? <><polyline points="20 6 9 17 4 12"/></>
              : <><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></>
            }
          </svg>
          {toast.msg}
        </div>
      )}

      {/* Header */}
      <div className="admin-header">
        <div className="admin-header-left">
          <div className="admin-header-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
              <circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
          </div>
          <div>
            <h1 className="admin-page-title">User Management</h1>
            <p className="admin-page-sub">Create and manage system accounts</p>
          </div>
        </div>
        <button id="admin-create-user-btn" className="admin-create-btn" onClick={openCreate}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          Create Account
        </button>
      </div>

      {/* Stats bar */}
      <div className="admin-stats-row">
        <div className="admin-stat-card">
          <span className="admin-stat-val">{users.length}</span>
          <span className="admin-stat-label">Total Accounts</span>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-val" style={{ color: '#3b82f6' }}>
            {users.filter((u) => u.role === 'admin').length}
          </span>
          <span className="admin-stat-label">Admins</span>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-val" style={{ color: '#10b981' }}>
            {users.filter((u) => u.isActive).length}
          </span>
          <span className="admin-stat-label">Active</span>
        </div>
        <div className="admin-stat-card">
          <span className="admin-stat-val" style={{ color: '#ef4444' }}>
            {users.filter((u) => !u.isActive).length}
          </span>
          <span className="admin-stat-label">Inactive</span>
        </div>
      </div>

      {/* Search */}
      <div className="admin-search-wrap">
        <svg className="admin-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          id="admin-search-input"
          className="admin-search"
          placeholder="Search by username or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Table */}
      <div className="admin-table-card">
        {loading ? (
          <div className="admin-loading">
            <span className="login-spinner" style={{ width: 28, height: 28, borderWidth: 3 }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="admin-empty">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ opacity: 0.3 }}>
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
            </svg>
            <p>{search ? 'No users match your search.' : 'No users yet. Create the first account.'}</p>
          </div>
        ) : (
          <table className="admin-table">
            <thead>
              <tr>
                <th className="admin-th-photo" aria-label="Profile photo" />
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u._id} className={!u.isActive ? 'admin-row--inactive' : ''}>
                  <td>
                    <div
                      className="admin-user-cell"
                      title={`${u.displayName || u.username} (@${u.username})`}
                    >
                      <ProfileAvatar
                        avatarUrl={u.avatarUrl}
                        name={u.displayName || u.username}
                        role={u.role}
                        className="admin-table-avatar"
                      />
                    </div>
                  </td>
                  <td>
                    <span className={`admin-role-badge admin-role-badge--${u.role}`}>
                      {u.role === 'admin' ? '⚡ Admin' : '👤 User'}
                    </span>
                  </td>
                  <td>
                    <button
                      className={`admin-status-toggle ${u.isActive ? 'admin-status-toggle--active' : 'admin-status-toggle--inactive'}`}
                      onClick={() => handleToggleActive(u)}
                      disabled={u._id === user?.id}
                      title={u._id === user?.id ? "You cannot deactivate your own account" : (u.isActive ? 'Click to deactivate' : 'Click to activate')}
                    >
                      <span className="admin-status-dot" />
                      {u.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="admin-date-cell">
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                  </td>
                  <td>
                    <div className="admin-actions">
                      <button
                        className="admin-action-btn admin-action-btn--edit"
                        onClick={() => openEdit(u)}
                        title="Edit user"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                        Edit
                      </button>
                      <button
                        className="admin-action-btn admin-action-btn--delete"
                        onClick={() => confirmDelete(u)}
                        disabled={u._id === user?.id}
                        title={u._id === user?.id ? "You cannot delete your own account" : "Delete user"}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                        </svg>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && closeModal()}>
          <div className="admin-modal" role="dialog" aria-modal="true" aria-label={editId ? 'Edit user' : 'Create user'}>
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">
                {editId ? '✏️ Edit Account' : '➕ Create Account'}
              </h2>
              <button className="admin-modal-close" onClick={closeModal} aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <form className="admin-modal-form" onSubmit={handleSave} id="admin-user-form">
              <div className="admin-modal-grid">
                <div className="form-group">
                  <label className="form-label" htmlFor="modal-username">Username *</label>
                  <input
                    id="modal-username"
                    className="form-input"
                    placeholder="e.g. john_doe"
                    value={form.username}
                    onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                    required
                    disabled={!!editId}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="modal-displayname">Display Name</label>
                  <input
                    id="modal-displayname"
                    className="form-input"
                    placeholder="e.g. John Doe"
                    value={form.displayName}
                    onChange={(e) => setForm((f) => ({ ...f, displayName: e.target.value }))}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="modal-password">
                    Password {editId && <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>(leave blank to keep)</span>}
                  </label>
                  <input
                    id="modal-password"
                    className="form-input"
                    type="password"
                    placeholder={editId ? '••••••••' : 'Min. 6 characters'}
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                    required={!editId}
                    minLength={form.password ? 6 : undefined}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="modal-role">Role</label>
                  <select
                    id="modal-role"
                    className="form-select"
                    value={form.role}
                    onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                    disabled={editId === user?.id}
                    title={editId === user?.id ? "You cannot change your own role here" : "Select role"}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>
              <div className="admin-modal-footer">
                <button type="button" className="admin-modal-cancel" onClick={closeModal}>Cancel</button>
                <button type="submit" className="admin-modal-save" disabled={saving} id="admin-modal-save-btn">
                  {saving ? <><span className="login-spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Saving…</> : (editId ? 'Save Changes' : 'Create Account')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div className="admin-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setDeleteTarget(null)}>
          <div className="admin-modal admin-modal--sm" role="dialog" aria-modal="true">
            <div className="admin-modal-header">
              <h2 className="admin-modal-title">🗑️ Delete Account</h2>
              <button className="admin-modal-close" onClick={() => setDeleteTarget(null)} aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
            <p className="admin-confirm-msg">
              Are you sure you want to permanently delete <strong>@{deleteTarget.username}</strong>? This action cannot be undone.
            </p>
            <div className="admin-modal-footer">
              <button className="admin-modal-cancel" onClick={() => setDeleteTarget(null)}>Cancel</button>
              <button className="admin-modal-delete" onClick={handleDelete} id="admin-confirm-delete-btn">Delete Account</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
