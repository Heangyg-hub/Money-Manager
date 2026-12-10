import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { resolveAvatarSrc } from '../utils/resolveAvatarSrc';
import {
  compressImageForUpload,
  MAX_AVATAR_INPUT_BYTES,
  MAX_AVATAR_INPUT_MB,
} from '../utils/compressImage';
import { KHMER_EMBLEMS, THEMES, THEME_BY_ID } from '../constants/themes';
import { useTheme } from '../context/ThemeContext';
import { LANGUAGE_OPTIONS, useLanguage } from '../context/LanguageContext';
import { useSecurity } from '../context/SecurityContext';
import { playThemeChime } from '../utils/xmasSounds';
import PasscodeLockScreen from './PasscodeLockScreen';
import AboutSystemModal from './AboutSystemModal';

function applyUserToForm(u, setDisplayName, setPhoneNumber, setAvatarUrl) {
  if (!u) return;
  setDisplayName(u.displayName || u.username || '');
  setPhoneNumber(u.phoneNumber || '');
  setAvatarUrl(u.avatarUrl || '');
}

export default function ProfileModal({
  open,
  onClose,
  user,
  onSave,
  onRefresh,
  renderSettings,
  onLogout,
  onResetAccount,
  inline = false,
  budgetSummary = null,
  shakeAction = 'none',
  shakeOptions = [],
  onChangeShakeAction,
  onTestShakeAction,
  motionPermission = 'granted',
  paySound = null,
  paySoundVoiceOptions = [],
  khmerVoiceAvailable = false,
  onTogglePaySound,
  onTogglePaySoundQr,
  onChangePaySoundVoice,
  onTestPaySound,
}) {
  const {
    theme,
    setTheme,
    downloadedThemes,
    markThemeDownloaded,
    snowEnabled,
    setSnowEnabled,
    soundEnabled,
    setSoundEnabled,
    musicEnabled,
    setMusicEnabled,
  } = useTheme();
  const { lang, setLang, t } = useLanguage();
  const [displayName, setDisplayName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [editingPhone, setEditingPhone] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [shakeOpen, setShakeOpen] = useState(false);
  const [paySoundVoiceOpen, setPaySoundVoiceOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [passcodeMode, setPasscodeMode] = useState(null);
  const [securityNotice, setSecurityNotice] = useState('');
  const [soonNotice, setSoonNotice] = useState('');
  const {
    enabled: securityEnabled,
    biometricsEnabled,
    biometricsSupported,
    deviceId,
    enableBiometrics,
    disableBiometrics,
  } = useSecurity();
  const [downloadingTheme, setDownloadingTheme] = useState(null);
  const [convertingTheme, setConvertingTheme] = useState(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resetProgress, setResetProgress] = useState(null);
  const themeTimersRef = useRef([]);
  const resetTimersRef = useRef([]);

  const clearThemeTimers = () => {
    themeTimersRef.current.forEach((id) => clearTimeout(id));
    themeTimersRef.current = [];
  };

  const clearResetTimers = () => {
    resetTimersRef.current.forEach((id) => clearTimeout(id));
    resetTimersRef.current = [];
  };

  useEffect(
    () => () => {
      clearThemeTimers();
      clearResetTimers();
    },
    [],
  );

  const startResetAccount = async () => {
    if (typeof onResetAccount !== 'function' || resetProgress) return;
    clearResetTimers();
    setResetConfirmOpen(false);
    setError('');
    setResetProgress({
      progress: 14,
      stage: 'Preparing account reset…',
      done: false,
    });

    const wait = (ms) =>
      new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        resetTimersRef.current.push(id);
      });

    try {
      await wait(260);
      setResetProgress({
        progress: 38,
        stage: 'Clearing expenses & transactions…',
        done: false,
      });

      await onResetAccount();

      setResetProgress({
        progress: 68,
        stage: 'Resetting wallets, goals & history…',
        done: false,
      });
      await wait(340);

      setResetProgress({
        progress: 90,
        stage: 'Finishing fresh workspace…',
        done: false,
      });
      await wait(340);

      setResetProgress({
        progress: 100,
        stage: 'Account reset complete!',
        done: true,
      });
      await wait(600);

      try {
        localStorage.setItem('activeView', 'dashboard');
      } catch {
        // ignore storage errors
      }
      if (typeof onLogout === 'function') {
        onLogout();
      }
      window.location.replace('/login');
    } catch (err) {
      clearResetTimers();
      setResetProgress(null);
      setError(err?.message || 'Failed to reset account. Please try again.');
    }
  };

  useEffect(() => {
    if (!success) return undefined;
    const id = setTimeout(() => setSuccess(''), 2500);
    return () => clearTimeout(id);
  }, [success]);

  const startConvertTheme = (targetId) => {
    const meta = THEME_BY_ID[targetId];
    if (!meta || targetId === theme) return;
    clearThemeTimers();
    setSoonNotice('');
    setConvertingTheme({
      id: targetId,
      name: meta.name,
      variant: meta.variant,
      progress: 14,
      stage: 'Preparing theme palette…',
    });

    themeTimersRef.current.push(
      setTimeout(() => {
        setConvertingTheme((prev) =>
          prev ? { ...prev, progress: 48, stage: 'Converting interface styles…' } : null,
        );
      }, 240),
      setTimeout(() => {
        setTheme(targetId);
        setConvertingTheme((prev) =>
          prev ? { ...prev, progress: 82, stage: `Applying ${meta.name} theme…` } : null,
        );
      }, 540),
      setTimeout(() => {
        if (targetId === 'christmas' && soundEnabled) {
          playThemeChime();
        }
        setConvertingTheme((prev) =>
          prev ? { ...prev, progress: 100, stage: 'Theme applied!' } : null,
        );
      }, 860),
      setTimeout(() => {
        setConvertingTheme(null);
      }, 1120),
    );
  };

  const handleSelectTheme = (targetTheme) => {
    if (!targetTheme || targetTheme.status !== 'active') {
      setSoonNotice(`${targetTheme?.name || 'Theme'} is coming soon.`);
      return;
    }
    if (downloadingTheme || convertingTheme) return;

    if (!downloadedThemes.includes(targetTheme.id)) {
      clearThemeTimers();
      setSoonNotice('');
      setDownloadingTheme({ id: targetTheme.id, progress: 10 });
      const steps = [
        [220, 32],
        [480, 61],
        [760, 86],
        [1040, 100],
      ];
      steps.forEach(([delay, pct]) => {
        themeTimersRef.current.push(
          setTimeout(() => {
            setDownloadingTheme((prev) => (prev ? { ...prev, progress: pct } : null));
          }, delay),
        );
      });
      themeTimersRef.current.push(
        setTimeout(() => {
          markThemeDownloaded(targetTheme.id);
          setDownloadingTheme(null);
          startConvertTheme(targetTheme.id);
        }, 1220),
      );
      return;
    }

    if (targetTheme.id !== theme) {
      startConvertTheme(targetTheme.id);
    }
  };

  useEffect(() => {
    if (!open && !inline) return undefined;
    setError('');
    setSuccess('');
    applyUserToForm(user, setDisplayName, setPhoneNumber, setAvatarUrl);

    if (!onRefresh) return undefined;
    let cancelled = false;
    setLoading(true);
    onRefresh()
      .then((fresh) => {
        if (!cancelled && fresh) applyUserToForm(fresh, setDisplayName, setPhoneNumber, setAvatarUrl);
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
  }, [open, inline, onRefresh]);

  useEffect(() => {
    if (!open || inline) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open, inline]);

  if (!open && !inline) return null;

  const handleAvatarUpload = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (JPG, PNG, etc.).');
      return;
    }
    if (file.size > MAX_AVATAR_INPUT_BYTES) {
      setError(`Image must be smaller than ${MAX_AVATAR_INPUT_MB} MB.`);
      return;
    }

    setError('');
    setUploadingAvatar(true);
    const uploadFile = await compressImageForUpload(file);
    const formData = new FormData();
    formData.append('image', uploadFile);

    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const contentType = res.headers.get('content-type') || '';
      const data = contentType.includes('application/json') ? await res.json() : null;
      if (!res.ok) throw new Error(data?.message || `Upload failed (${res.status})`);
      if (!data?.imageUrl) throw new Error('Invalid upload response from server.');
      setAvatarUrl(data.imageUrl);
      if (inline && onSave) {
        const trimmedName = (displayName || user?.displayName || user?.username || '').trim();
        await onSave({ displayName: trimmedName || 'User', avatarUrl: data.imageUrl });
        setSuccess('Profile photo updated.');
      }
    } catch (err) {
      setError(err.message || 'Failed to upload image.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const avatarPreviewSrc = resolveAvatarSrc(avatarUrl);
  const avatarInitial = (displayName || user?.username || 'U').trim().charAt(0).toUpperCase();
  const roleLabel = user?.role === 'admin' ? 'Administrator' : 'Personal Account';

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
      await onSave({
        displayName: trimmedName,
        phoneNumber: phoneNumber.trim(),
        avatarUrl: avatarUrl || '',
      });
      setSuccess('Profile saved successfully.');
      setEditingName(false);
      setEditingPhone(false);
      if (!inline && onClose) {
        setTimeout(() => onClose(), 600);
      }
    } catch (err) {
      setError(err.message || 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div
      className={inline ? 'profile-inline-page' : 'profile-modal-panel profile-modal-panel--compact'}
      role={inline ? undefined : 'dialog'}
      aria-modal={inline ? undefined : 'true'}
      aria-labelledby="profile-modal-title"
      onClick={inline ? undefined : (e) => e.stopPropagation()}
    >
      {!inline && (
        <div className="profile-modal-header">
          <div>
            <h2 className="profile-modal-title" id="profile-modal-title">My Profile</h2>
            <p className="profile-modal-sub">Change your name and profile photo</p>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
      )}

        <div className={inline ? 'profile-card-group profile-hero-card profile-hero-card--stacked' : 'profile-modal-hero profile-modal-hero--image-only'}>
          <div className={inline ? 'profile-hero-top-row' : undefined}>
            <div
              className={`profile-avatar-drop ${inline ? 'profile-avatar-drop--circle' : ''} ${dragActive ? 'active' : ''} ${avatarUrl ? 'has-image' : ''}`}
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
                  {!inline && (
                    <span className="profile-avatar-change-overlay" aria-hidden="true">
                      Change photo
                    </span>
                  )}
                </>
              ) : inline ? (
                <span className="profile-avatar-initial">{avatarInitial}</span>
              ) : null}

              {inline && !uploadingAvatar && (
                <span className="profile-avatar-cam-badge" aria-hidden="true">📷</span>
              )}

              {avatarUrl && !uploadingAvatar && (
                <button
                  type="button"
                  className="profile-avatar-remove"
                  title="Remove photo"
                  onClick={async (e) => {
                    e.stopPropagation();
                    setAvatarUrl('');
                    if (inline && onSave) {
                      try {
                        const trimmedName = (displayName || user?.displayName || user?.username || '').trim();
                        await onSave({ displayName: trimmedName || 'User', avatarUrl: '' });
                        setSuccess('Profile photo removed.');
                      } catch (err) {
                        setError(err.message || 'Could not remove photo.');
                      }
                    }
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {inline && (
              <div className="profile-hero-meta">
                <div className="profile-hero-name">{displayName || user?.username || 'User'}</div>
                <div className="profile-hero-role">{roleLabel}</div>
              </div>
            )}
          </div>

          {inline && budgetSummary && (
            <div className="profile-hero-spending">
              <div className="profile-hero-spending-top">
                <span>{budgetSummary.periodLabel} spending</span>
                <strong>{budgetSummary.usedPct}% used</strong>
              </div>
              <div className="profile-hero-progress-track">
                <div
                  className="profile-hero-progress-fill"
                  style={{ width: `${Math.min(100, Math.max(0, budgetSummary.usedPct))}%` }}
                />
              </div>
              <div className="profile-hero-spending-sub">{budgetSummary.remainingText}</div>
            </div>
          )}
        </div>

        {inline ? (
          <>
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

            <div className="profile-group-block">
              <div className="profile-group-label">{t('secAccount')}</div>
              <div className="profile-list-card">
                <button
                  type="button"
                  className="profile-list-row"
                  onClick={() => setEditingName((v) => !v)}
                >
                  <span className="profile-list-row-left">
                    <span className="profile-list-icon">👤</span>
                    <span>{t('displayName')}</span>
                  </span>
                  <span className="profile-list-row-right">
                    <span className="profile-list-val">{displayName || user?.username || 'User'}</span>
                    <span className="profile-list-chevron">{editingName ? '⌄' : '›'}</span>
                  </span>
                </button>

                {editingName && (
                  <form className="profile-inline-edit-row" onSubmit={handleSubmit} id="profile-form">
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
                    <button
                      type="submit"
                      className="login-btn profile-inline-save-btn"
                      disabled={saving || loading || uploadingAvatar}
                    >
                      {saving ? '…' : 'Save'}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  className="profile-list-row"
                  onClick={() => setEditingPhone((v) => !v)}
                >
                  <span className="profile-list-row-left">
                    <span className="profile-list-icon">📱</span>
                    <span>{t('mobileNumber')}</span>
                  </span>
                  <span className="profile-list-row-right">
                    <span className="profile-list-val">{phoneNumber || t('notSet')}</span>
                    <span className="profile-list-chevron">{editingPhone ? '⌄' : '›'}</span>
                  </span>
                </button>

                {editingPhone && (
                  <form className="profile-inline-edit-row" onSubmit={handleSubmit}>
                    <input
                      id="profile-phone-number"
                      type="tel"
                      className="form-input"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="e.g. 012 345 678"
                      maxLength={20}
                      autoComplete="tel"
                      disabled={loading || saving}
                    />
                    <button
                      type="submit"
                      className="login-btn profile-inline-save-btn"
                      disabled={saving || loading || uploadingAvatar}
                    >
                      {saving ? '…' : 'Save'}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {typeof renderSettings === 'function' && (
              <div className="profile-group-block">
                <div className="profile-group-label">{t('secBudget')}</div>
                <div className="profile-list-card">
                  {renderSettings({ closeModal: onClose })}
                </div>
              </div>
            )}

            <div className="profile-group-block">
              <div className="profile-group-label">{t('secAppearance')}</div>
              <div className="profile-list-card">
                <button
                  type="button"
                  className="profile-list-row"
                  onClick={() => {
                    setSoonNotice('');
                    setAppearanceOpen(true);
                  }}
                >
                  <span className="profile-theme-left">
                    <span aria-hidden="true">🎨</span>
                    <span>{t('themes')}</span>
                  </span>
                  <span className="profile-list-row-value">
                    <span>{THEME_BY_ID[theme]?.name || 'Default'}</span>
                    <span className="profile-list-chevron">›</span>
                  </span>
                </button>

                <button
                  type="button"
                  className="profile-list-row"
                  onClick={() => setLanguageOpen(true)}
                >
                  <span className="profile-theme-left">
                    <span aria-hidden="true">🌐</span>
                    <span>{t('language')}</span>
                  </span>
                  <span className="profile-list-row-value">
                    <span>{LANGUAGE_OPTIONS.find((l) => l.id === lang)?.shortLabel || 'English'}</span>
                    <span className="profile-list-chevron">›</span>
                  </span>
                </button>
              </div>
            </div>

            <div className="profile-group-block">
              <div className="profile-group-label">{t('secSecurity')}</div>
              <div className="profile-list-card">
                <button
                  type="button"
                  className="profile-list-row profile-sec-row"
                  onClick={() => {
                    setSecurityNotice('');
                    setSecurityOpen(true);
                  }}
                >
                  <span className="profile-sec-left">
                    <span className="profile-sec-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                    </span>
                    <span className="profile-sec-meta">
                      <span className="profile-sec-title">{t('passcodeBiometrics')}</span>
                      <span className={`profile-sec-sub${securityEnabled ? ' is-enabled' : ''}`}>
                        {securityEnabled
                          ? biometricsEnabled
                            ? `${t('enabled')} · Biometrics`
                            : t('enabled')
                          : t('disabled')}
                      </span>
                    </span>
                  </span>
                  <span className="profile-list-chevron">›</span>
                </button>
              </div>
            </div>

            {typeof onChangeShakeAction === 'function' && shakeOptions.length > 0 && (
              <div className="profile-group-block">
                <div className="profile-group-label">{t('secShakeAction')}</div>
                <div className="profile-list-card">
                  <button
                    type="button"
                    className="profile-list-row profile-sec-row"
                    onClick={() => setShakeOpen(true)}
                  >
                    <span className="profile-sec-left">
                      <span className="shake-row-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="7" y="4" width="10" height="16" rx="2" transform="rotate(-12 12 12)" />
                          <path d="M4 9c-.8 1.5-.8 3.5 0 5" />
                          <path d="M20 10c.8 1.5.8 3.5 0 5" />
                        </svg>
                      </span>
                      <span className="profile-sec-meta">
                        <span className="profile-sec-title">{t('shakeAction')}</span>
                        <span className="profile-sec-sub">
                          {t('shakeActionSub')}
                        </span>
                      </span>
                    </span>
                    <span className="profile-list-row-value">
                      <span>{shakeOptions.find((o) => o.id === shakeAction)?.label || 'None'}</span>
                      <span className="profile-list-chevron">›</span>
                    </span>
                  </button>
                </div>
              </div>
            )}

            {paySound && typeof onTogglePaySound === 'function' && (
              <div className="profile-group-block">
                <div className="profile-group-label paysound-label-row">
                  <span>{t('secPaySound')}</span>
                  <span className="paysound-beta-badge">Beta</span>
                </div>
                <div className="profile-list-card paysound-card">
                  <div className="paysound-info-banner">
                    <span className="paysound-info-icon" aria-hidden="true">i</span>
                    <span>{t('paySoundBanner')}</span>
                  </div>

                  <div className="profile-list-row profile-list-row--static profile-sec-row">
                    <span className="profile-sec-left">
                      <span className="paysound-icon-plain" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 18v3" />
                          <path d="M8 21h8" />
                          <rect x="9" y="3" width="6" height="11" rx="3" />
                          <path d="M5 10a7 7 0 0 0 14 0" />
                        </svg>
                      </span>
                      <span className="profile-sec-meta">
                        <span className="profile-sec-title">{t('enablePaySound')}</span>
                        <span className="profile-sec-sub">{t('enablePaySoundSub')}</span>
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(paySound.enabled)}
                      aria-label="Enable PaySound"
                      className={`appearance-snow-switch paysound-switch ${paySound.enabled ? 'is-on' : ''}`}
                      onClick={onTogglePaySound}
                    >
                      <span className="appearance-snow-knob" />
                    </button>
                  </div>

                  <div
                    className={`profile-list-row profile-list-row--static profile-sec-row ${
                      !paySound.enabled ? 'paysound-row-disabled' : ''
                    }`}
                  >
                    <span className="profile-sec-left">
                      <span className="paysound-icon-plain" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="6" y="3" width="12" height="18" rx="2.5" />
                          <circle cx="12" cy="17" r="0.9" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="profile-sec-meta">
                        <span className="profile-sec-title">{t('paySoundQr')}</span>
                        <span className="profile-sec-sub">{t('paySoundQrSub')}</span>
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(paySound.qrEnabled)}
                      aria-label="PaySound for MMKHQR"
                      disabled={!paySound.enabled}
                      className={`appearance-snow-switch paysound-switch ${paySound.qrEnabled ? 'is-on' : ''}`}
                      onClick={onTogglePaySoundQr}
                    >
                      <span className="appearance-snow-knob" />
                    </button>
                  </div>

                  {paySoundVoiceOptions.length > 0 && (
                    <button
                      type="button"
                      className={`profile-list-row profile-sec-row ${
                        !paySound.enabled ? 'paysound-row-disabled' : ''
                      }`}
                      disabled={!paySound.enabled}
                      onClick={() => setPaySoundVoiceOpen(true)}
                    >
                      <span className="profile-sec-left">
                        <span className="paysound-icon-plain" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 5L6 9H3v6h3l5 4V5z" />
                            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                            <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
                          </svg>
                        </span>
                        <span className="profile-sec-meta">
                          <span className="profile-sec-title">{t('voiceType')}</span>
                          <span className="profile-sec-sub">{t('voiceTypeSub')}</span>
                        </span>
                      </span>
                      <span className="profile-list-row-value">
                        <span>
                          {paySoundVoiceOptions.find((v) => v.id === paySound.voiceType)?.label ||
                            'Bopha (Female · ស្រីមុំ)'}
                        </span>
                        <span className="profile-list-chevron">›</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {(typeof onResetAccount === 'function' || typeof onLogout === 'function') && (
              <div className="profile-logout-section">
                {typeof onResetAccount === 'function' && (
                  <button
                    type="button"
                    className="profile-reset-btn"
                    onClick={() => setResetConfirmOpen(true)}
                    disabled={Boolean(resetProgress)}
                    id="btn-profile-reset-account"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                    <span>Reset Account</span>
                  </button>
                )}
                {typeof onLogout === 'function' && (
                  <>
                    <button
                      type="button"
                      className="profile-logout-btn"
                      onClick={() => {
                        if (onClose) onClose();
                        onLogout();
                      }}
                    >
                      {t('logout')}
                    </button>
                    <div className="profile-version-wrap">
                      <button
                        type="button"
                        className="profile-dev-card-btn"
                        onClick={() => setAboutOpen(true)}
                      >
                        <span className="profile-dev-card-left">
                          <span className="profile-dev-pill-icon" aria-hidden="true">i</span>
                          <span className="profile-dev-card-text">
                            <span className="profile-dev-card-title">DEVELOPED BY YOUNG SENGHEANG ©2026</span>
                            <span className="profile-dev-card-sub">{t('aboutCardSub')}</span>
                          </span>
                        </span>
                        <span className="profile-dev-card-right">
                          <span className="profile-version-badge">v1.0.0</span>
                          <span className="profile-list-chevron" aria-hidden="true">›</span>
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <>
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

              <div className="form-group">
                <label className="form-label" htmlFor="profile-phone-modal">Mobile number</label>
                <input
                  id="profile-phone-modal"
                  type="tel"
                  className="form-input"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="e.g. 012 345 678"
                  maxLength={20}
                  autoComplete="tel"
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

            {typeof renderSettings === 'function' && (
              <div className="profile-settings-section">
                <div className="profile-settings-divider" />
                <div className="profile-settings-heading">Budget &amp; Salary Settings</div>
                {renderSettings({ closeModal: onClose })}
              </div>
            )}

            {paySound && typeof onTogglePaySound === 'function' && (
              <div className="profile-group-block">
                <div className="profile-group-label paysound-label-row">
                  <span>PAY-SOUND</span>
                  <span className="paysound-beta-badge">Beta</span>
                </div>
                <div className="profile-list-card paysound-card">
                  <div className="paysound-info-banner">
                    <span className="paysound-info-icon" aria-hidden="true">i</span>
                    <span>
                      PaySound will be disabled when your phone is on{' '}
                      <strong>Do Not Disturb</strong> or <strong>Power Saving Mode</strong>.
                    </span>
                  </div>

                  <div className="profile-list-row profile-list-row--static profile-sec-row">
                    <span className="profile-sec-left">
                      <span className="paysound-icon-plain" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 18v3" />
                          <path d="M8 21h8" />
                          <rect x="9" y="3" width="6" height="11" rx="3" />
                          <path d="M5 10a7 7 0 0 0 14 0" />
                        </svg>
                      </span>
                      <span className="profile-sec-meta">
                        <span className="profile-sec-title">Enable PaySound</span>
                        <span className="profile-sec-sub">
                          Stay informed about received payments with instant voice alerts.
                        </span>
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(paySound.enabled)}
                      aria-label="Enable PaySound"
                      className={`appearance-snow-switch paysound-switch ${paySound.enabled ? 'is-on' : ''}`}
                      onClick={onTogglePaySound}
                    >
                      <span className="appearance-snow-knob" />
                    </button>
                  </div>

                  <div
                    className={`profile-list-row profile-list-row--static profile-sec-row ${
                      !paySound.enabled ? 'paysound-row-disabled' : ''
                    }`}
                  >
                    <span className="profile-sec-left">
                      <span className="paysound-icon-plain" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <rect x="6" y="3" width="12" height="18" rx="2.5" />
                          <circle cx="12" cy="17" r="0.9" fill="currentColor" />
                        </svg>
                      </span>
                      <span className="profile-sec-meta">
                        <span className="profile-sec-title">PaySound for MMKHQR</span>
                        <span className="profile-sec-sub">
                          Get voice notifications for incoming transactions to your accounts linked with MMKHQR.
                        </span>
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(paySound.qrEnabled)}
                      aria-label="PaySound for MMKHQR"
                      disabled={!paySound.enabled}
                      className={`appearance-snow-switch paysound-switch ${paySound.qrEnabled ? 'is-on' : ''}`}
                      onClick={onTogglePaySoundQr}
                    >
                      <span className="appearance-snow-knob" />
                    </button>
                  </div>

                  {paySoundVoiceOptions.length > 0 && (
                    <button
                      type="button"
                      className={`profile-list-row profile-sec-row ${
                        !paySound.enabled ? 'paysound-row-disabled' : ''
                      }`}
                      disabled={!paySound.enabled}
                      onClick={() => setPaySoundVoiceOpen(true)}
                    >
                      <span className="profile-sec-left">
                        <span className="paysound-icon-plain" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M11 5L6 9H3v6h3l5 4V5z" />
                            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                            <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
                          </svg>
                        </span>
                        <span className="profile-sec-meta">
                          <span className="profile-sec-title">Voice Type</span>
                          <span className="profile-sec-sub">Select the voice type.</span>
                        </span>
                      </span>
                      <span className="profile-list-row-value">
                        <span>
                          {paySoundVoiceOptions.find((v) => v.id === paySound.voiceType)?.label ||
                            'Bopha (Female · ស្រីមុំ)'}
                        </span>
                        <span className="profile-list-chevron">›</span>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {(typeof onResetAccount === 'function' || typeof onLogout === 'function') && (
              <div className="profile-logout-section">
                {typeof onResetAccount === 'function' && (
                  <button
                    type="button"
                    className="profile-reset-btn"
                    onClick={() => setResetConfirmOpen(true)}
                    disabled={Boolean(resetProgress)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                    </svg>
                    <span>Reset Account</span>
                  </button>
                )}
                {typeof onLogout === 'function' && (
                  <button
                    type="button"
                    className="profile-logout-btn"
                    onClick={() => {
                      if (onClose) onClose();
                      onLogout();
                    }}
                  >
                    Logout
                  </button>
                )}
              </div>
            )}
          </>
        )}
    </div>
  );

  if (inline) {
    return (
      <>
        {content}
        {appearanceOpen &&
          createPortal(
            <AppearanceSheet
              onClose={() => setAppearanceOpen(false)}
              activeTheme={theme}
              downloadedThemes={downloadedThemes}
              downloadingTheme={downloadingTheme}
              isConverting={Boolean(convertingTheme)}
              onSelectTheme={handleSelectTheme}
              snowEnabled={snowEnabled}
              onToggleSnow={() => setSnowEnabled((prev) => !prev)}
              soundEnabled={soundEnabled}
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              musicEnabled={musicEnabled}
              onToggleMusic={() => setMusicEnabled((prev) => !prev)}
              soonNotice={soonNotice}
              onSelectSoon={(label) => setSoonNotice(`${label} is coming soon.`)}
            />,
            document.body,
          )}
        {convertingTheme &&
          createPortal(<ThemeConvertOverlay convertingTheme={convertingTheme} />, document.body)}
        {securityOpen &&
          createPortal(
            <SecuritySheet
              onClose={() => setSecurityOpen(false)}
              securityEnabled={securityEnabled}
              biometricsEnabled={biometricsEnabled}
              biometricsSupported={biometricsSupported}
              deviceId={deviceId}
              notice={securityNotice}
              onTogglePasscode={() => {
                setSecurityNotice('');
                setPasscodeMode(securityEnabled ? 'disable' : 'create');
              }}
              onChangePasscode={() => {
                setSecurityNotice('');
                setPasscodeMode('change');
              }}
              onToggleBiometrics={async () => {
                setSecurityNotice('');
                if (biometricsEnabled) {
                  disableBiometrics();
                  setSecurityNotice('Biometrics disabled.');
                  return;
                }
                try {
                  await enableBiometrics(user?.displayName || user?.username || 'Money Manager');
                  setSecurityNotice('Biometrics enabled for this device.');
                } catch (err) {
                  setSecurityNotice(err?.message || 'Could not enable biometrics.');
                }
              }}
            />,
            document.body,
          )}
        {shakeOpen &&
          createPortal(
            <ShakeActionSheet
              onClose={() => setShakeOpen(false)}
              shakeAction={shakeAction}
              options={shakeOptions}
              onSelect={onChangeShakeAction}
              onTest={onTestShakeAction}
              motionPermission={motionPermission}
            />,
            document.body,
          )}
        {passcodeMode &&
          createPortal(
            <PasscodeLockScreen
              mode={passcodeMode}
              onCancel={() => setPasscodeMode(null)}
              onSuccess={() => {
                const doneMode = passcodeMode;
                setPasscodeMode(null);
                if (doneMode === 'create') setSecurityNotice('Passcode lock enabled.');
                else if (doneMode === 'change') setSecurityNotice('Passcode updated.');
                else if (doneMode === 'disable') setSecurityNotice('Passcode lock disabled.');
              }}
            />,
            document.body,
          )}
        <AboutSystemModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
        {languageOpen &&
          createPortal(
            <LanguageSheet
              onClose={() => setLanguageOpen(false)}
              lang={lang}
              onSelect={(nextLang) => {
                setLang(nextLang);
                setLanguageOpen(false);
              }}
              t={t}
            />,
            document.body,
          )}
        {paySoundVoiceOpen &&
          paySound &&
          createPortal(
            <PaySoundVoiceSheet
              onClose={() => setPaySoundVoiceOpen(false)}
              voiceType={paySound.voiceType}
              options={paySoundVoiceOptions}
              khmerVoiceAvailable={khmerVoiceAvailable}
              onSelect={onChangePaySoundVoice}
              onTest={onTestPaySound}
            />,
            document.body,
          )}
        {resetConfirmOpen &&
          createPortal(
            <ResetAccountConfirmSheet
              onClose={() => setResetConfirmOpen(false)}
              onConfirm={startResetAccount}
            />,
            document.body,
          )}
        {resetProgress &&
          createPortal(<ResetProgressOverlay resetProgress={resetProgress} />, document.body)}
      </>
    );
  }

  return createPortal(
    <>
      <ProfileModalOverlay onClose={onClose}>
        {content}
      </ProfileModalOverlay>
      {resetConfirmOpen && (
        <ResetAccountConfirmSheet
          onClose={() => setResetConfirmOpen(false)}
          onConfirm={startResetAccount}
        />
      )}
      {resetProgress && <ResetProgressOverlay resetProgress={resetProgress} />}
    </>,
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

function AppearanceSheet({
  onClose,
  activeTheme,
  downloadedThemes = ['default'],
  downloadingTheme = null,
  isConverting = false,
  onSelectTheme,
  snowEnabled,
  onToggleSnow,
  soundEnabled,
  onToggleSound,
  musicEnabled,
  onToggleMusic,
  soonNotice,
  onSelectSoon,
}) {
  const { nagaFont, setNagaFont, nagaEmblem, setNagaEmblem } = useTheme();
  const [activeTab, setActiveTab] = useState('themes');
  const [homescreenIcon, setHomescreenIcon] = useState(() => {
    try {
      return localStorage.getItem('mm_homescreen_icon') || 'classic';
    } catch {
      return 'classic';
    }
  });
  const [expanded, setExpanded] = useState(false);

  const HOMESCREEN_ICONS = [
    {
      id: 'classic',
      name: 'Classic',
      bg: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
      border: 'rgba(56, 189, 248, 0.45)',
      badge: '💼',
    },
    {
      id: 'gold',
      name: 'Gold Vault',
      bg: 'linear-gradient(135deg, #292118 0%, #453216 100%)',
      border: 'rgba(245, 158, 11, 0.55)',
      badge: '🪙',
    },
    {
      id: 'christmas',
      name: 'Christmas',
      bg: 'linear-gradient(135deg, #7f1d1d 0%, #14532d 100%)',
      border: 'rgba(251, 191, 36, 0.5)',
      badge: '🎄',
    },
    {
      id: 'naga',
      name: 'Angkor Naga',
      bg: 'linear-gradient(135deg, #f4ebda 0%, #c7a974 100%)',
      border: 'rgba(212, 168, 67, 0.7)',
      badge: '🏛️',
      darkText: true,
    },
  ];

  const handleSelectHomescreenIcon = (iconId) => {
    setHomescreenIcon(iconId);
    try {
      localStorage.setItem('mm_homescreen_icon', iconId);
    } catch {
      // ignore storage errors
    }
  };
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);
  const movedRef = useRef(false);

  const handlePointerDown = (e) => {
    startYRef.current = e.clientY;
    movedRef.current = false;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const delta = e.clientY - startYRef.current;
    if (Math.abs(delta) > 4) movedRef.current = true;
    // Clamp upward drag when already expanded, allow downward drag
    const clamped = expanded ? Math.max(-24, delta) : Math.min(260, delta);
    setDragY(clamped);
  };

  const handlePointerEnd = () => {
    if (!dragging) return;
    setDragging(false);

    if (!movedRef.current) {
      // Tap on handle toggles compact <-> expanded
      setExpanded((prev) => !prev);
      setDragY(0);
      return;
    }

    if (!expanded && dragY < -50) {
      setExpanded(true);
    } else if (expanded && dragY > 70) {
      setExpanded(false);
    } else if (!expanded && dragY > 85) {
      setDragY(0);
      onClose();
      return;
    }
    setDragY(0);
  };

  const sheetStyle = dragging
    ? {
        transform: `translateY(${Math.max(-40, dragY)}px)`,
        transition: 'none',
      }
    : undefined;

  return (
    <div
      className="appearance-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div
        className={`appearance-sheet ${expanded ? 'is-expanded' : ''}`}
        style={sheetStyle}
        role="dialog"
        aria-modal="true"
        aria-label="Appearance"
      >
        <div
          className="appearance-handle-zone"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          role="button"
          tabIndex={0}
          aria-label={expanded ? 'Collapse appearance sheet' : 'Expand appearance sheet'}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded((prev) => !prev);
            }
          }}
        >
          <div className="appearance-handle" aria-hidden="true" />
        </div>
        <div className="appearance-header">
          <h3 className="appearance-title">Appearance</h3>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close appearance"
          >
            ✕
          </button>
        </div>

        <div className="appearance-tabs" role="tablist">
          <button
            type="button"
            className={`appearance-tab${activeTab === 'themes' ? ' is-active' : ''}`}
            role="tab"
            aria-selected={activeTab === 'themes'}
            onClick={() => setActiveTab('themes')}
          >
            <span aria-hidden="true">🎨</span>
            <span>Themes</span>
          </button>
          <button
            type="button"
            className={`appearance-tab${activeTab === 'dark' ? ' is-active' : ''}`}
            role="tab"
            aria-selected={activeTab === 'dark'}
            onClick={() => setActiveTab('dark')}
          >
            <span aria-hidden="true">🌙</span>
            <span>Dark Mode</span>
          </button>
          <button
            type="button"
            className={`appearance-tab${activeTab === 'homescreen' ? ' is-active' : ''}`}
            role="tab"
            aria-selected={activeTab === 'homescreen'}
            onClick={() => setActiveTab('homescreen')}
          >
            <span aria-hidden="true">📱</span>
            <span>Homescreen</span>
          </button>
        </div>

        {activeTab === 'themes' ? (
          <>
            <div className="appearance-themes-row">
          {THEMES.map((t) => {
            const isSelected = activeTheme === t.id;
            const isAvailable = t.status === 'active';
            const isDownloaded = downloadedThemes.includes(t.id);
            const isDownloading = downloadingTheme?.id === t.id;
            const dlPct = isDownloading ? downloadingTheme.progress : 0;
            return (
              <button
                type="button"
                key={t.id}
                className={`appearance-theme-item${isSelected ? ' is-active' : ''}${isDownloading ? ' is-downloading' : ''}`}
                disabled={Boolean(downloadingTheme || isConverting)}
                onClick={() => onSelectTheme(t)}
              >
                <div className="appearance-theme-frame">
                  <div className={`appearance-mini-phone appearance-mini-phone--${t.variant}`}>
                    <div className="appearance-mini-top">
                      <span className="appearance-mini-avatar" />
                      <span className="appearance-mini-lines">
                        <i />
                        <i />
                      </span>
                    </div>
                    <div className="appearance-mini-hero" />
                    <div className="appearance-mini-grid">
                      <span />
                      <span />
                      <span />
                      <span />
                    </div>
                    {isDownloading && (
                      <div className="appearance-dl-overlay" aria-live="polite">
                        <svg viewBox="0 0 36 36" className="appearance-dl-ring">
                          <circle cx="18" cy="18" r="15" className="appearance-dl-track" />
                          <circle
                            cx="18"
                            cy="18"
                            r="15"
                            className="appearance-dl-fill"
                            strokeDasharray="94.25"
                            strokeDashoffset={94.25 - (94.25 * dlPct) / 100}
                          />
                        </svg>
                        <span className="appearance-dl-pct">{dlPct}%</span>
                      </div>
                    )}
                  </div>
                  {isSelected ? (
                    <span className="appearance-mini-badge is-active">✓</span>
                  ) : !isAvailable ? (
                    <span className="appearance-mini-badge">Soon</span>
                  ) : isDownloading ? (
                    <span className="appearance-mini-badge is-downloading">…</span>
                  ) : !isDownloaded ? (
                    <span className="appearance-mini-badge is-download" title={`Download ${t.name}`}>
                      ↓ Get
                    </span>
                  ) : (
                    <span className="appearance-mini-badge is-saved" title="Downloaded">
                      Saved
                    </span>
                  )}
                </div>
                <span className="appearance-theme-name">{t.name}</span>
                {isAvailable && !isDownloaded && t.sizeLabel && (
                  <span className="appearance-theme-sub">
                    {isDownloading ? `Downloading ${dlPct}%` : t.sizeLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTheme === 'christmas' && (
          <>
            <div className="appearance-snow-row">
              <span className="appearance-snow-label">
                <span aria-hidden="true">❄️</span>
                <span>Snowfall</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={snowEnabled}
                className={`appearance-snow-switch ${snowEnabled ? 'is-on' : ''}`}
                onClick={onToggleSnow}
              >
                <span className="appearance-snow-knob" />
              </button>
            </div>
            <div className="appearance-snow-row">
              <span className="appearance-snow-label">
                <span aria-hidden="true">🔔</span>
                <span>Sound Effects</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                className={`appearance-snow-switch ${soundEnabled ? 'is-on' : ''}`}
                onClick={onToggleSound}
              >
                <span className="appearance-snow-knob" />
              </button>
            </div>
            <div className="appearance-snow-row">
              <span className="appearance-snow-label">
                <span aria-hidden="true">🎵</span>
                <span>Background Music</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={musicEnabled}
                className={`appearance-snow-switch ${musicEnabled ? 'is-on' : ''}`}
                onClick={onToggleMusic}
              >
                <span className="appearance-snow-knob" />
              </button>
            </div>
          </>
        )}

        {activeTheme === 'naga' && (
          <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fde68a', marginBottom: 8 }}>
                🪷 Card Emblem (Kbach Khmer)
              </div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
                {KHMER_EMBLEMS.map((em, idx) => {
                  const isSel =
                    nagaEmblem === em.id ||
                    (!KHMER_EMBLEMS.some((x) => x.id === nagaEmblem) && idx === 0);
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => setNagaEmblem(em.id)}
                      style={{
                        minWidth: 66,
                        padding: '8px 6px',
                        borderRadius: 12,
                        border: `1.5px solid ${isSel ? 'rgba(212, 168, 67, 0.82)' : 'rgba(255, 255, 255, 0.1)'}`,
                        background: isSel ? 'rgba(212, 168, 67, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                        color: isSel ? '#fde68a' : '#cbd5e1',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 5,
                        flexShrink: 0,
                      }}
                    >
                      <span
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 10,
                          background: '#f5ecd9',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: 4,
                        }}
                      >
                        <img
                          src={em.src}
                          alt={em.label}
                          style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                          draggable={false}
                          onError={(e) => {
                            const btn = e.currentTarget.closest('button');
                            if (btn) btn.style.display = 'none';
                          }}
                        />
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {em.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#fde68a', marginBottom: 8 }}>
                🏛️ Khmer Typography
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
              {[
                { id: 'kantumruy', label: 'Kantumruy', sub: 'Modern' },
                { id: 'battambang', label: 'Battambang', sub: 'Classic' },
              ].map((f) => {
                const isSel = nagaFont === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setNagaFont(f.id)}
                    style={{
                      padding: '8px 6px',
                      borderRadius: 10,
                      border: `1.5px solid ${isSel ? 'rgba(212, 168, 67, 0.7)' : 'rgba(255, 255, 255, 0.1)'}`,
                      background: isSel ? 'rgba(212, 168, 67, 0.18)' : 'rgba(255, 255, 255, 0.04)',
                      color: isSel ? '#fde68a' : '#cbd5e1',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{f.label}</div>
                    <div style={{ fontSize: 10, opacity: 0.75 }}>{f.sub}</div>
                  </button>
                );
              })}
              </div>
            </div>
          </div>
        )}
          </>
        ) : activeTab === 'dark' ? (
          <div
            style={{
              marginTop: 14,
              padding: '28px 18px',
              borderRadius: 16,
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid rgba(255, 255, 255, 0.09)',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: '50%',
                background: 'rgba(99, 102, 241, 0.16)',
                border: '1px solid rgba(129, 140, 248, 0.35)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 22,
              }}
              aria-hidden="true"
            >
              🌙
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#f8fafc' }}>
              Dark Mode
            </div>
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: 0.6,
                padding: '3px 10px',
                borderRadius: 999,
                background: 'rgba(245, 158, 11, 0.16)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: '#fbbf24',
              }}
            >
              Coming Soon
            </span>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#94a3b8', maxWidth: 260, lineHeight: 1.45 }}>
              Custom dark &amp; light display options are coming soon.
            </p>
          </div>
        ) : (
          <div style={{ marginTop: 8 }}>
            <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 12 }}>
              Choose your preferred Money Manager launcher icon style.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              {HOMESCREEN_ICONS.map((ic) => {
                const isSelected = homescreenIcon === ic.id;
                return (
                  <button
                    key={ic.id}
                    type="button"
                    onClick={() => handleSelectHomescreenIcon(ic.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      borderRadius: 14,
                      background: isSelected ? 'rgba(99, 102, 241, 0.16)' : 'rgba(255, 255, 255, 0.04)',
                      border: `1.5px solid ${isSelected ? 'rgba(129, 140, 248, 0.65)' : 'rgba(255, 255, 255, 0.09)'}`,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 11,
                        background: ic.bg,
                        border: `1px solid ${ic.border}`,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 20,
                        flexShrink: 0,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                      }}
                      aria-hidden="true"
                    >
                      {ic.badge}
                    </span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: '#f8fafc' }}>
                        {ic.name}
                      </div>
                      <div style={{ fontSize: 11, color: isSelected ? '#a5b4fc' : '#94a3b8' }}>
                        {isSelected ? '✓ Selected' : 'Tap to choose'}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div
              style={{
                marginTop: 12,
                padding: '9px 12px',
                borderRadius: 10,
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid rgba(255,255,255,0.07)',
                fontSize: 11,
                color: '#94a3b8',
                lineHeight: 1.4,
              }}
            >
              ⓘ Browser Add to Home Screen icons are cached by iOS/Android at install time. Re-add the shortcut to apply a new launcher icon.
            </div>
          </div>
        )}

        {soonNotice && (
          <div className="appearance-soon-toast" role="status">
            {soonNotice}
          </div>
        )}
      </div>
    </div>
  );
}

function ThemeConvertOverlay({ convertingTheme }) {
  return (
    <div className="theme-convert-overlay" role="status" aria-live="polite">
      <div className="theme-convert-card">
        <div className={`theme-convert-orb theme-convert-orb--${convertingTheme.variant}`}>
          <span className="theme-convert-ring" />
          <span className="theme-convert-icon" aria-hidden="true">
            {convertingTheme.id === 'christmas' ? '🎄' : convertingTheme.id === 'naga' ? '🏛️' : '✨'}
          </span>
        </div>
        <h4 className="theme-convert-title">Switching to {convertingTheme.name}</h4>
        <p className="theme-convert-stage">{convertingTheme.stage}</p>
        <div className="theme-convert-bar-track">
          <div
            className="theme-convert-bar-fill"
            style={{ width: `${convertingTheme.progress}%` }}
          />
        </div>
        <span className="theme-convert-pct">{convertingTheme.progress}%</span>
      </div>
    </div>
  );
}

function SecuritySheet({
  onClose,
  securityEnabled,
  biometricsEnabled,
  biometricsSupported,
  deviceId,
  notice,
  onTogglePasscode,
  onChangePasscode,
  onToggleBiometrics,
}) {
  return (
    <div
      className="appearance-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="presentation"
    >
      <div className="appearance-sheet" role="dialog" aria-modal="true" aria-label="Passcode and Biometrics">
        <div className="appearance-handle-zone">
          <div className="appearance-handle" aria-hidden="true" />
        </div>
        <div className="appearance-header">
          <h3 className="appearance-title">Passcode &amp; Biometrics</h3>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="appearance-snow-row">
          <span className="appearance-snow-label">
            <span aria-hidden="true">🔒</span>
            <span>4-Digit Passcode</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={securityEnabled}
            className={`appearance-snow-switch ${securityEnabled ? 'is-on' : ''}`}
            onClick={onTogglePasscode}
          >
            <span className="appearance-snow-knob" />
          </button>
        </div>

        {securityEnabled && (
          <>
            <div className="appearance-snow-row">
              <span className="appearance-snow-label">
                <span aria-hidden="true">🪪</span>
                <span>
                  Biometrics
                  <small className="security-sub-hint">
                    {biometricsSupported
                      ? 'Fingerprint / Face ID'
                      : 'Unavailable on this browser'}
                  </small>
                </span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={biometricsEnabled}
                disabled={!biometricsSupported}
                className={`appearance-snow-switch ${biometricsEnabled ? 'is-on' : ''}`}
                onClick={onToggleBiometrics}
              >
                <span className="appearance-snow-knob" />
              </button>
            </div>

            <button
              type="button"
              className="appearance-snow-row security-action-row"
              onClick={onChangePasscode}
            >
              <span className="appearance-snow-label">
                <span aria-hidden="true">🔑</span>
                <span>Change Passcode</span>
              </span>
              <span className="profile-list-chevron">›</span>
            </button>
          </>
        )}

        <div className="appearance-snow-row security-device-row">
          <span className="appearance-snow-label">
            <span aria-hidden="true">🛡️</span>
            <span>Device Fingerprint</span>
          </span>
          <span className="security-device-id">
            {deviceId ? `${deviceId.slice(0, 10)}…` : 'Initializing…'}
          </span>
        </div>

        {notice && (
          <div className="appearance-soon-toast" role="status">
            {notice}
          </div>
        )}
      </div>
    </div>
  );
}

function ShakeActionSheet({
  onClose,
  shakeAction,
  options,
  onSelect,
  onTest,
  motionPermission,
}) {
  return (
    <div
      className="appearance-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="appearance-sheet shake-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Shake Action"
      >
        <div className="appearance-handle-zone">
          <div className="appearance-handle" aria-hidden="true" />
        </div>

        <div className="shake-sheet-hero">
          <div className="shake-hero-badge" aria-hidden="true">
            <svg className="shake-hero-phone" viewBox="0 0 64 64" width="48" height="48" fill="none">
              <rect x="20" y="10" width="24" height="44" rx="5" fill="#1e293b" stroke="#38bdf8" strokeWidth="2.5" />
              <rect x="24" y="16" width="16" height="28" rx="2" fill="#0f172a" />
              <rect x="27" y="21" width="10" height="10" rx="1.5" stroke="#7dd3fc" strokeWidth="1.8" />
              <path d="M30 24h4v4h-4z" fill="#38bdf8" />
              <circle cx="32" cy="49" r="1.8" fill="#94a3b8" />
              <path d="M12 22c-2.5 4-2.5 10 0 14" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M52 22c2.5 4 2.5 10 0 14" stroke="#7dd3fc" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </div>
          <h3 className="shake-sheet-title">Shake Action</h3>
          <p className="shake-sheet-sub">
            Select a function below for quick access when shaking your phone:
          </p>
        </div>

        <div className="shake-action-list" role="radiogroup" aria-label="Shake Action options">
          {options.map((opt) => {
            const selected = opt.id === shakeAction;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`shake-action-row ${selected ? 'is-selected' : ''}`}
                onClick={() => onSelect(opt.id)}
              >
                <span>{opt.label}</span>
                <span className={`shake-radio ${selected ? 'is-selected' : ''}`} aria-hidden="true">
                  {selected && <span className="shake-radio-dot" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="shake-sheet-footer">
          {motionPermission === 'denied' ? (
            <span className="shake-perm-hint">
              Motion permission was denied. Enable Motion &amp; Orientation Access in browser settings.
            </span>
          ) : (
            <span />
          )}
          {shakeAction !== 'none' && typeof onTest === 'function' && (
            <button
              type="button"
              className="shake-test-btn"
              onClick={() => {
                onClose();
                onTest();
              }}
            >
              Test Shake
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function LanguageSheet({ onClose, lang, onSelect, t }) {
  return (
    <div
      className="appearance-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="appearance-sheet shake-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={t('selectLanguageTitle')}
      >
        <div className="appearance-handle-zone">
          <div className="appearance-handle" aria-hidden="true" />
        </div>

        <div className="shake-sheet-hero">
          <h3 className="shake-sheet-title">{t('selectLanguageTitle')}</h3>
          <p className="shake-sheet-sub">{t('selectLanguageSub')}</p>
        </div>

        <div className="shake-action-list" role="radiogroup" aria-label="Language options">
          {LANGUAGE_OPTIONS.map((opt) => {
            const selected = opt.id === lang;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`shake-action-row ${selected ? 'is-selected' : ''}`}
                onClick={() => onSelect(opt.id)}
              >
                <span>
                  <span style={{ marginRight: 8 }} aria-hidden="true">{opt.flag}</span>
                  {opt.label}
                </span>
                <span className={`shake-radio ${selected ? 'is-selected' : ''}`} aria-hidden="true">
                  {selected && <span className="shake-radio-dot" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PaySoundVoiceSheet({
  onClose,
  voiceType,
  options,
  khmerVoiceAvailable,
  onSelect,
  onTest,
}) {
  return (
    <div
      className="appearance-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="appearance-sheet shake-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="PaySound Voice Type"
      >
        <div className="appearance-handle-zone">
          <div className="appearance-handle" aria-hidden="true" />
        </div>

        <div className="shake-sheet-hero">
          <h3 className="shake-sheet-title">Voice Type</h3>
          <p className="shake-sheet-sub">
            Choose the voice used when announcing incoming payments:
          </p>
        </div>

        <div className="shake-action-list" role="radiogroup" aria-label="PaySound voice options">
          {options.map((opt) => {
            const selected = opt.id === voiceType;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                className={`shake-action-row ${selected ? 'is-selected' : ''}`}
                onClick={() => onSelect?.(opt.id)}
              >
                <span>{opt.label}</span>
                <span className={`shake-radio ${selected ? 'is-selected' : ''}`} aria-hidden="true">
                  {selected && <span className="shake-radio-dot" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="shake-sheet-footer">
          {!khmerVoiceAvailable ? (
            <span className="shake-perm-hint">
              Khmer (km-KH) voice is not installed on this device — using English fallback.
            </span>
          ) : (
            <span />
          )}
          {typeof onTest === 'function' && (
            <button type="button" className="shake-test-btn" onClick={onTest}>
              Test Voice
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ResetAccountConfirmSheet({ onClose, onConfirm }) {
  const [understood, setUnderstood] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="appearance-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="appearance-sheet reset-account-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Reset Account Confirmation"
      >
        <div className="appearance-handle-zone">
          <div className="appearance-handle" aria-hidden="true" />
        </div>

        <div className="reset-sheet-hero">
          <div className="reset-sheet-badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </div>
          <h3 className="reset-sheet-title">Reset Account?</h3>
          <p className="reset-sheet-sub">
            Start your account completely fresh from zero. The following data will be permanently cleared:
          </p>
        </div>

        <ul className="reset-sheet-list">
          <li>All expenses &amp; spending history</li>
          <li>Accounts, Life Vault &amp; QR transfer records</li>
          <li>Saving goals, deposits &amp; period reports</li>
          <li>Paycheck claim history</li>
        </ul>

        <p className="reset-sheet-safe-note">
          Your login account, profile info, and salary settings will stay intact.
        </p>

        <label className="reset-sheet-check">
          <input
            type="checkbox"
            checked={understood}
            onChange={(e) => setUnderstood(e.target.checked)}
          />
          <span>I understand this action cannot be undone</span>
        </label>

        <div className="reset-sheet-actions">
          <button
            type="button"
            className="reset-sheet-cancel-btn"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="reset-sheet-confirm-btn"
            disabled={!understood}
            onClick={onConfirm}
            id="btn-confirm-reset-account"
          >
            Reset Account
          </button>
        </div>
      </div>
    </div>
  );
}

function ResetProgressOverlay({ resetProgress }) {
  const isDone = Boolean(resetProgress.done);
  return (
    <div className="theme-convert-overlay" role="status" aria-live="polite">
      <div className="theme-convert-card">
        <div className={`theme-convert-orb theme-convert-orb--reset${isDone ? ' is-done' : ''}`}>
          {!isDone && <span className="theme-convert-ring theme-convert-ring--reset" />}
          <span className="theme-convert-icon" aria-hidden="true">
            {isDone ? '✓' : '🔄'}
          </span>
        </div>
        <h4 className="theme-convert-title">
          {isDone ? 'Account Ready!' : 'Resetting Account'}
        </h4>
        <p className="theme-convert-stage">{resetProgress.stage}</p>
        <div className="theme-convert-bar-track">
          <div
            className={`theme-convert-bar-fill theme-convert-bar-fill--reset${isDone ? ' is-done' : ''}`}
            style={{ width: `${resetProgress.progress}%` }}
          />
        </div>
        <span className={`theme-convert-pct${isDone ? ' is-done' : ' is-reset'}`}>
          {resetProgress.progress}%
        </span>
      </div>
    </div>
  );
}
