import React from "react";
import { useTheme } from "@shared/context/ThemeContext";
import { fmtAmount, fmtKHR } from "../utils/formatters";
import { envelopeLeftover } from "../utils/expenseAffordability";

/* ── BudgetCard ── */
export function BudgetCard({
  type,
  label,
  icon,
  targetPct,
  allocated,
  spent,
  depositedThisPeriod = 0,
  symbol,
  showKHR,
  khrRate,
}) {
  const pct = allocated > 0 ? (spent / allocated) * 100 : 0;
  const fillPct = Math.min(pct, 100);
  const isOver = pct > 100;
  const isWarn = pct >= 80 && pct <= 100;

  let statusLabel = isOver
    ? "⚠ Over budget"
    : isWarn
      ? "⚡ Near limit"
      : "✓ On track";
  let statusClass = isOver ? "over" : isWarn ? "warn" : "ok";

  const rawEnvelopeLeftover = envelopeLeftover(
    allocated,
    spent,
    depositedThisPeriod,
  );
  const leftoverHeroClass =
    rawEnvelopeLeftover > 0
      ? "positive"
      : rawEnvelopeLeftover < 0
        ? "negative"
        : "zero";

  return (
    <div className={`budget-card ${type}`}>
      <div className="budget-card-header">
        <div>
          <div className="budget-card-label">{label}</div>
          <div className="budget-card-target">Target: {targetPct}%</div>
        </div>
        <div className="budget-card-icon">
          {typeof icon === "string" &&
            (icon.startsWith("/") || icon.startsWith("http")) ? (
            <img
              src={icon}
              alt=""
              className="budget-card-icon-img"
              draggable={false}
            />
          ) : (
            icon
          )}
        </div>
      </div>
      <div className="budget-card-leftover-label">
        {rawEnvelopeLeftover < 0 ? "Over budget" : "Leftover"}
      </div>
      <div className="budget-card-leftover-block">
        <div
          className={`budget-card-amount budget-card-leftover-hero ${leftoverHeroClass}`}
        >
          {fmtAmount(rawEnvelopeLeftover, symbol)}
        </div>
        {showKHR && khrRate > 0 && (
          <div className="khr-sub">{fmtKHR(rawEnvelopeLeftover, khrRate)}</div>
        )}
      </div>
      <div className="budget-card-progress-row">
        <span className="budget-card-pct">{pct.toFixed(1)}% used</span>
        <span className={`budget-status-badge ${statusClass}`}>
          {statusLabel}
        </span>
      </div>
      <div className="progress-track">
        <div
          className={`progress-fill ${isOver ? "over" : type}`}
          style={{ width: `${fillPct}%` }}
        />
        <div className="progress-target-marker" style={{ left: "100%" }} />
      </div>
    </div>
  );
}

/* ── PaycheckPlanPanel ── */
export function PaycheckPlanPanel({
  salary,
  symbol,
  totalPeriodDays,
  isBimonthly,
  periodInfo,
  showKHR,
  khrRate,
}) {
  const { theme } = useTheme();
  const isNaga = theme === "naga";
  const needs = salary * 0.5;
  const wants = salary * 0.3;
  const savings = salary * 0.2;
  const days = totalPeriodDays || 1;
  const dailyNeeds = needs / days;
  const dailyWants = wants / days;
  const dailySavings = savings / days;
  const dailyTotal = salary / days;

  const buckets = [
    {
      type: "needs",
      iconSrc: isNaga ? "/theme-khmer/kbach-khmer-04.svg" : "/image/wallet.png",
      label: "Needs",
      pct: 50,
      amount: needs,
      daily: dailyNeeds,
    },
    {
      type: "wants",
      iconSrc: isNaga ? "/theme-khmer/kbach-khmer-41.svg" : "/image/dog.png",
      label: "Wants",
      pct: 30,
      amount: wants,
      daily: dailyWants,
    },
    {
      type: "savings",
      iconSrc: isNaga ? "/theme-khmer/kbach-khmer-40.svg" : "/image/piggy-bank.png",
      label: "Savings",
      pct: 20,
      amount: savings,
      daily: dailySavings,
    },
  ];

  return (
    <div className="paycheck-plan-panel">
      <div className="paycheck-plan-header">
        <span className="paycheck-plan-title">
          📊 {isBimonthly ? "Per-Paycheck" : "Monthly"} 50/30/20 Plan
        </span>
        <span className="paycheck-plan-sub">
          — ~{days} days {isBimonthly ? "per period" : "this month"}
        </span>
      </div>
      <div className="paycheck-plan-grid">
        {buckets.map((b) => (
          <div key={b.type} className={`paycheck-bucket ${b.type}`}>
            <div className="paycheck-bucket-top">
              <div className="paycheck-bucket-head-text">
                <span className="paycheck-bucket-title">{b.label}</span>
                <span className="paycheck-bucket-target">
                  Target: {b.pct}%
                </span>
              </div>
              <span className="paycheck-bucket-emoji">
                {b.iconSrc ? (
                  <img
                    src={b.iconSrc}
                    alt=""
                    className="paycheck-bucket-icon-img"
                    draggable={false}
                  />
                ) : (
                  b.emoji
                )}
              </span>
            </div>
            <div className="paycheck-bucket-amount">
              {fmtAmount(b.amount, symbol)}
            </div>
            {showKHR && khrRate > 0 && (
              <div className="paycheck-bucket-khr">
                {Math.round(b.amount * khrRate).toLocaleString()} ៛
              </div>
            )}
            <div className="paycheck-bucket-daily">
              <span className="daily-tag">Daily limit</span>
              <span className={`daily-value ${b.type}-color`}>
                {fmtAmount(b.daily, symbol)}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="paycheck-plan-footer">
        💡 {isBimonthly ? "Period" : "Monthly"} daily budget:
        <strong>
          {fmtAmount(dailyTotal, symbol)} / day
        </strong>
        <span className="paycheck-plan-footer-note">
          (~{days} days {isBimonthly ? "per period" : "this month"})
        </span>
      </div>
    </div>
  );
}

export function SummaryBar({
  totalBudget,
  remaining,
  symbol,
  dailyBudget,
  daysLeft,
  totalPeriodDays,
  periodLabel,
  isBimonthly,
  showKHR,
  khrRate,
}) {
  const isNeg = remaining < 0;
  const sub = (v) =>
    showKHR && khrRate > 0 ? (
      <div className="khr-sub-sm">{fmtKHR(v, khrRate)}</div>
    ) : null;
  const dayNumber = totalPeriodDays > 0 ? totalPeriodDays - daysLeft + 1 : null;
  return (
    <div className="summary-bar">
      {isBimonthly && periodLabel && (
        <div className="period-pill">
          <span className="period-pill-dot" />
          {periodLabel}
        </div>
      )}
      <div className="summary-item">
        <div className="summary-item-label">
          {isBimonthly ? (
            <>
              Period
              <br />
              Budget
            </>
          ) : (
            "Monthly Budget"
          )}
        </div>
        <div className="summary-item-value">
          {fmtAmount(totalBudget, symbol)}
        </div>
        {sub(totalBudget)}
      </div>
      <div className="summary-divider" />
      <div className="summary-item">
        <div className="summary-item-label">Remaining</div>
        <div
          className={`summary-item-value ${isNeg ? "negative" : "positive"}`}
        >
          {fmtAmount(remaining, symbol)}
        </div>
        {sub(remaining)}
      </div>
      <div className="summary-divider" />
      <div className="summary-item">
        <div className="summary-item-label">Daily Budget</div>
        <div className="summary-item-value">
          {fmtAmount(dailyBudget, symbol)}
        </div>
        {sub(dailyBudget)}
      </div>
      <div className="summary-divider" />
      <div className="summary-item">
        <div className="summary-item-label">Days Left</div>
        <div className="summary-item-value">
          {daysLeft} {daysLeft === 1 ? "day" : "days"}
        </div>
        {totalPeriodDays > 0 && dayNumber !== null && (
          <div className="period-day-progress">
            Day {dayNumber} of {totalPeriodDays}
          </div>
        )}
      </div>
    </div>
  );
}
