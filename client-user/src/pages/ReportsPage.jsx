import React, { useState, useEffect } from "react";
import { ReportsHistorySkeleton } from "../components/DataSkeletons";

const fmt = (v) =>
  `${Number(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} $`;

function formatDate(isoOrDate) {
  if (!isoOrDate) return "—";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatRange(start, end) {
  if (!start || !end) return "";
  return `${formatDate(start + "T12:00:00")} – ${formatDate(end + "T12:00:00")}`;
}

function getBudgetStatus(period) {
  const { salary, totalSpent, remaining } = period;
  if (salary <= 0 && totalSpent > 0) {
    return { key: "no-income", label: "No salary logged", className: "neutral" };
  }
  if (salary <= 0 && totalSpent === 0) {
    return { key: "empty", label: "No activity", className: "neutral" };
  }
  if (remaining >= 0) {
    return { key: "on-budget", label: "On budget", className: "positive" };
  }
  return { key: "over", label: "Over budget", className: "negative" };
}

function categoryMetrics(period) {
  const cats = [
    {
      key: "needs",
      label: "Needs",
      icon: "💳",
      spent: period.needsSpent,
      budget: period.needsBudget,
      fillClass: "needs",
    },
    {
      key: "wants",
      label: "Wants",
      icon: "/image/dog.png",
      iconImg: true,
      spent: period.wantsSpent,
      budget: period.wantsBudget,
      fillClass: "wants",
    },
    {
      key: "savings",
      label: "Savings",
      icon: "/image/piggy-bank.png",
      iconImg: true,
      spent: period.savingsSpent,
      budget: period.savingsBudget,
      fillClass: "savings",
    },
  ];

  const totalSpent = period.totalSpent || 0;

  return cats.map((c) => {
    const budgetPct =
      c.budget > 0 ? Math.min((c.spent / c.budget) * 100, 150) : 0;
    const sharePct =
      totalSpent > 0 ? (c.spent / totalSpent) * 100 : 0;
    const useBudget = c.budget > 0;
    const displayPct = useBudget ? budgetPct : sharePct;
    const overBudget = c.budget > 0 && c.spent > c.budget;

    return {
      ...c,
      displayPct,
      useBudget,
      overBudget,
      pctLabel: useBudget
        ? `${Math.round(Math.min(budgetPct, 999))}% of budget`
        : totalSpent > 0
          ? `${Math.round(sharePct)}% of spending`
          : "No spending",
      barWidth: Math.min(displayPct, 100),
    };
  });
}

export default function ReportsPage() {
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch("/api/report/periods")
      .then((res) => {
        if (!res.ok) throw new Error("Could not load history");
        return res.json();
      })
      .then((data) => {
        setPeriods(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch reports:", err);
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <ReportsHistorySkeleton />;

  return (
    <div
      className="dashboard-view reports-page"
      style={{ animation: "fadeIn 0.5s ease-out" }}
    >
      <div className="header">
        <div className="header-inner">
          <div className="header-brand">
            <h1 className="header-title">📜 Financial History</h1>
            <p className="header-subtitle">
              Review your past budget performance and savings trends
            </p>
          </div>
        </div>
      </div>

      <div className="reports-content-wrap">
        {error ? (
          <div className="empty-state">
            <div className="empty-state-icon">⚠️</div>
            <div className="empty-state-title">Could not load history</div>
            <div className="empty-state-sub">{error}</div>
          </div>
        ) : periods.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📅</div>
            <div className="empty-state-title">No History Yet</div>
            <div className="empty-state-sub">
              Add expenses or claim your salary to build period snapshots
              automatically.
            </div>
          </div>
        ) : (
          <div className="history-grid">
            {periods.map((period) => (
              <HistoryCard key={period.periodKey} period={period} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function HistoryCard({ period }) {
  const status = getBudgetStatus(period);
  const categories = categoryMetrics(period);
  const spentShare =
    period.salary > 0
      ? Math.min((period.totalSpent / period.salary) * 100, 100)
      : period.totalSpent > 0
        ? 100
        : 0;

  return (
    <article className="history-card">
      <header className="history-card-header">
        <div className="history-card-title-block">
          <h2 className="history-period-label">{period.periodLabel}</h2>
          <p className="history-period-dates">
            {formatRange(period.periodStart, period.periodEnd)}
          </p>
        </div>
        <span className={`history-status-badge ${status.className}`}>
          {status.key === "on-budget" && "✓ "}
          {status.key === "over" && "⚠ "}
          {status.label}
        </span>
      </header>

      {period.salary > 0 && (
        <div className="history-utilization">
          <div className="history-utilization-label">
            <span>Budget used</span>
            <span>{Math.round(spentShare)}%</span>
          </div>
          <div className="history-utilization-track">
            <div
              className={`history-utilization-fill ${period.remaining < 0 ? "over" : ""}`}
              style={{ width: `${spentShare}%` }}
            />
          </div>
        </div>
      )}

      <div className="history-main-stats">
        <div className="history-stat">
          <div className="history-stat-label">Salary</div>
          <div className="history-stat-value history-stat-value-lg">
            {fmt(period.salary)}
          </div>
        </div>
        <div className="history-stat">
          <div className="history-stat-label">Spent</div>
          <div className="history-stat-value history-stat-value-lg">
            {fmt(period.totalSpent)}
          </div>
        </div>
        <div className="history-stat">
          <div className="history-stat-label">Remaining</div>
          <div
            className={`history-stat-value history-stat-value-lg ${
              period.remaining >= 0 ? "positive" : "negative"
            }`}
          >
            {fmt(period.remaining)}
          </div>
        </div>
      </div>

      <div className="history-progress-section">
        <div className="history-section-heading">Category breakdown</div>
        {categories.map((cat) => (
          <div
            key={cat.key}
            className={`history-progress-item ${cat.spent === 0 && period.totalSpent > 0 ? "dimmed" : ""}`}
          >
            <div className="history-progress-label">
              <span className="history-progress-cat">
                {cat.iconImg ? (
                  <img
                    src={cat.icon}
                    alt=""
                    className="history-cat-icon"
                    draggable={false}
                  />
                ) : (
                  <span className="history-cat-emoji">{cat.icon}</span>
                )}
                {cat.label}
              </span>
              <span className="history-progress-meta">
                <span className="history-cat-spent">{fmt(cat.spent)}</span>
                <span
                  className={`history-cat-pct ${cat.overBudget ? "over" : ""}`}
                >
                  {cat.pctLabel}
                </span>
              </span>
            </div>
            <div className="history-progress-bar">
              <div
                className={`history-progress-fill ${cat.fillClass} ${cat.overBudget ? "over" : ""}`}
                style={{ width: `${cat.barWidth}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <footer className="history-footer">
        <span>
          {period.expenseCount}{" "}
          {period.expenseCount === 1 ? "transaction" : "transactions"}
        </span>
        <span>Updated {formatDate(period.lastUpdated)}</span>
      </footer>
    </article>
  );
}
