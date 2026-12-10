import React from 'react';

export default function ViewControls({
  viewMode = 'xray',
  onToggleViewMode,
  isFullscreen = false,
  onToggleFullscreen,
  autoSpin,
  onToggleSpin,
  onShake,
  shakeDisabled = false,
  onSelectPreset,
  reducedMotion,
}) {
  const isXray = viewMode === 'xray';

  return (
    <div className="play-view-controls" onPointerDown={(e) => e.stopPropagation()}>
      <div className="play-ctrl-top-row">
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
          {/* <span>{isXray ? 'X-Ray' : 'Solid'}</span> */}
        </button>

        {onToggleFullscreen && (
          <button
            type="button"
            className={`play-ctrl-btn play-ctrl-icon-btn ${isFullscreen ? 'active' : ''}`}
            onClick={onToggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}
            title={isFullscreen ? 'Exit fullscreen' : 'View fullscreen'}
          >
            {isFullscreen ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="4 14 10 14 10 20" />
                <polyline points="20 10 14 10 14 4" />
                <line x1="14" y1="10" x2="21" y2="3" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="15 3 21 3 21 9" />
                <polyline points="9 21 3 21 3 15" />
                <line x1="21" y1="3" x2="14" y2="10" />
                <line x1="3" y1="21" x2="10" y2="14" />
              </svg>
            )}
          </button>
        )}
      </div>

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

      {onShake && (
        <button
          type="button"
          className="play-ctrl-btn"
          onClick={onShake}
          disabled={shakeDisabled}
          title="Shake piggy bank"
          aria-label="Shake piggy bank"
        >
          🫨 Shake
        </button>
      )}
{/* 
      {['Side', 'Front', 'Back', 'Top'].map((preset) => (
        <button
          key={preset}
          type="button"
          className="play-ctrl-btn"
          onClick={() => onSelectPreset(preset.toLowerCase())}
        >
          {preset}
        </button>
      ))} */}
    </div>
  );
}
