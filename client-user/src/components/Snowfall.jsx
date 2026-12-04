import { useEffect, useMemo, useState } from 'react';
import { useTheme } from '@shared/context/ThemeContext';

const FLAKE_COUNT_DESKTOP = 36;
const FLAKE_COUNT_MOBILE = 22;

function createFlakes(count) {
  return Array.from({ length: count }, (_, i) => {
    // Deterministic pseudo-random distribution so React renders remain pure
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7 + 13) % 233280) / 233280;
    const r3 = ((seed * 13 + 37) % 233280) / 233280;
    const size = 4 + Math.round(r1 * 6);
    const left = Math.round(r2 * 1000) / 10;
    const duration = 8 + Math.round(r3 * 8);
    const delay = -(r1 * 14).toFixed(2);
    const opacity = (0.35 + r2 * 0.55).toFixed(2);
    const sway = `${Math.round((r3 - 0.5) * 36)}px`;
    return { id: i, size, left, duration, delay, opacity, sway };
  });
}

export default function Snowfall() {
  const { theme, snowEnabled } = useTheme();
  const [paused, setPaused] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : true,
  );

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    const onResize = () => setIsMobile(window.innerWidth < 640);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const flakes = useMemo(
    () => createFlakes(isMobile ? FLAKE_COUNT_MOBILE : FLAKE_COUNT_DESKTOP),
    [isMobile],
  );

  if (theme !== 'christmas' || !snowEnabled) return null;

  return (
    <div
      className={`xmas-snowfall${paused ? ' is-paused' : ''}`}
      aria-hidden="true"
    >
      {flakes.map((f) => (
        <span
          key={f.id}
          className="xmas-flake"
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            '--sway': f.sway,
          }}
        />
      ))}
    </div>
  );
}
