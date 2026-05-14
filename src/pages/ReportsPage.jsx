import React, { useState, useEffect } from "react";
import { ReportsHistorySkeleton } from "../components/DataSkeletons";

const fmt = (v) =>
  `${Number(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} $`;

export default function ReportsPage() {
  const [periods, setPeriods] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/report/periods")
      .then((res) => res.json())
      .then((data) => {
        setPeriods(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to fetch reports:", err);
        setLoading(false);
      });
  }, []);

  if (loading) return <ReportsHistorySkeleton />;

  return (
    <div
      className="dashboard-view"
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
        {periods.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">📅</div>
            <div className="empty-state-title">No History Yet</div>
            <div className="empty-state-sub">
              Start adding expenses to generate period snapshots automatically.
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
  const needsPct =
    period.needsBudget > 0 ? (period.needsSpent / period.needsBudget) * 100 : 0;
  const wantsPct =
    period.wantsBudget > 0 ? (period.wantsSpent / period.wantsBudget) * 100 : 0;
  const savingsPct =
    period.savingsBudget > 0
      ? (period.savingsSpent / period.savingsBudget) * 100
      : 0;

  const isPositive = period.remaining >= 0;

  return (
    <div className="history-card">
      <div className="history-card-header">
        <div>
          <div className="history-period-label">{period.periodLabel}</div>
          <div className="history-period-dates">
            {period.periodStart} to {period.periodEnd}
          </div>
        </div>
        <div
          className={`history-status-badge ${isPositive ? "positive" : "negative"}`}
        >
          {isPositive ? "✅ On Budget" : "⚠️ Over Budget"}
        </div>
      </div>

      <div className="history-main-stats">
        <div className="history-stat">
          <div className="history-stat-label">Salary</div>
          <div className="history-stat-value">{fmt(period.salary)}</div>
        </div>
        <div className="history-stat">
          <div className="history-stat-label">Spent</div>
          <div className="history-stat-value">{fmt(period.totalSpent)}</div>
        </div>
        <div className="history-stat">
          <div className="history-stat-label">Remaining</div>
          <div
            className={`history-stat-value ${isPositive ? "positive" : "negative"}`}
          >
            {fmt(period.remaining)}
          </div>
        </div>
      </div>

      <div className="history-progress-section">
        <div className="history-progress-item">
          <div className="history-progress-label">
            <span>💳 Needs</span>
            <span>{needsPct.toFixed(0)}%</span>
          </div>
          <div className="history-progress-bar">
            <div
              className="history-progress-fill needs"
              style={{ width: `${Math.min(needsPct, 100)}%` }}
            />
          </div>
        </div>
        <div className="history-progress-item">
          <div className="history-progress-label">
            <span className="history-progress-cat">
              <img
                src="/image/dog.png"
                alt=""
                className="history-cat-icon"
                draggable={false}
              />
              Wants
            </span>
            <span>{wantsPct.toFixed(0)}%</span>
          </div>
          <div className="history-progress-bar">
            <div
              className="history-progress-fill wants"
              style={{ width: `${Math.min(wantsPct, 100)}%` }}
            />
          </div>
        </div>
        <div className="history-progress-item">
          <div className="history-progress-label">
            <span className="history-progress-cat">
              <img
                src="/image/piggy-bank.png"
                alt=""
                className="history-cat-icon"
                draggable={false}
              />
              Savings
            </span>
            <span>{savingsPct.toFixed(0)}%</span>
          </div>
          <div className="history-progress-bar">
            <div
              className="history-progress-fill savings"
              style={{ width: `${Math.min(savingsPct, 100)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="history-footer">
        <span>📦 {period.expenseCount} transactions</span>
        <span>
          🕒 Last updated: {new Date(period.lastUpdated).toLocaleDateString()}
        </span>
      </div>
    </div>
  );
}
