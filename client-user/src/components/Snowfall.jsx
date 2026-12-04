import { useEffect, useId, useMemo, useState } from 'react';
import { useTheme } from '@shared/context/ThemeContext';

const FLAKE_COUNT_DESKTOP = 42;
const FLAKE_COUNT_MOBILE = 26;

function createFlakes(count) {
  return Array.from({ length: count }, (_, i) => {
    // Deterministic pseudo-random distribution so React renders remain pure
    const seed = (i * 9301 + 49297) % 233280;
    const r1 = seed / 233280;
    const r2 = ((seed * 7 + 13) % 233280) / 233280;
    const r3 = ((seed * 13 + 37) % 233280) / 233280;
    const isCrystal = i % 4 === 0;
    const isFar = !isCrystal && i % 3 === 1;
    const size = isCrystal
      ? 10 + Math.round(r1 * 6)
      : isFar
        ? 3 + Math.round(r1 * 2)
        : 5 + Math.round(r1 * 4);
    const left = Math.round(r2 * 1000) / 10;
    const duration = (isFar ? 13 : 8) + Math.round(r3 * 7);
    const delay = -(r1 * 15).toFixed(2);
    const opacity = isFar
      ? (0.28 + r2 * 0.25).toFixed(2)
      : (0.5 + r2 * 0.45).toFixed(2);
    const sway = `${Math.round((r3 - 0.5) * 44)}px`;
    return { id: i, size, left, duration, delay, opacity, sway, isCrystal, isFar };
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
          className={`xmas-flake${f.isCrystal ? ' xmas-flake--crystal' : f.isFar ? ' xmas-flake--far' : ''}`}
          style={{
            left: `${f.left}%`,
            width: f.isCrystal ? undefined : `${f.size}px`,
            height: f.isCrystal ? undefined : `${f.size}px`,
            fontSize: f.isCrystal ? `${f.size}px` : undefined,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            '--sway': f.sway,
          }}
        >
          {f.isCrystal ? '❄' : null}
        </span>
      ))}
    </div>
  );
}

const SNOW_DRIFT_PATH =
  'M 4,29 C 1,24 2,17 6,13 C 8,8 14,5 20,6 C 24,3 31,3 35,6 C 40,3 47,4 51,7 C 56,3 64,3 69,7 C 75,3 83,4 88,7 C 94,3 102,3 107,7 C 113,4 121,4 126,7 C 132,3 141,3 146,7 C 152,4 160,4 165,7 C 171,3 180,3 185,7 C 191,4 199,4 204,7 C 210,3 219,3 224,7 C 230,4 238,4 243,7 C 249,3 258,3 263,7 C 269,4 277,4 282,7 C 288,3 297,3 302,7 C 308,4 316,4 321,7 C 326,3 334,3 339,6 C 345,5 352,8 354,13 C 358,17 359,24 356,29 C 353,33 347,33 344,28 C 340,24 335,21 329,19 C 323,23 314,23 309,19 C 303,24 294,23 289,19 C 283,23 275,23 270,19 C 264,24 255,24 250,19 C 244,23 236,23 231,19 C 225,24 216,24 211,19 C 205,23 197,23 192,19 C 186,24 177,24 172,19 C 166,23 158,23 153,19 C 147,24 138,24 133,19 C 127,23 119,23 114,19 C 108,24 99,24 94,19 C 88,23 80,23 75,19 C 69,24 60,24 55,19 C 49,23 41,23 36,19 C 30,21 20,24 16,28 C 13,33 7,33 4,29 Z';

/** Reusable 3D snow drift cap + frozen icicles + frost sheen for hero cards. */
export function XmasCardSnowCap() {
  const uid = useId().replace(/:/g, '');
  const shadowId = `xmasSnowShadow-${uid}`;
  const topId = `xmasSnowTop-${uid}`;
  const icicleId = `xmasIcicleGrad-${uid}`;
  const blurId = `xmasSnowBlur-${uid}`;

  return (
    <>
      <span className="xmas-hero-frost" aria-hidden="true" />
      <svg
        viewBox="0 0 360 54"
        preserveAspectRatio="none"
        className="xmas-hero-snow"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={shadowId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#bfdbfe" />
            <stop offset="100%" stopColor="#60a5fa" />
          </linearGradient>
          <linearGradient id={topId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="62%" stopColor="#f8fafc" />
            <stop offset="100%" stopColor="#dbeafe" />
          </linearGradient>
          <linearGradient id={icicleId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.95" />
            <stop offset="55%" stopColor="#7dd3fc" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.15" />
          </linearGradient>
          <filter id={blurId} x="-5%" y="-10%" width="110%" height="130%">
            <feGaussianBlur stdDeviation="1.6" />
          </filter>
        </defs>

        <g className="xmas-icicles" fill={`url(#${icicleId})`}>
          <path d="M 15,24 L 18.5,41 L 22,22 Z" />
          <path d="M 23,21 L 25.5,34 L 28,20 Z" />
          <path d="M 86,19 L 89,33 L 92,19 Z" />
          <path d="M 93,19 L 95,28 L 97,19 Z" />
          <path d="M 229,19 L 232.5,37 L 236,19 Z" />
          <path d="M 237,19 L 239.5,29 L 242,19 Z" />
          <path d="M 331,20 L 333.5,33 L 336,21 Z" />
          <path d="M 337,22 L 340.5,42 L 344,25 Z" />
        </g>

        <circle cx="18.5" cy="43" r="1.5" fill="#bae6fd" className="xmas-ice-drop xmas-ice-drop--1" />
        <circle cx="232.5" cy="39" r="1.4" fill="#bae6fd" className="xmas-ice-drop xmas-ice-drop--2" />
        <circle cx="340.5" cy="44" r="1.5" fill="#bae6fd" className="xmas-ice-drop xmas-ice-drop--3" />

        <path
          d={SNOW_DRIFT_PATH}
          transform="translate(0, 2)"
          fill={`url(#${shadowId})`}
          filter={`url(#${blurId})`}
          opacity="0.9"
        />

        <path d={SNOW_DRIFT_PATH} fill={`url(#${topId})`} />

        <g fill="#ffffff" className="xmas-snow-sparkles">
          <path d="M 48,9 L 49,11.5 L 51.5,12.5 L 49,13.5 L 48,16 L 47,13.5 L 44.5,12.5 L 47,11.5 Z" className="xmas-snow-sparkle xmas-snow-sparkle--1" />
          <path d="M 136,8 L 136.8,10 L 138.8,10.8 L 136.8,11.6 L 136,13.6 L 135.2,11.6 L 133.2,10.8 L 135.2,10 Z" className="xmas-snow-sparkle xmas-snow-sparkle--2" />
          <path d="M 216,9 L 217,11.4 L 219.4,12.4 L 217,13.4 L 216,15.8 L 215,13.4 L 212.6,12.4 L 215,11.4 Z" className="xmas-snow-sparkle xmas-snow-sparkle--3" />
          <path d="M 304,8.5 L 304.8,10.5 L 306.8,11.3 L 304.8,12.1 L 304,14.1 L 303.2,12.1 L 301.2,11.3 L 303.2,10.5 Z" className="xmas-snow-sparkle xmas-snow-sparkle--4" />
        </g>
      </svg>
    </>
  );
}
