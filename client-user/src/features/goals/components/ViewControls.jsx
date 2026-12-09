import React from 'react';

export default function ViewControls({
  viewMode = 'xray',
  onToggleViewMode,
  autoSpin,
  onToggleSpin,
  onSelectPreset,
  reducedMotion,
}) {
  const isXray = viewMode === 'xray';

  return (
    <div className="play-view-controls" onPointerDown={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={`play-ctrl-btn ${isXray ? 'active' : ''}`}
        onClick={onToggleViewMode}
        aria-pressed={isXray}
        aria-label={isXray ? 'Switch to Solid view' : 'Switch to X-Ray view'}
        title={isXray ? 'Switch to Solid view' : 'Switch to X-Ray view'}
      >
        {isXray ? (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
          </svg>
        )}
        <span>{isXray ? 'X-Ray' : 'Solid'}</span>
      </button>

      {!reducedMotion && (
        <button
          type="button"
          className={`play-ctrl-btn ${autoSpin ? 'active' : ''}`}
          onClick={onToggleSpin}
          aria-pressed={autoSpin}
        >
          ↻ Spin 360°
        </button>
      )}

      {['Side', 'Front', 'Back', 'Top'].map((preset) => (
        <button
          key={preset}
          type="button"
          className="play-ctrl-btn"
          onClick={() => onSelectPreset(preset.toLowerCase())}
        >
          {preset}
        </button>
      ))}
    </div>
  );
}
