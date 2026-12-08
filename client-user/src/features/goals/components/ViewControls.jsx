import React from 'react';

export default function ViewControls({
  autoSpin,
  onToggleSpin,
  onSelectPreset,
  reducedMotion,
}) {
  return (
    <div className="play-view-controls" onPointerDown={(e) => e.stopPropagation()}>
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
