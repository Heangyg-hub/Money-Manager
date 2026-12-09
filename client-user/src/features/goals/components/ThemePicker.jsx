import React, { useRef, useState } from 'react';
import { THEMES, THEME_IDS, isThemeInSeason } from '../themes';

function shortRequirementLabel(theme) {
  const u = theme.unlock;
  if (!u || u.type === 'free') return '';
  if (u.type === 'streak') return `${u.days}-day streak`;
  if (u.type === 'points') return `${u.cost} points`;
  if (u.type === 'progress') return `${u.pct}% of goal`;
  return 'Locked';
}

export default function ThemePicker({
  activeThemeId = 'classic',
  previewThemeId = null,
  unlockedThemes = ['classic'],
  userPoints = 0,
  userStreak = 0,
  goalProgressPct = 0,
  goalSaved = 0,
  goalTarget = 0,
  currencySymbol = '$',
  isUnlocking = false,
  onSelectTheme,
  onPreviewTheme,
  onUnlockWithPoints,
}) {
  const [dialogThemeId, setDialogThemeId] = useState(null);
  const [unlockError, setUnlockError] = useState('');
  const btnRefs = useRef([]);

  const unlockedSet = new Set(['classic', ...(Array.isArray(unlockedThemes) ? unlockedThemes : [])]);
  const selectedId = previewThemeId || activeThemeId;

  const handleClick = (themeId) => {
    setUnlockError('');
    if (unlockedSet.has(themeId)) {
      onSelectTheme?.(themeId);
    } else {
      onPreviewTheme?.(themeId);
      setDialogThemeId(themeId);
    }
  };

  const handleKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % THEME_IDS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + THEME_IDS.length) % THEME_IDS.length;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const nextId = THEME_IDS[nextIdx];
      btnRefs.current[nextIdx]?.focus();
      if (unlockedSet.has(nextId)) {
        onSelectTheme?.(nextId);
      } else {
        onPreviewTheme?.(nextId);
      }
    }
  };

  const dialogTheme = dialogThemeId ? THEMES[dialogThemeId] : null;

  const handleUnlockClick = async () => {
    if (!dialogThemeId || !onUnlockWithPoints) return;
    setUnlockError('');
    try {
      await onUnlockWithPoints(dialogThemeId);
      setDialogThemeId(null);
    } catch (err) {
      setUnlockError(err?.message || 'Could not unlock theme');
    }
  };

  return (
    <>
      <div className="theme-picker-bar">
        <div className="theme-picker-header">
          <span className="theme-picker-label" id="piggy-theme-label">
            Theme
          </span>
          <span className="theme-picker-points">
            ⭐ {Math.round(userPoints).toLocaleString()} pts
          </span>
        </div>

        <div
          className="theme-picker-row"
          role="radiogroup"
          aria-labelledby="piggy-theme-label"
        >
          {THEME_IDS.map((id, idx) => {
            const theme = THEMES[id];
            const isUnlocked = unlockedSet.has(id);
            const isActive = selectedId === id;
            const inSeason = isThemeInSeason(theme);
            const reqText = shortRequirementLabel(theme);

            return (
              <button
                key={id}
                ref={(el) => { btnRefs.current[idx] = el; }}
                type="button"
                role="radio"
                aria-checked={isActive}
                tabIndex={isActive ? 0 : -1}
                className={`theme-pill ${isActive ? 'active' : ''} ${!isUnlocked ? 'locked' : ''} ${previewThemeId === id ? 'previewing' : ''}`}
                onClick={() => handleClick(id)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                aria-label={`${theme.name} theme${!isUnlocked ? `, locked, requires ${reqText}` : ''}`}
              >
                <span className="theme-pill-emoji" aria-hidden="true">{theme.emoji}</span>
                <span className="theme-pill-name">{theme.name}</span>
                {!isUnlocked && (
                  <span className="theme-pill-lock">
                    🔒 {reqText}
                  </span>
                )}
                {theme.season && !inSeason && (
                  <span className="theme-pill-season">Limited time</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {dialogTheme && (
        <div
          className="goals-dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="theme-unlock-title"
          onClick={() => setDialogThemeId(null)}
        >
          <div className="goals-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="goals-dialog-header">
              <h3 id="theme-unlock-title" className="goals-dialog-title">
                {dialogTheme.emoji} Unlock {dialogTheme.name}
              </h3>
              <button
                type="button"
                className="goals-btn goals-btn-ghost"
                onClick={() => setDialogThemeId(null)}
                aria-label="Close"
                style={{ padding: '4px 10px' }}
              >
                ✕
              </button>
            </div>

            {dialogTheme.season && !isThemeInSeason(dialogTheme) && (
              <div className="theme-dialog-season-note">
                ✨ Limited time seasonal theme (stays yours forever once unlocked!)
              </div>
            )}

            {dialogTheme.unlock.type === 'progress' && (
              <div className="theme-dialog-body">
                <p>
                  Save <strong>{dialogTheme.unlock.pct}%</strong> of your goal target money to unlock{' '}
                  <strong>{dialogTheme.name}</strong> automatically.
                </p>
                <div className="theme-dialog-stat">
                  <span>
                    Current progress: <strong>{Math.round(goalProgressPct)}%</strong>
                    {goalTarget > 0 && (
                      <> ({currencySymbol}{goalSaved.toFixed(0)} / {currencySymbol}{goalTarget.toFixed(0)})</>
                    )}
                  </span>
                  <div className="play-progress-track" style={{ marginTop: 6 }}>
                    <div
                      className="play-progress-fill"
                      style={{ width: `${Math.min(100, (goalProgressPct / dialogTheme.unlock.pct) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {dialogTheme.unlock.type === 'streak' && (
              <div className="theme-dialog-body">
                <p>
                  Reach a <strong>{dialogTheme.unlock.days}-day saving streak</strong> or{' '}
                  <strong>complete any goal 100%</strong> to unlock <strong>{dialogTheme.name}</strong> automatically.
                </p>
                <div className="theme-dialog-stat">
                  <span>
                    Current streak: <strong>🔥 {userStreak} / {dialogTheme.unlock.days} days</strong>
                  </span>
                  <div className="play-progress-track" style={{ marginTop: 6 }}>
                    <div
                      className="play-progress-fill"
                      style={{ width: `${Math.min(100, (userStreak / dialogTheme.unlock.days) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {dialogTheme.unlock.type === 'points' && (
              <div className="theme-dialog-body">
                <p>
                  Unlock <strong>{dialogTheme.name}</strong> for{' '}
                  <strong>{dialogTheme.unlock.cost} points</strong>. Earn points every time you drop coins into your goals (+200 bonus pts when you finish a goal!).
                </p>
                <div className="theme-dialog-stat">
                  <span>
                    Your points: <strong>⭐ {Math.round(userPoints)} / {dialogTheme.unlock.cost} pts</strong>
                  </span>
                  <div className="play-progress-track" style={{ marginTop: 6 }}>
                    <div
                      className="play-progress-fill"
                      style={{ width: `${Math.min(100, (userPoints / dialogTheme.unlock.cost) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

            {unlockError && (
              <p style={{ color: '#f87171', fontSize: 12, margin: '8px 0 0' }}>{unlockError}</p>
            )}

            <div className="theme-dialog-actions">
              {dialogTheme.unlock.type === 'points' && (
                <button
                  type="button"
                  className="goals-btn goals-btn-primary"
                  disabled={isUnlocking || userPoints < dialogTheme.unlock.cost}
                  onClick={handleUnlockClick}
                >
                  {isUnlocking
                    ? 'Unlocking…'
                    : userPoints >= dialogTheme.unlock.cost
                      ? `Unlock (${dialogTheme.unlock.cost} pts)`
                      : `Need ${dialogTheme.unlock.cost - Math.round(userPoints)} more pts`}
                </button>
              )}
              <button
                type="button"
                className="goals-btn goals-btn-secondary"
                onClick={() => {
                  onPreviewTheme?.(dialogThemeId);
                  setDialogThemeId(null);
                }}
              >
                👀 Preview (5s)
              </button>
              <button
                type="button"
                className="goals-btn goals-btn-ghost"
                onClick={() => setDialogThemeId(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
