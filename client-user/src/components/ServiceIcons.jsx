import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@shared/context/ThemeContext';
import { playFestiveTap } from '@shared/utils/xmasSounds';

export function AddExpenseIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="svc-add-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#a78bfa" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect x="8" y="8" width="40" height="40" rx="13" fill="url(#svc-add-grad)" />
      <path
        d="M10 18C14 11 26 9 42 12C34 22 20 26 10 24Z"
        fill="rgba(255,255,255,0.16)"
      />
      <rect x="25" y="14" width="6" height="18" rx="3" fill="#ffffff" />
      <rect x="19" y="20" width="18" height="6" rx="3" fill="#ffffff" />
      <circle className="eye" cx="21.5" cy="36" r="2.2" fill="#1e1b4b" />
      <circle className="eye" cx="34.5" cy="36" r="2.2" fill="#1e1b4b" />
      <circle cx="21" cy="35.3" r="0.7" fill="#ffffff" />
      <circle cx="34" cy="35.3" r="0.7" fill="#ffffff" />
      <path
        d="M25.5 39.2 Q28 41.8 30.5 39.2"
        fill="none"
        stroke="#1e1b4b"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AccountsIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <polygon points="28,8 48,19 8,19" fill="#f472b6" />
      <rect x="11" y="19" width="34" height="4" rx="2" fill="#fbcfe8" />
      <rect x="14" y="23" width="5" height="16" rx="1.5" fill="#fbcfe8" />
      <rect x="25.5" y="23" width="5" height="16" rx="1.5" fill="#fbcfe8" />
      <rect x="37" y="23" width="5" height="16" rx="1.5" fill="#fbcfe8" />
      <rect x="19" y="25" width="18" height="14" fill="rgba(244,114,182,0.18)" />
      <circle cx="19.5" cy="34.5" r="2" fill="rgba(244,114,182,0.55)" />
      <circle cx="36.5" cy="34.5" r="2" fill="rgba(244,114,182,0.55)" />
      <circle className="eye" cx="22.5" cy="31" r="2" fill="#1f2937" />
      <circle className="eye" cx="33.5" cy="31" r="2" fill="#1f2937" />
      <path
        d="M26 34 Q28 36.2 30 34"
        fill="none"
        stroke="#1f2937"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="9" y="39" width="38" height="6" rx="3" fill="#f472b6" />
    </svg>
  );
}

export function GoalsIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <circle cx="26" cy="30" r="17" fill="#fb7185" />
      <circle cx="26" cy="30" r="11.5" fill="#ffffff" />
      <circle cx="26" cy="30" r="6" fill="#fb7185" />
      <circle cx="26" cy="30" r="2.3" fill="#ffffff" />
      <g className="aba-svc-arrow">
        <line
          x1="26"
          y1="30"
          x2="45"
          y2="11"
          stroke="#fbbf24"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <polygon points="46,10 38,11 45,18" fill="#fbbf24" />
        <line
          x1="41"
          y1="15"
          x2="46"
          y2="10"
          stroke="#fde68a"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

export function MefRateIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <circle cx="28" cy="28" r="13" fill="#1e293b" />
      <g className="aba-svc-arrows-spin">
        <path
          d="M17 19 A15 15 0 0 1 40 18"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <polygon points="43,19 36,13 38,22" fill="#38bdf8" />
        <path
          d="M39 37 A15 15 0 0 1 16 38"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <polygon points="13,37 20,43 18,34" fill="#38bdf8" />
      </g>
      <circle className="eye" cx="23.5" cy="26.5" r="2" fill="#e2e8f0" />
      <circle className="eye" cx="32.5" cy="26.5" r="2" fill="#e2e8f0" />
      <path
        d="M25.5 30.5 Q28 33 30.5 30.5"
        fill="none"
        stroke="#e2e8f0"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function RulePieIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      {/* 50% right slice (Orange) */}
      <path d="M28 8 A20 20 0 0 1 28 48 L28 28 Z" fill="#fb923c" />
      {/* 30% top-left slice (Indigo/Blue) */}
      <path d="M28 8 A20 20 0 0 0 10.7 38 L28 28 Z" fill="#818cf8" />
      {/* 20% bottom-left slice (Teal/Mint) */}
      <path d="M10.7 38 A20 20 0 0 0 28 48 L28 28 Z" fill="#34d399" />
      <circle className="eye" cx="22.5" cy="26.5" r="2" fill="#0f172a" />
      <circle className="eye" cx="33.5" cy="26.5" r="2" fill="#0f172a" />
      <path
        d="M25.5 30.5 Q28 33 30.5 30.5"
        fill="none"
        stroke="#0f172a"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function HistoryIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <rect x="13" y="13" width="30" height="30" rx="4" fill="#fde68a" />
      <rect x="10" y="10" width="36" height="6" rx="3" fill="#f59e0b" />
      <rect x="10" y="40" width="36" height="6" rx="3" fill="#f59e0b" />
      <line x1="18" y1="21" x2="38" y2="21" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="18" y1="26.5" x2="34" y2="26.5" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="18" y1="32" x2="29" y2="32" stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" />
      <circle className="eye" cx="22.5" cy="36.5" r="2" fill="#451a03" />
      <circle className="eye" cx="33.5" cy="36.5" r="2" fill="#451a03" />
    </svg>
  );
}

export function XmasAddExpenseIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <rect x="10" y="21" width="36" height="26" rx="6" fill="#dc2626" />
      <rect x="25" y="21" width="6" height="26" fill="#fbbf24" />
      <g className="xmas-lid">
        <rect x="8" y="14" width="40" height="9" rx="4" fill="#ef4444" />
        <rect x="25" y="14" width="6" height="9" fill="#fde68a" />
        <path d="M28 14 C22 7 16 10 21 14 Z" fill="#fbbf24" />
        <path d="M28 14 C34 7 40 10 35 14 Z" fill="#fbbf24" />
      </g>
      <circle className="eye" cx="19" cy="34" r="2.1" fill="#450a0a" />
      <circle className="eye" cx="37" cy="34" r="2.1" fill="#450a0a" />
      <path d="M24 38 Q28 41 32 38" fill="none" stroke="#450a0a" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function XmasAccountsIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <polygon points="28,7 49,19 7,19" fill="#b45309" />
      <path d="M9 19 Q14 23 19 19 Q24 23 28 19 Q33 23 38 19 Q43 23 47 19" fill="none" stroke="#f8fafc" strokeWidth="3.5" strokeLinecap="round" />
      <rect x="13" y="22" width="5.5" height="17" rx="1.5" fill="#d97706" />
      <rect x="25.2" y="22" width="5.5" height="17" rx="1.5" fill="#d97706" />
      <rect x="37.5" y="22" width="5.5" height="17" rx="1.5" fill="#d97706" />
      <circle cx="19.5" cy="34" r="2" fill="rgba(239,68,68,0.55)" />
      <circle cx="36.5" cy="34" r="2" fill="rgba(239,68,68,0.55)" />
      <circle className="eye" cx="22.5" cy="30.5" r="2" fill="#451a03" />
      <circle className="eye" cx="33.5" cy="30.5" r="2" fill="#451a03" />
      <path d="M26 33.5 Q28 35.8 30 33.5" fill="none" stroke="#451a03" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="9" y="39" width="38" height="6" rx="3" fill="#f8fafc" />
    </svg>
  );
}

export function XmasGoalsIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <rect x="22" y="7" width="8" height="5" rx="2" fill="#fbbf24" />
      <circle cx="26" cy="30" r="17" fill="#dc2626" />
      <circle cx="26" cy="30" r="11.5" fill="#f8fafc" />
      <circle cx="26" cy="30" r="6" fill="#16a34a" />
      <circle cx="26" cy="30" r="2.3" fill="#fbbf24" />
      <g className="aba-svc-arrow">
        <line x1="26" y1="30" x2="45" y2="11" stroke="#f8fafc" strokeWidth="3.4" strokeLinecap="round" />
        <line x1="26" y1="30" x2="45" y2="11" stroke="#ef4444" strokeWidth="3.4" strokeDasharray="3.5 3.5" strokeLinecap="round" />
        <polygon points="46,10 38,11 45,18" fill="#fbbf24" />
      </g>
    </svg>
  );
}

export function XmasMefRateIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <circle cx="28" cy="28" r="13" fill="#14532d" />
      <g className="aba-svc-arrows-spin">
        <path d="M17 19 A15 15 0 0 1 40 18" fill="none" stroke="#ef4444" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M17 19 A15 15 0 0 1 40 18" fill="none" stroke="#f8fafc" strokeWidth="4.2" strokeDasharray="4 4" strokeLinecap="round" />
        <polygon points="43,19 36,13 38,22" fill="#fbbf24" />
        <path d="M39 37 A15 15 0 0 1 16 38" fill="none" stroke="#ef4444" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M39 37 A15 15 0 0 1 16 38" fill="none" stroke="#f8fafc" strokeWidth="4.2" strokeDasharray="4 4" strokeLinecap="round" />
        <polygon points="13,37 20,43 18,34" fill="#fbbf24" />
      </g>
      <circle className="eye" cx="23.5" cy="26.5" r="2" fill="#fef3c7" />
      <circle className="eye" cx="32.5" cy="26.5" r="2" fill="#fef3c7" />
      <path d="M25.5 30.5 Q28 33 30.5 30.5" fill="none" stroke="#fef3c7" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function XmasRulePieIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <path d="M28 8 A20 20 0 0 1 28 48 L28 28 Z" fill="#ef4444" />
      <path d="M28 8 A20 20 0 0 0 10.7 38 L28 28 Z" fill="#22c55e" />
      <path d="M10.7 38 A20 20 0 0 0 28 48 L28 28 Z" fill="#fbbf24" />
      <circle cx="28" cy="28" r="7" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
      <circle className="eye" cx="22.5" cy="26.5" r="2" fill="#0f172a" />
      <circle className="eye" cx="33.5" cy="26.5" r="2" fill="#0f172a" />
      <path d="M25.5 30.5 Q28 33 30.5 30.5" fill="none" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function XmasHistoryIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <rect x="13" y="13" width="30" height="30" rx="4" fill="#fef3c7" />
      <rect x="10" y="10" width="36" height="6" rx="3" fill="#dc2626" />
      <rect x="10" y="40" width="36" height="6" rx="3" fill="#dc2626" />
      <line x1="18" y1="21" x2="38" y2="21" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="18" y1="26.5" x2="34" y2="26.5" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="37" cy="35" r="3.5" fill="#dc2626" />
      <circle className="eye" cx="21" cy="35.5" r="2" fill="#451a03" />
      <circle className="eye" cx="29.5" cy="35.5" r="2" fill="#451a03" />
    </svg>
  );
}

export function NagaAddExpenseIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="nagaGoldA" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#d4a843" />
          <stop offset="100%" stopColor="#92631c" />
        </linearGradient>
      </defs>
      {/* Kbach outer lotus frame */}
      <path d="M28 7c5 6 12 8 15 15 6 3 6 11 0 14-3 7-10 9-15 13-5-4-12-6-15-13-6-3-6-11 0-14 3-7 10-9 15-15z" fill="rgba(212,168,67,0.16)" stroke="url(#nagaGoldA)" strokeWidth="2.2" />
      <circle cx="28" cy="28" r="11" fill="url(#nagaGoldA)" />
      <path d="M28 22.5v11M22.5 28h11" stroke="#24170a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function NagaAccountsIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="nagaGoldB" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#d4a843" />
          <stop offset="100%" stopColor="#92631c" />
        </linearGradient>
      </defs>
      {/* Angkor Prasat Temple Spire */}
      <path d="M28 8l6 9h-12l6-9z" fill="url(#nagaGoldB)" />
      <path d="M18 19h20l4 5H14l4-5z" fill="#f5ecd9" />
      <rect x="17" y="25" width="4" height="14" rx="1.2" fill="url(#nagaGoldB)" />
      <rect x="26" y="25" width="4" height="14" rx="1.2" fill="url(#nagaGoldB)" />
      <rect x="35" y="25" width="4" height="14" rx="1.2" fill="url(#nagaGoldB)" />
      <rect x="11" y="40" width="34" height="5" rx="2.5" fill="url(#nagaGoldB)" />
    </svg>
  );
}

export function NagaGoalsIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="nagaGoldC" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#d4a843" />
          <stop offset="100%" stopColor="#92631c" />
        </linearGradient>
      </defs>
      {/* Kbach Mandala Target */}
      <circle cx="28" cy="28" r="17" fill="rgba(212,168,67,0.14)" stroke="url(#nagaGoldC)" strokeWidth="2.4" />
      <circle cx="28" cy="28" r="11" fill="none" stroke="#f5ecd9" strokeWidth="2" strokeDasharray="3 2.5" />
      <circle cx="28" cy="28" r="5" fill="url(#nagaGoldC)" />
      <path d="M28 28L42 14" stroke="#fde68a" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M38 14h4v4" fill="none" stroke="#fde68a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NagaMefRateIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="nagaGoldD" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#d4a843" />
          <stop offset="100%" stopColor="#92631c" />
        </linearGradient>
      </defs>
      {/* Kbach Diamond Rosette + Currency Arrows */}
      <polygon points="28,9 47,28 28,47 9,28" fill="rgba(212,168,67,0.16)" stroke="url(#nagaGoldD)" strokeWidth="2.2" />
      <circle cx="28" cy="28" r="10" fill="url(#nagaGoldD)" />
      <text x="28" y="32" textAnchor="middle" fontWeight="900" fontSize="13" fill="#24170a">៛</text>
    </svg>
  );
}

export function NagaRulePieIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="nagaGoldE" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#d4a843" />
          <stop offset="100%" stopColor="#92631c" />
        </linearGradient>
      </defs>
      {/* Kbach Lotus Wheel 50/30/20 */}
      <circle cx="28" cy="28" r="17" fill="rgba(212,168,67,0.12)" stroke="url(#nagaGoldE)" strokeWidth="2" />
      <path d="M28 28V13A15 15 0 1 1 15 35.5z" fill="#d4a843" />
      <path d="M28 28L15 35.5A15 15 0 0 1 28 13z" fill="#f5ecd9" />
      <circle cx="28" cy="28" r="4.5" fill="#24170a" stroke="#fde68a" strokeWidth="1.5" />
    </svg>
  );
}

export function NagaHistoryIcon() {
  return (
    <svg viewBox="0 0 56 56" className="aba-svc-svg" aria-hidden="true">
      <defs>
        <linearGradient id="nagaGoldF" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="55%" stopColor="#d4a843" />
          <stop offset="100%" stopColor="#92631c" />
        </linearGradient>
      </defs>
      {/* Khmer Palm-Leaf Manuscript Scroll */}
      <rect x="13" y="13" width="30" height="30" rx="5" fill="#f5ecd9" stroke="url(#nagaGoldF)" strokeWidth="2" />
      <rect x="10" y="10" width="36" height="6" rx="3" fill="url(#nagaGoldF)" />
      <rect x="10" y="40" width="36" height="6" rx="3" fill="url(#nagaGoldF)" />
      <line x1="18" y1="22" x2="38" y2="22" stroke="#6b4c26" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="18" y1="28" x2="34" y2="28" stroke="#6b4c26" strokeWidth="2.4" strokeLinecap="round" />
      <line x1="18" y1="34" x2="29" y2="34" stroke="#6b4c26" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function ServiceTile({ label, Icon, XmasIcon, NagaIcon, onClick }) {
  const { theme, soundEnabled } = useTheme();
  const [pop, setPop] = useState(false);
  const popTimerRef = useRef(null);
  const navTimerRef = useRef(null);
  const ActiveIcon =
    theme === 'christmas' && XmasIcon
      ? XmasIcon
      : theme === 'naga' && NagaIcon
        ? NagaIcon
        : Icon;

  useEffect(() => {
    return () => {
      if (popTimerRef.current) clearTimeout(popTimerRef.current);
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  const handleClick = () => {
    if (theme === 'christmas' && soundEnabled) {
      playFestiveTap();
    }
    setPop(true);
    if (popTimerRef.current) clearTimeout(popTimerRef.current);
    if (navTimerRef.current) clearTimeout(navTimerRef.current);

    popTimerRef.current = setTimeout(() => setPop(false), 900);
    if (onClick) {
      navTimerRef.current = setTimeout(() => onClick(), 180);
    }
  };

  return (
    <button
      type="button"
      className={`aba-service-tile${pop ? ' pop' : ''}`}
      onClick={handleClick}
    >
      <span className="aba-service-icon">
        <ActiveIcon />
      </span>
      <span className="aba-service-label">{label}</span>
    </button>
  );
}
