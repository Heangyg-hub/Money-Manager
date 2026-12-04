import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@shared/context/ThemeContext';
import {
  playElfBounce,
  playRudolphChime,
  playSleighBells,
  playSnowmanPop,
} from '@shared/utils/xmasSounds';

function SnowmanMini() {
  return (
    <svg viewBox="0 0 26 30" className="xmas-char-svg" aria-hidden="true">
      <defs>
        <radialGradient id="xmas-snow-3d" cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="65%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#94a3b8" />
        </radialGradient>
      </defs>
      <g className="xmas-snowman-hat">
        <rect x="8" y="2" width="10" height="6" rx="1.5" fill="#1e293b" />
        <rect x="6" y="7" width="14" height="2.2" rx="1" fill="#ef4444" />
      </g>
      <circle cx="13" cy="13" r="5" fill="url(#xmas-snow-3d)" />
      <circle cx="11.3" cy="12" r="0.8" fill="#0f172a" />
      <circle cx="14.7" cy="12" r="0.8" fill="#0f172a" />
      <polygon points="13,13.2 17.5,14 13,14.8" fill="#f97316" />
      <rect x="8.5" y="17" width="9" height="2.4" rx="1.2" fill="#dc2626" />
      <circle cx="13" cy="23.5" r="6" fill="url(#xmas-snow-3d)" />
      <circle cx="13" cy="22" r="0.8" fill="#0f172a" />
      <circle cx="13" cy="25" r="0.8" fill="#0f172a" />
      <g className="xmas-snowman-arm">
        <line x1="18" y1="21" x2="24" y2="16" stroke="#92400e" strokeWidth="1.7" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function ElfMini() {
  return (
    <svg viewBox="0 0 24 28" className="xmas-char-svg" aria-hidden="true">
      <defs>
        <linearGradient id="xmas-elf-3d" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="3" r="2" fill="#fde68a" />
      <polygon points="12,3 6,11 18,11" fill="url(#xmas-elf-3d)" />
      <circle cx="12" cy="3" r="1.4" fill="#fbbf24" />
      <polygon points="6,13 3,11 6,15" fill="#fde68a" />
      <polygon points="18,13 21,11 18,15" fill="#fde68a" />
      <circle cx="12" cy="13.5" r="4.5" fill="#fde68a" />
      <circle cx="10.4" cy="13" r="0.8" fill="#0f172a" />
      <circle cx="13.6" cy="13" r="0.8" fill="#0f172a" />
      <path d="M10.5 15.2 Q12 16.4 13.5 15.2" fill="none" stroke="#991b1b" strokeWidth="1.1" strokeLinecap="round" />
      <rect x="8.5" y="17.5" width="7" height="7" rx="2" fill="url(#xmas-elf-3d)" />
      <rect x="8.5" y="20" width="7" height="1.5" fill="#fbbf24" />
      <line x1="10.5" y1="24.5" x2="10" y2="27.5" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
      <line x1="13.5" y1="24.5" x2="14" y2="27.5" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function SantaSleigh3D() {
  return (
    <svg viewBox="0 0 120 42" className="xmas-sleigh-svg" aria-hidden="true">
      <defs>
        <linearGradient id="sleigh-red-3d" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="45%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id="sleigh-gold-3d" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="55%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id="sack-3d" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#451a03" />
        </radialGradient>
        <radialGradient id="deer-3d" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </radialGradient>
      </defs>

      {/* Reins */}
      <line x1="48" y1="22" x2="77" y2="21" stroke="#dc2626" strokeWidth="1" opacity="0.85" />
      <line x1="48" y1="24" x2="97" y2="22" stroke="#dc2626" strokeWidth="1" opacity="0.85" />

      {/* Gift sack & presents in sleigh */}
      <g className="xmas-santa-sack">
        <ellipse cx="14" cy="21" rx="9" ry="9.5" fill="url(#sack-3d)" />
        <rect x="4" y="10" width="8" height="8" rx="1.5" fill="#14b8a6" />
        <line x1="8" y1="10" x2="8" y2="18" stroke="#f8fafc" strokeWidth="1.4" />
        <line x1="4" y1="14" x2="12" y2="14" stroke="#f8fafc" strokeWidth="1.4" />
        <rect x="11" y="7" width="8" height="8" rx="1.5" fill="#fbbf24" />
        <line x1="15" y1="7" x2="15" y2="15" stroke="#dc2626" strokeWidth="1.4" />
        <line x1="11" y1="11" x2="19" y2="11" stroke="#dc2626" strokeWidth="1.4" />
      </g>

      {/* Santa inside sleigh */}
      <g>
        <circle cx="32" cy="22" r="7.5" fill="url(#sleigh-red-3d)" />
        <circle cx="32" cy="14" r="4.5" fill="#fed7aa" />
        <path d="M27.5 14.5 Q32 20.5 36.5 14.5 Z" fill="#f8fafc" />
        <circle cx="30.6" cy="13.2" r="0.7" fill="#0f172a" />
        <circle cx="33.4" cy="13.2" r="0.7" fill="#0f172a" />
        <path d="M27.5 11 C29 5 35 4 38 9 L36.5 11 Z" fill="#dc2626" />
        <rect x="27" y="10" width="10" height="2.2" rx="1.1" fill="#f8fafc" />
        <circle cx="39" cy="9" r="1.7" fill="#f8fafc" />
      </g>

      {/* Sleigh body & gold runners */}
      <path
        d="M8 22 Q12 33 28 33 L44 33 Q52 33 54 21 Q48 25 38 25 L18 25 Z"
        fill="url(#sleigh-red-3d)"
      />
      <path d="M9 22 L49 23" stroke="url(#sleigh-gold-3d)" strokeWidth="2" strokeLinecap="round" />
      <path
        d="M5 37 L48 37 Q56 37 58 31"
        fill="none"
        stroke="url(#sleigh-gold-3d)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <line x1="18" y1="33" x2="18" y2="37" stroke="#f59e0b" strokeWidth="1.8" />
      <line x1="40" y1="33" x2="40" y2="37" stroke="#f59e0b" strokeWidth="1.8" />

      {/* Sparkle stars behind sleigh */}
      <polygon points="4,30 5.5,33 8.5,34.5 5.5,36 4,39 2.5,36 -0.5,34.5 2.5,33" fill="#fde047" />

      {/* Back Reindeer */}
      <g className="xmas-reindeer-1">
        <ellipse cx="75" cy="26" rx="8.5" ry="4.5" fill="url(#deer-3d)" />
        <path d="M81 24 L85 16" stroke="#92400e" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="86" cy="15.5" r="3.4" fill="url(#deer-3d)" />
        <path d="M85 12 L83 7 M86 12 L88 7" stroke="#78350f" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="89" cy="16" r="1.5" fill="#ef4444" className="xmas-rudolph-nose" />
        <rect x="78" y="21.5" width="2" height="6" rx="1" fill="#dc2626" />
        <circle cx="79" cy="27.5" r="1.3" fill="#fbbf24" />
        <g className="xmas-deer-legs">
          <line x1="69" y1="29" x2="66" y2="37" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="72" y1="29" x2="71" y2="37" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="78" y1="29" x2="80" y2="37" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="81" y1="29" x2="84" y2="36" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </g>

      {/* Lead Reindeer */}
      <g className="xmas-reindeer-2">
        <ellipse cx="97" cy="27" rx="8.5" ry="4.5" fill="url(#deer-3d)" />
        <path d="M103 25 L107 17" stroke="#b45309" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="108" cy="16.5" r="3.4" fill="url(#deer-3d)" />
        <path d="M107 13 L105 8 M108 13 L110 8" stroke="#78350f" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="111" cy="17" r="1.6" fill="#ef4444" className="xmas-rudolph-nose" />
        <rect x="100" y="22.5" width="2" height="6" rx="1" fill="#dc2626" />
        <circle cx="101" cy="28.5" r="1.3" fill="#fbbf24" />
        <g className="xmas-deer-legs-alt">
          <line x1="91" y1="30" x2="88" y2="38" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="94" y1="30" x2="93" y2="38" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="100" y1="30" x2="102" y2="38" stroke="#78350f" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="103" y1="30" x2="106" y2="37" stroke="#b45309" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

function RudolphMini() {
  return (
    <svg viewBox="0 0 26 28" className="xmas-char-svg" aria-hidden="true">
      <defs>
        <radialGradient id="xmas-rudolph-3d" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </radialGradient>
      </defs>
      <path d="M9 9 L6 3 M7.5 6 L10 4.5" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M17 9 L20 3 M18.5 6 L16 4.5" stroke="#78350f" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <ellipse cx="7" cy="10" rx="2.5" ry="1.3" transform="rotate(-20 7 10)" fill="#92400e" />
      <ellipse cx="19" cy="10" rx="2.5" ry="1.3" transform="rotate(20 19 10)" fill="#92400e" />
      <ellipse cx="13" cy="21" rx="5" ry="5.5" fill="url(#xmas-rudolph-3d)" />
      <circle cx="13" cy="12.5" r="5" fill="url(#xmas-rudolph-3d)" />
      <circle cx="11" cy="11.5" r="0.8" fill="#0f172a" />
      <circle cx="15" cy="11.5" r="0.8" fill="#0f172a" />
      <circle className="xmas-rudolph-nose" cx="13" cy="14" r="2.1" fill="#ef4444" />
      <rect x="9" y="16.8" width="8" height="2" rx="1" fill="#22c55e" />
    </svg>
  );
}

export default function XmasLightsParade() {
  const { theme, soundEnabled } = useTheme();
  const [paused, setPaused] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const [reacting, setReacting] = useState({
    snowman: false,
    elf: false,
    santa: false,
    rudolph: false,
  });
  const timersRef = useRef({});

  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    const timers = timersRef.current;
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      Object.values(timers).forEach((t) => clearTimeout(t));
    };
  }, []);

  if (theme !== 'christmas') return null;

  const triggerReact = (key, duration = 1000) => {
    if (soundEnabled) {
      if (key === 'santa') playSleighBells();
      else if (key === 'rudolph') playRudolphChime();
      else if (key === 'elf') playElfBounce();
      else if (key === 'snowman') playSnowmanPop();
    }
    if (timersRef.current[key]) clearTimeout(timersRef.current[key]);
    setReacting((prev) => ({ ...prev, [key]: true }));
    timersRef.current[key] = setTimeout(() => {
      setReacting((prev) => ({ ...prev, [key]: false }));
    }, duration);
  };

  return (
    <div
      className={`xmas-parade${paused ? ' is-paused' : ''}${reacting.rudolph ? ' is-rudolph-flash' : ''}`}
    >
      <div className="xmas-lights" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span
            className={`xmas-bulb${i === 4 ? ' xmas-bulb--flicker' : ''}`}
            key={i}
          />
        ))}
      </div>

      <button
        type="button"
        className={`xmas-char xmas-char--snowman${reacting.snowman ? ' is-react' : ''}`}
        onClick={() => triggerReact('snowman', 900)}
        aria-label="Snowman"
      >
        <SnowmanMini />
      </button>

      <button
        type="button"
        className={`xmas-char xmas-char--elf${reacting.elf ? ' is-react' : ''}`}
        onClick={() => triggerReact('elf', 900)}
        aria-label="Elf"
      >
        <ElfMini />
      </button>

      <button
        type="button"
        className={`xmas-char xmas-char--sleigh${reacting.santa ? ' is-react' : ''}`}
        onClick={() => triggerReact('santa', 1200)}
        aria-label="Santa Sleigh"
      >
        <SantaSleigh3D />
        {reacting.santa && (
          <>
            <span className="xmas-santa-bubble">Ho ho ho!</span>
            <span className="xmas-santa-gift" aria-hidden="true">🎁</span>
          </>
        )}
      </button>

      <button
        type="button"
        className={`xmas-char xmas-char--rudolph${reacting.rudolph ? ' is-react' : ''}`}
        onClick={() => triggerReact('rudolph', 1100)}
        aria-label="Rudolph"
      >
        <RudolphMini />
      </button>
    </div>
  );
}
