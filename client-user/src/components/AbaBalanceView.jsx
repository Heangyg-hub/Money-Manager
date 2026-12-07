import { useState } from 'react';
import { useTheme } from '@shared/context/ThemeContext';
import { KHMER_EMBLEMS } from '@shared/constants/themes';
import { useAuth } from '@shared/context/AuthContext';
import AbaAnalyticsView from './AbaAnalyticsView';
import { XmasCardSnowCap } from './Snowfall';
import NagaHeroEmblem from './NagaHeroEmblem';

export default function AbaBalanceView({
  salary,
  totalSpent,
  remaining,
  dailyBudget,
  allocated,
  spent,
  expenses,
  activeExpenses,
  periodInfo,
  isBimonthly,
  payrollType,
  totalPeriodDays,
  baseCurrency = 'USD',
  khrRate = 4000,
  hideSalary = false,
  loading = false,
}) {
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [selectedBucket, setSelectedBucket] = useState(null);
  const { theme, nagaEmblem } = useTheme();
  const { user } = useAuth();
  const isXmas = theme === 'christmas';
  const isNaga = theme === 'naga';
  const activeKhmerEmblem =
    KHMER_EMBLEMS.find((e) => e.id === nagaEmblem) || KHMER_EMBLEMS[0];

  const rate = khrRate || 4000;
  const isBaseKHR = baseCurrency === 'KHR';

  const BUCKETS = [
    {
      key: 'needs',
      label: 'Needs',
      pct: 50,
      color: isNaga ? '#b45309' : isXmas ? '#34d399' : '#38bdf8',
      icon: isNaga ? '/theme-khmer/kbach-khmer-04.svg' : '/image/wallet.png',
    },
    {
      key: 'wants',
      label: 'Wants',
      pct: 30,
      color: isNaga ? '#9a3412' : isXmas ? '#fbbf24' : '#a855f7',
      icon: isNaga ? '/theme-khmer/kbach-khmer-06.svg' : '/image/dog.png',
    },
    {
      key: 'savings',
      label: 'Savings',
      pct: 20,
      color: isNaga ? '#d4a843' : isXmas ? '#7dd3fc' : '#ec4899',
      icon: isNaga ? '/theme-khmer/kbach-khmer-40.svg' : '/image/piggy-bank.png',
    },
  ];

  const activeBucketMeta = BUCKETS.find((b) => b.key === selectedBucket) || null;
  const activeAllocated = activeBucketMeta
    ? allocated?.[activeBucketMeta.key] || 0
    : salary;
  const activeSpent = activeBucketMeta
    ? spent?.[activeBucketMeta.key] || 0
    : totalSpent;
  const activeBalance = activeBucketMeta
    ? Math.max(0, activeAllocated - activeSpent)
    : remaining;
  const activeDailyBudget = activeBucketMeta
    ? remaining > 0
      ? (dailyBudget / remaining) * activeBalance
      : totalPeriodDays > 0
        ? activeBalance / totalPeriodDays
        : 0
    : dailyBudget;

  const usdVal = isBaseKHR ? activeBalance / rate : activeBalance;
  const khrVal = isBaseKHR ? activeBalance : activeBalance * rate;

  const toggleBucket = (key) => {
    setSelectedBucket((prev) => (prev === key ? null : key));
  };

  const cycleCenterBucket = () => {
    const order = [null, 'needs', 'wants', 'savings'];
    const idx = order.indexOf(selectedBucket);
    setSelectedBucket(order[(idx + 1) % order.length]);
  };

  const fmtUSD = (v) =>
    `$${Number(v || 0).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const fmtKHR = (v) => `៛${Math.round(Number(v || 0)).toLocaleString('en-US')}`;

  const fmtPrimary = (v) => (isBaseKHR ? fmtKHR(v) : fmtUSD(v));

  // Hero donut ring (50 / 30 / 20 allocation or spent distribution)
  const size = 122;
  const r = 47;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;

  const ringTotal = (allocated?.needs || 0) + (allocated?.wants || 0) + (allocated?.savings || 0);
  const needsLen = ringTotal > 0 ? ((allocated.needs || 0) / ringTotal) * circumference : circumference * 0.5;
  const wantsLen = ringTotal > 0 ? ((allocated.wants || 0) / ringTotal) * circumference : circumference * 0.3;
  const savingsLen = ringTotal > 0 ? ((allocated.savings || 0) / ringTotal) * circumference : circumference * 0.2;

  return (
    <div className="aba-bal-page">
      {/* ABA-style Hero Card (collapses to compact bar when Analytics is open) */}
      <div className={`aba-bal-hero${showAnalytics ? ' is-analytics-open' : ''}`}>
        {isXmas && !showAnalytics && <XmasCardSnowCap />}
        {theme === 'naga' && !showAnalytics && <NagaHeroEmblem />}
        <div className={`aba-bal-collapse aba-bal-hero-collapse${!showAnalytics ? ' is-open' : ''}`}>
          <div className="aba-bal-collapse-inner">
            <div className="aba-bal-hero-main">
          <div className="aba-bal-ring-wrap" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="aba-bal-ring-svg">
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="rgba(148, 163, 184, 0.18)"
                strokeWidth="12"
              />
              {[
                { key: 'needs', len: needsLen, offset: 0, color: '#38bdf8' },
                { key: 'wants', len: wantsLen, offset: -needsLen, color: '#a855f7' },
                { key: 'savings', len: savingsLen, offset: -(needsLen + wantsLen), color: '#ec4899' },
              ].map((seg) => {
                const isSelected = selectedBucket === seg.key;
                const isDimmed = selectedBucket !== null && !isSelected;
                return (
                  <circle
                    key={seg.key}
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isSelected ? '15' : '12'}
                    strokeDasharray={`${seg.len} ${circumference - seg.len}`}
                    strokeDashoffset={seg.offset}
                    className={`aba-bal-ring-seg${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dimmed' : ''}`}
                    onClick={() => toggleBucket(seg.key)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Filter ${seg.key} budget`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleBucket(seg.key);
                      }
                    }}
                  />
                );
              })}
            </svg>
            <button
              type="button"
              className="aba-bal-ring-center aba-bal-ring-center--btn"
              onClick={cycleCenterBucket}
              title="Tap to switch budget bucket"
            >
              {activeBucketMeta ? (
                <>
                  <img src={activeBucketMeta.icon} alt="" className="aba-bal-ring-bucket-img" />
                  <span className="aba-bal-ring-lbl">{activeBucketMeta.label}</span>
                  <span className="aba-bal-ring-pct">{activeBucketMeta.pct}%</span>
                </>
              ) : (
                <>
                  {isXmas ? (
                    <svg viewBox="0 0 28 28" className="aba-bal-center-svg aba-bal-center-svg--xmas" aria-hidden="true">
                      <defs>
                        <linearGradient id="xmasTreeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#34d399" />
                          <stop offset="100%" stopColor="#059669" />
                        </linearGradient>
                      </defs>
                      <rect x="12" y="21" width="4" height="4" rx="1" fill="#b45309" />
                      <path d="M14 5 L22 14 L18 14 L23 21 L5 21 L10 14 L6 14 Z" fill="url(#xmasTreeGrad)" />
                      <path d="M14 1.5 L15.1 3.8 L17.6 4.1 L15.8 5.8 L16.2 8.3 L14 7.1 L11.8 8.3 L12.2 5.8 L10.4 4.1 L12.9 3.8 Z" fill="#fbbf24" />
                      <circle cx="12" cy="13" r="1.2" fill="#f87171" />
                      <circle cx="16.5" cy="16.5" r="1.2" fill="#7dd3fc" />
                      <circle cx="10.5" cy="18.5" r="1.2" fill="#fbbf24" />
                    </svg>
                  ) : isNaga ? (
                    <img
                      src={activeKhmerEmblem.src}
                      alt=""
                      className="aba-bal-center-svg aba-bal-center-svg--naga"
                      style={{ width: 28, height: 28, objectFit: 'contain' }}
                      draggable={false}
                      aria-hidden="true"
                    />
                  ) : (
                    <svg viewBox="0 0 28 22" className="aba-bal-center-svg" aria-hidden="true">
                      <defs>
                        <linearGradient id="abaCardIconGrad" x1="0" y1="0" x2="1" y2="1">
                          <stop offset="0%" stopColor="#38bdf8" />
                          <stop offset="100%" stopColor="#6366f1" />
                        </linearGradient>
                      </defs>
                      <rect x="1.5" y="2" width="25" height="18" rx="3.5" fill="url(#abaCardIconGrad)" />
                      <rect x="1.5" y="6" width="25" height="3.2" fill="#0f172a" opacity="0.45" />
                      <rect x="4.5" y="12" width="5" height="3.8" rx="1" fill="#fde68a" />
                      <circle cx="21" cy="14" r="2.1" fill="#f472b6" opacity="0.9" />
                      <circle cx="23.2" cy="14" r="2.1" fill="#fbbf24" opacity="0.9" />
                    </svg>
                  )}
                  <span className="aba-bal-ring-lbl">All Budget</span>
                </>
              )}
            </button>
          </div>

          <div className="aba-bal-amounts">
            <span className="aba-bal-kicker">
              {activeBucketMeta ? `${activeBucketMeta.label} Left` : 'Available Balance'}
            </span>
            <div className="aba-bal-usd">
              {hideSalary ? '••••••' : fmtUSD(usdVal)}
            </div>
            <div className="aba-bal-divider" />
            <div className="aba-bal-khr">
              {hideSalary ? '•••• ៛' : fmtKHR(khrVal)}
            </div>
            {user?.phoneNumber && (
              <div className="aba-bal-acct-pill" title="Account Mobile Number">
                <span aria-hidden="true">📱</span>
                <span>{user.phoneNumber}</span>
              </div>
            )}
          </div>
        </div>
        </div>
        </div>

        {/* Bottom-centered Analytics toggle notch */}
        <button
          type="button"
          className={`aba-bal-analytics-toggle ${showAnalytics ? 'is-open' : ''}`}
          onClick={() => setShowAnalytics((prev) => !prev)}
          aria-expanded={showAnalytics}
        >
          <span className="aba-analytics-trigger-inner">
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            <span>{activeBucketMeta ? `Analytics · ${activeBucketMeta.label}` : 'Analytics'}</span>
          </span>
          <svg
            className="aba-bal-chevron"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </button>
      </div>

      {/* Smoothly animated Analytics panel */}
      <div className={`aba-bal-collapse ${showAnalytics ? 'is-open' : ''}`}>
        <div className="aba-bal-collapse-inner">
          <AbaAnalyticsView
            salary={salary}
            totalSpent={totalSpent}
            remaining={remaining}
            allocated={allocated}
            spent={spent}
            expenses={expenses}
            activeExpenses={activeExpenses}
            periodInfo={periodInfo}
            isBimonthly={isBimonthly}
            payrollType={payrollType}
            totalPeriodDays={totalPeriodDays}
            baseCurrency={baseCurrency}
            khrRate={khrRate}
            loading={loading}
            selectedBucket={selectedBucket}
            onClearBucket={() => setSelectedBucket(null)}
          />
        </div>
      </div>

      {/* Default Accounts / Budget Summary shown below when Analytics is collapsed */}
      <div className={`aba-bal-collapse ${!showAnalytics ? 'is-open' : ''}`}>
        <div className="aba-bal-collapse-inner">
          <div className="aba-bal-summary-strip">
            <div className="aba-bal-mini-card">
              <span>{activeBucketMeta ? `${activeBucketMeta.label} Budget` : 'Salary'}</span>
              <strong>{hideSalary ? '••••' : fmtPrimary(activeAllocated)}</strong>
            </div>
            <div className="aba-bal-mini-card">
              <span>Spent</span>
              <strong>{fmtPrimary(activeSpent)}</strong>
            </div>
            <div className="aba-bal-mini-card">
              <span>Daily</span>
              <strong>{hideSalary ? '••••' : fmtPrimary(activeDailyBudget)}</strong>
            </div>
          </div>

          <div className="aba-bal-accounts-section">
            <div className="aba-bal-section-head">
              <span>{isXmas ? '🎁' : isNaga ? '🏛️' : '💼'}</span>
              <span>Accounts</span>
            </div>
            {BUCKETS.map((b) => ({
              ...b,
              label: b.key === 'savings' ? 'Savings & Debt (20%)' : `${b.label} (${b.pct}%)`,
              color: isNaga ? b.color : b.key === 'needs' ? '#38bdf8' : b.key === 'wants' ? '#a855f7' : '#ec4899',
            })).map((acc) => {
              const alloc = allocated?.[acc.key] || 0;
              const sp = spent?.[acc.key] || 0;
              const left = Math.max(0, alloc - sp);
              const isSelected = selectedBucket === acc.key;
              return (
                <button
                  type="button"
                  className={`aba-bal-account-row aba-bal-account-row--btn${isSelected ? ' is-selected' : ''}`}
                  key={acc.key}
                  style={{ borderLeftColor: acc.color }}
                  onClick={() => toggleBucket(acc.key)}
                >
                  <div className="aba-bal-account-left">
                    <img src={acc.icon} alt="" className="aba-bal-account-icon" />
                    <div>
                      <div className="aba-bal-account-name">{acc.label}</div>
                      <div className="aba-bal-account-sub">
                        Spent {fmtPrimary(sp)} of {fmtPrimary(alloc)}
                      </div>
                    </div>
                  </div>
                  <div className="aba-bal-account-amt">
                    {hideSalary ? '••••' : fmtPrimary(left)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
