import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { resolveAvatarSrc } from '../utils/resolveAvatarSrc';

function applyUserToForm(u, setDisplayName, setAvatarUrl) {
  if (!u) return;
  setDisplayName(u.displayName || u.username || '');
  setAvatarUrl(u.avatarUrl || '');
}

export default function ProfileModal({ open, onClose, user, onSave, onRefresh }) {
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setError('');
    setSuccess('');
    applyUserToForm(user, setDisplayName, setAvatarUrl);

    if (!onRefresh) return undefined;
    let cancelled = false;
    setLoading(true);
    onRefresh()
      .then((fresh) => {
        if (!cancelled && fresh) applyUserToForm(fresh, setDisplayName, setAvatarUrl);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // Only re-sync when the modal opens; avoid resetting a new upload while editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onRefresh]);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const handleAvatarUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, etc.).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be smaller than 5 MB.');
      return;
    }

    setError('');
    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Upload failed');
      setAvatarUrl(data.imageUrl);
    } catch (err) {
      setError(err.message || 'Failed to upload image.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const avatarPreviewSrc = resolveAvatarSrc(avatarUrl);

  const onDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleAvatarUpload(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setError('Display name is required.');
      return;
    }

    setSaving(true);
    setSuccess('');
    try {
      await onSave({ displayName: trimmedName, avatarUrl: avatarUrl || '' });
      setSuccess('Profile saved successfully.');
      setTimeout(() => onClose(), 600);
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <ProfileModalOverlay onClose={onClose}>
      <div
        className="profile-modal-panel profile-modal-panel--compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="profile-modal-header">
          <div>
            <h2 className="profile-modal-title" id="profile-modal-title">My Profile</h2>
            <p className="profile-modal-sub">Change your name and profile photo</p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="profile-modal-hero profile-modal-hero--image-only">
          <div
            className={`profile-avatar-drop ${dragActive ? 'active' : ''} ${avatarUrl ? 'has-image' : ''}`}
            onDragEnter={onDrag}
            onDragLeave={onDrag}
            onDragOver={onDrag}
            onDrop={onDrop}
            onClick={() => document.getElementById('profile-avatar-file')?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                document.getElementById('profile-avatar-file')?.click();
              }
            }}
            aria-label={avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
            title={avatarUrl ? 'Click or drag to change photo' : 'Click or drag to add photo'}
          >
            <input
              id="profile-avatar-file"
              type="file"
              accept="image/*"
              className="profile-avatar-file-input"
              onChange={(e) => {
                handleAvatarUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
              disabled={uploadingAvatar || saving}
            />

            {uploadingAvatar ? (
              <div className="profile-avatar-drop-loading">
                <span className="login-spinner" />
              </div>
            ) : avatarPreviewSrc ? (
              <>
                <img
                  key={avatarPreviewSrc}
                  src={avatarPreviewSrc}
                  alt=""
                  className="profile-avatar-drop-img"
                />
                <span className="profile-avatar-change-overlay" aria-hidden="true">
                  Change photo
                </span>
              </>
            ) : null}

            {avatarUrl && !uploadingAvatar && (
              <button
                type="button"
                className="profile-avatar-remove"
                title="Remove photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setAvatarUrl('');
                }}
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <form className="profile-modal-form" onSubmit={handleSubmit} id="profile-form">
          {loading && (
            <p className="profile-field-hint" style={{ margin: 0 }}>Loading profile…</p>
          )}
          {error && (
            <div className="login-error profile-modal-error" role="alert">
              {error}
            </div>
          )}
          {success && (
            <div className="profile-modal-success" role="status">
              {success}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="profile-display-name">Display name</label>
            <input
              id="profile-display-name"
              type="text"
              className="form-input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              maxLength={80}
              autoComplete="name"
              required
              disabled={loading || saving}
            />
          </div>

          <div className="profile-modal-actions">
            <button type="button" className="btn-cancel" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="login-btn profile-save-btn" disabled={saving || loading || uploadingAvatar}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </ProfileModalOverlay>,
    document.body,
  );
}

function ProfileModalOverlay({ onClose, children }) {
  return (
    <div
      className="confirm-overlay profile-modal-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      {children}
    </div>
  );
}
