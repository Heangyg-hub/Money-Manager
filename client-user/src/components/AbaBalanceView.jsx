import { useState } from 'react';
import AbaAnalyticsView from './AbaAnalyticsView';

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

  const rate = khrRate || 4000;
  const isBaseKHR = baseCurrency === 'KHR';

  const usdVal = isBaseKHR ? remaining / rate : remaining;
  const khrVal = isBaseKHR ? remaining : remaining * rate;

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
      {/* ABA-style Hero Card (Image 4 layout) */}
      <div className="aba-bal-hero">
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
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="12"
                strokeDasharray={`${needsLen} ${circumference - needsLen}`}
                strokeDashoffset={0}
              />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="#a855f7"
                strokeWidth="12"
                strokeDasharray={`${wantsLen} ${circumference - wantsLen}`}
                strokeDashoffset={-needsLen}
              />
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="#ec4899"
                strokeWidth="12"
                strokeDasharray={`${savingsLen} ${circumference - savingsLen}`}
                strokeDashoffset={-(needsLen + wantsLen)}
              />
            </svg>
            <div className="aba-bal-ring-center">
              <span className="aba-bal-ring-icon">💳</span>
              <span className="aba-bal-ring-lbl">All Budget</span>
            </div>
          </div>

          <div className="aba-bal-amounts">
            <span className="aba-bal-kicker">Available Balance</span>
            <div className="aba-bal-usd">
              {hideSalary ? '••••••' : fmtUSD(usdVal)}
            </div>
            <div className="aba-bal-divider" />
            <div className="aba-bal-khr">
              {hideSalary ? '•••• ៛' : fmtKHR(khrVal)}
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
            <span>Analytics</span>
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
          />
        </div>
      </div>

      {/* Default Accounts / Budget Summary shown below when Analytics is collapsed */}
      <div className={`aba-bal-collapse ${!showAnalytics ? 'is-open' : ''}`}>
        <div className="aba-bal-collapse-inner">
          <div className="aba-bal-summary-strip">
            <div className="aba-bal-mini-card">
              <span>Salary</span>
              <strong>{hideSalary ? '••••' : fmtPrimary(salary)}</strong>
            </div>
            <div className="aba-bal-mini-card">
              <span>Spent</span>
              <strong>{fmtPrimary(totalSpent)}</strong>
            </div>
            <div className="aba-bal-mini-card">
              <span>Daily</span>
              <strong>{hideSalary ? '••••' : fmtPrimary(dailyBudget)}</strong>
            </div>
          </div>

          <div className="aba-bal-accounts-section">
            <div className="aba-bal-section-head">
              <span>💼</span>
              <span>Accounts</span>
            </div>
            {[
              { key: 'needs', label: 'Needs (50%)', color: '#38bdf8', icon: '/image/wallet.png' },
              { key: 'wants', label: 'Wants (30%)', color: '#a855f7', icon: '/image/dog.png' },
              { key: 'savings', label: 'Savings & Debt (20%)', color: '#ec4899', icon: '/image/piggy-bank.png' },
            ].map((acc) => {
              const alloc = allocated?.[acc.key] || 0;
              const sp = spent?.[acc.key] || 0;
              const left = Math.max(0, alloc - sp);
              return (
                <div
                  className="aba-bal-account-row"
                  key={acc.key}
                  style={{ borderLeftColor: acc.color }}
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
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
