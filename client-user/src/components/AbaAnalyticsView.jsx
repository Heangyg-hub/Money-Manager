import { useMemo, useState } from 'react';
import { useTheme } from '@shared/context/ThemeContext';
import CATEGORIES from './categories';
import SpendingPredictions from './SpendingPredictions';

const TYPE_META = {
  needs: { label: 'Needs', targetPct: 50, color: '#38bdf8', icon: '/image/wallet.png' },
  wants: { label: 'Wants', targetPct: 30, color: '#a855f7', icon: '/image/dog.png' },
  savings: { label: 'Savings & Debt', targetPct: 20, color: '#ec4899', icon: '/image/piggy-bank.png' },
};

const CAT_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export default function AbaAnalyticsView({
  salary,
  totalSpent,
  remaining,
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
  loading = false,
  selectedBucket = null,
  onClearBucket = null,
}) {
  const [displayCurrency, setDisplayCurrency] = useState(baseCurrency);
  const { theme } = useTheme();
  const isXmas = theme === 'christmas';
  const isNaga = theme === 'naga';
  const getTypeColor = (type) => {
    if (isNaga) {
      if (type === 'needs') return '#b45309';
      if (type === 'wants') return '#9a3412';
      if (type === 'savings') return '#d4a843';
    }
    if (isXmas) {
      if (type === 'needs') return '#34d399';
      if (type === 'wants') return '#fbbf24';
      if (type === 'savings') return '#7dd3fc';
    }
    return TYPE_META[type]?.color || '#38bdf8';
  };
  const getTypeIcon = (type) => {
    if (isNaga) {
      if (type === 'needs') return '/theme-khmer/kbach-khmer-04.svg';
      if (type === 'wants') return '/theme-khmer/kbach-khmer-06.svg';
      if (type === 'savings') return '/theme-khmer/kbach-khmer-40.svg';
    }
    return TYPE_META[type]?.icon || '/image/wallet.png';
  };
  const isKHR = displayCurrency === 'KHR';
  const rate = khrRate || 4000;

  const convert = (val) => {
    const n = Number(val) || 0;
    if (baseCurrency === displayCurrency) return n;
    return baseCurrency === 'USD' && isKHR ? n * rate : n / rate;
  };

  const fmt = (val) => {
    const converted = convert(val);
    if (isKHR) {
      return `៛${Math.round(converted).toLocaleString('en-US')}`;
    }
    return `$${converted.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  const toggleCurrency = () => {
    setDisplayCurrency((prev) => (prev === 'USD' ? 'KHR' : 'USD'));
  };

  const selectedMeta = selectedBucket ? TYPE_META[selectedBucket] || null : null;
  const scopedBudget = selectedMeta ? allocated?.[selectedBucket] || 0 : salary;
  const scopedSpent = selectedMeta ? spent?.[selectedBucket] || 0 : totalSpent;
  const scopedRemaining = selectedMeta
    ? Math.max(0, scopedBudget - scopedSpent)
    : remaining;

  const scopedActiveExpenses = useMemo(() => {
    if (!selectedMeta) return activeExpenses || [];
    return (activeExpenses || []).filter((exp) => {
      const expType = exp.type || CAT_BY_ID[exp.category]?.type || 'needs';
      return expType === selectedBucket;
    });
  }, [activeExpenses, selectedBucket, selectedMeta]);

  const scopedAllExpenses = useMemo(() => {
    if (!selectedMeta) return expenses || [];
    return (expenses || []).filter((exp) => {
      const expType = exp.type || CAT_BY_ID[exp.category]?.type || 'needs';
      return expType === selectedBucket;
    });
  }, [expenses, selectedBucket, selectedMeta]);

  // Donut geometry
  const size = 196;
  const r = 76;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;

  const needsStroke = totalSpent > 0 ? (spent.needs / totalSpent) * circumference : 0;
  const wantsStroke = totalSpent > 0 ? (spent.wants / totalSpent) * circumference : 0;
  const savingsStroke = totalSpent > 0 ? (spent.savings / totalSpent) * circumference : 0;
  const scopedStroke =
    selectedMeta && scopedBudget > 0
      ? Math.min(1, scopedSpent / scopedBudget) * circumference
      : 0;

  const spentPct = scopedBudget > 0 ? Math.min(100, (scopedSpent / scopedBudget) * 100) : 0;
  const leftoverPct = scopedBudget > 0 ? Math.max(0, (scopedRemaining / scopedBudget) * 100) : 0;

  // Group scopedActiveExpenses by category
  const categoryBreakdown = useMemo(() => {
    const map = {};
    for (const exp of scopedActiveExpenses) {
      const key = exp.category || exp.type || 'other';
      if (!map[key]) {
        const meta = CAT_BY_ID[key];
        map[key] = {
          id: key,
          label: meta?.label || exp.category || 'Other',
          icon: meta?.icon || '🧾',
          type: meta?.type || exp.type || 'needs',
          count: 0,
          amount: 0,
        };
      }
      map[key].count += 1;
      map[key].amount += Number(exp.amount) || 0;
    }
    return Object.values(map).sort((a, b) => b.amount - a.amount);
  }, [scopedActiveExpenses]);

  const maxCatAmount = categoryBreakdown.length > 0 ? categoryBreakdown[0].amount : 0;

  if (loading) {
    return (
      <div className="aba-an-page">
        <div className="aba-an-loading">Loading analytics…</div>
      </div>
    );
  }

  return (
    <div className="aba-an-page">
      {/* Top Bar: Period pill + Optional Wallet filter pill + Currency toggle ($ / ៛) */}
      <div className="aba-an-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <div className="aba-an-period-pill">
            <span>📅</span>
            <span>{periodInfo?.label || 'Current Period'}</span>
          </div>
          {selectedMeta && (
            <button
              type="button"
              className="aba-an-period-pill"
              onClick={() => onClearBucket && onClearBucket()}
              title="Show all wallets"
              style={{
                borderColor: `${getTypeColor(selectedBucket)}66`,
                color: getTypeColor(selectedBucket),
                cursor: 'pointer',
              }}
            >
              <span>{selectedMeta.label}</span>
              <span style={{ opacity: 0.8 }}>✕</span>
            </button>
          )}
        </div>
        <button
          type="button"
          className="aba-an-currency-btn"
          onClick={toggleCurrency}
          title={`Switch to ${isKHR ? 'USD ($)' : 'KHR (៛)'}`}
          aria-label={`Switch currency to ${isKHR ? 'USD' : 'KHR'}`}
        >
          {isKHR ? '៛' : '$'}
        </button>
      </div>

      {/* Hero Donut Ring */}
      <div className="aba-an-hero">
        <div className="aba-an-donut-wrap" style={{ width: size, height: size }}>
          <svg width={size} height={size} className="aba-an-donut-svg">
            <circle
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="rgba(148, 163, 184, 0.16)"
              strokeWidth="22"
            />
            {selectedMeta ? (
              scopedStroke > 0 && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={getTypeColor(selectedBucket)}
                  strokeWidth="22"
                  strokeDasharray={`${scopedStroke} ${circumference - scopedStroke}`}
                  strokeDashoffset={0}
                />
              )
            ) : (
              totalSpent > 0 && (
                <>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth="22"
                    strokeDasharray={`${needsStroke} ${circumference - needsStroke}`}
                    strokeDashoffset={0}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke="#a855f7"
                    strokeWidth="22"
                    strokeDasharray={`${wantsStroke} ${circumference - wantsStroke}`}
                    strokeDashoffset={-needsStroke}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill="none"
                    stroke="#ec4899"
                    strokeWidth="22"
                    strokeDasharray={`${savingsStroke} ${circumference - savingsStroke}`}
                    strokeDashoffset={-(needsStroke + wantsStroke)}
                  />
                </>
              )
            )}
          </svg>
          <div className="aba-an-donut-center">
            <span className="aba-an-donut-kicker">
              {selectedMeta ? `${selectedMeta.label} Spent` : 'Total Spent'}
            </span>
            <span className="aba-an-donut-total">{fmt(scopedSpent)}</span>
          </div>
        </div>
      </div>

      {/* 2-Column Money In / Money Out Cards */}
      <div className="aba-an-inout-grid">
        <div className="aba-an-stat-card">
          <div className="aba-an-stat-head">
            <span className="aba-an-arrow-in">↙</span>
            <span>{selectedMeta ? `${selectedMeta.label} Budget` : 'Budget In'}</span>
          </div>
          <div className="aba-an-stat-val">{fmt(scopedBudget)}</div>
          <div className="aba-an-stat-sub aba-an-stat-sub--up">
            {leftoverPct.toFixed(1)}% remaining
          </div>
        </div>

        <div className="aba-an-stat-card">
          <div className="aba-an-stat-head">
            <span className="aba-an-arrow-out">↗</span>
            <span>Money Out</span>
          </div>
          <div className="aba-an-stat-val">{fmt(scopedSpent)}</div>
          <div className="aba-an-stat-sub aba-an-stat-sub--down">
            {spentPct.toFixed(1)}% of budget
          </div>
        </div>
      </div>

      {/* Cashflow Card */}
      <div className="aba-an-card">
        <div className="aba-an-card-title">
          <span className="aba-an-flow-icon">⇄</span>
          <span>{selectedMeta ? `${selectedMeta.label} Cashflow` : 'Cashflow'}</span>
        </div>
        <div className="aba-an-cashflow-body">
          <div className="aba-an-cashflow-left">
            <span className="aba-an-cashflow-lbl">Net Leftover</span>
            <span className="aba-an-cashflow-val">{fmt(scopedRemaining)}</span>
            <span className="aba-an-stat-sub aba-an-stat-sub--up">
              {leftoverPct.toFixed(1)}% left
            </span>
          </div>
          <div className="aba-an-cashflow-bars">
            <div className="aba-an-bar-row">
              <div className="aba-an-bar-labels">
                <span>Budget</span>
                <span>{fmt(scopedBudget)}</span>
              </div>
              <div className="aba-an-bar-track">
                <div
                  className="aba-an-bar-fill aba-an-bar-fill--in"
                  style={{ width: scopedBudget > 0 ? '100%' : '0%' }}
                />
              </div>
            </div>
            <div className="aba-an-bar-row">
              <div className="aba-an-bar-labels">
                <span>Spent</span>
                <span>{fmt(scopedSpent)}</span>
              </div>
              <div className="aba-an-bar-track">
                <div
                  className="aba-an-bar-fill aba-an-bar-fill--out"
                  style={{ width: `${spentPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 50/30/20 Budget Overview */}
      <div className="aba-an-card">
        <div className="aba-an-card-title">
          <span>
            {selectedMeta ? `${selectedMeta.label} Budget Overview` : '50/30/20 Budget Overview'}
          </span>
        </div>
        <div className="aba-an-cat-list">
          {(selectedMeta ? [selectedBucket] : ['needs', 'wants', 'savings']).map((key) => {
            const meta = TYPE_META[key];
            const bucketColor = getTypeColor(key);
            const alloc = allocated?.[key] || 0;
            const sp = spent?.[key] || 0;
            const left = Math.max(0, alloc - sp);
            const usedPct = alloc > 0 ? Math.min(100, (sp / alloc) * 100) : 0;
            const over = alloc > 0 && sp > alloc;
            return (
              <div className="aba-an-cat-item" key={key}>
                <div className="aba-an-cat-icon-box" style={{ borderColor: `${bucketColor}44` }}>
                  <img src={getTypeIcon(key)} alt="" className="aba-an-cat-img" />
                </div>
                <div className="aba-an-cat-main">
                  <div className="aba-an-cat-top">
                    <span className="aba-an-cat-name">
                      {meta.label} <small>({meta.targetPct}%)</small>
                    </span>
                    <span className="aba-an-cat-amt">
                      {fmt(left)} <small>left</small>
                    </span>
                  </div>
                  <div className="aba-an-bar-track">
                    <div
                      className="aba-an-bar-fill"
                      style={{
                        width: `${usedPct}%`,
                        background: over ? '#ef4444' : bucketColor,
                      }}
                    />
                  </div>
                  <div className="aba-an-cat-foot">
                    <span>Spent {fmt(sp)}</span>
                    <span>of {fmt(alloc)}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expense Categories */}
      <div className="aba-an-card">
        <div className="aba-an-card-title">
          <span>Expense Categories</span>
        </div>
        {categoryBreakdown.length === 0 ? (
          <div className="aba-an-empty">
            {selectedMeta
              ? `No ${selectedMeta.label} expenses recorded in this period yet.`
              : 'No expenses recorded in this period yet.'}
          </div>
        ) : (
          <div className="aba-an-cat-list">
            {categoryBreakdown.map((cat) => {
              const color = getTypeColor(cat.type);
              const pct = maxCatAmount > 0 ? Math.max(6, (cat.amount / maxCatAmount) * 100) : 0;
              return (
                <div className="aba-an-cat-item" key={cat.id}>
                  <div className="aba-an-cat-icon-box" style={{ background: `${color}22` }}>
                    <span>{cat.icon}</span>
                  </div>
                  <div className="aba-an-cat-main">
                    <div className="aba-an-cat-top">
                      <span className="aba-an-cat-name">
                        {cat.label} <small>| {cat.count} tx</small>
                      </span>
                      <span className="aba-an-cat-amt">{fmt(cat.amount)}</span>
                    </div>
                    <div className="aba-an-bar-track">
                      <div
                        className="aba-an-bar-fill"
                        style={{ width: `${pct}%`, background: color }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {scopedAllExpenses.length > 0 && scopedBudget > 0 && (
        <SpendingPredictions
          expenses={scopedAllExpenses}
          symbol={isKHR ? '៛' : '$'}
          forecastDays={totalPeriodDays}
          isBimonthly={isBimonthly}
          payrollType={payrollType}
          periodLabel={periodInfo?.label}
          periodBudget={scopedBudget}
          showKHR={isKHR}
          khrRate={rate}
        />
      )}
    </div>
  );
}
