import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import SalarySetup, { getBimonthlyPeriod } from "../components/SalarySetup";
import ClaimSalaryButton from "../components/ClaimSalaryButton";
import { DonutChart, WeeklyBarChart } from "../components/Charts";
import CATEGORIES from "../components/categories";
import Sidebar from "@shared/components/Sidebar";
import ProfileAvatar from "@shared/components/ProfileAvatar";
import ProfileModal from "@shared/components/ProfileModal";
import SidebarStorage from "../components/SidebarStorage";
import CurrencyBankPage from "./CurrencyBankPage";
import GoalsView from "../components/GoalsView";
import ReportsPage from "./ReportsPage";
import AbaBalanceView from "../components/AbaBalanceView";
import {
  AddExpenseIcon,
  AccountsIcon,
  GoalsIcon,
  MefRateIcon,
  RulePieIcon,
  HistoryIcon,
  XmasAddExpenseIcon,
  XmasAccountsIcon,
  XmasGoalsIcon,
  XmasMefRateIcon,
  XmasRulePieIcon,
  XmasHistoryIcon,
  ServiceTile,
} from "../components/ServiceIcons";
import { useAuth } from "@shared/context/AuthContext";
import { useTheme } from "@shared/context/ThemeContext";
import Snowfall from "../components/Snowfall";
import XmasLightsParade from "../components/XmasLightsParade";
import {
  BudgetCardSkeleton,
  ChartSkeleton,
  ExpenseListSkeleton,
  FormulaPlanSkeleton,
  SummaryBarSkeleton,
} from "../components/DataSkeletons";
import {
  netPeriodDepositedByCategory,
  detectBankWalletCategoryLegacyHome,
} from "../utils/bankEnvelopePeriod";
import {
  fetchLiveKhrRate,
  formatRateAge,
  getCachedLiveRate,
  getOfflineKhrRate,
} from "../utils/exchangeRateCache";
import { APP_LOGO } from "@shared/constants/branding";
import {
  filterExpensesForPeriod,
  getActivePayPeriod,
  resolveBudgetPeriodView,
} from "../utils/payPeriod";
import SpendingPredictions from "../components/SpendingPredictions";
import {
  analyzeExpenseAffordability,
  computeWalletBalances,
  envelopeLeftover,
  BUDGET_BUCKET_META,
} from "../utils/expenseAffordability";

/* ── helpers ── */
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function fmtAmount(v, symbol) {
  return `${Number(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
}
function fmtKHR(v, rate) {
  if (!rate || rate <= 0) return null;
  const khr = Math.round(Number(v) * rate);
  return `${khr.toLocaleString("en-US")} ៛`;
}
function fmtDate(str) {
  const d = new Date(str + "T00:00:00");
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Local calendar date key (no UTC shift). */
function dateToLocalKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* ── BudgetCard ── */
function BudgetCard({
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

/* ── Notification ── */
let _notifId = 0;
function useNotifications() {
  const [notifs, setNotifs] = useState([]);
  const push = useCallback((msg, kind = "success") => {
    const id = ++_notifId;
    setNotifs((n) => [...n, { id, msg, kind }]);
    setTimeout(() => setNotifs((n) => n.filter((x) => x.id !== id)), 3000);
  }, []);
  return { notifs, push };
}

/* ── ConfirmDialog ── */
function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div
      className="confirm-overlay"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="confirm-dialog">
        <div className="confirm-dialog-icon">🗑️</div>
        <div className="confirm-dialog-title">Delete Expense?</div>
        <div className="confirm-dialog-message">{message}</div>
        <div className="confirm-dialog-actions">
          <button
            className="btn-cancel"
            onClick={onCancel}
            id="btn-cancel-delete"
          >
            Cancel
          </button>
          <button
            className="btn-confirm-delete"
            onClick={onConfirm}
            id="btn-confirm-delete"
          >
            Yes, Delete
          </button>
        </div>
      </div>
    </div>
  );
}

function formatEnteredAmount(amount, currency) {
  const n = Number(amount);
  const formatted = n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return currency === "KHR" ? `${formatted} ៛` : `$${formatted}`;
}

/* ── Bank-style expense confirmation ── */
function ExpenseConfirmDialog({
  preview,
  fundingCheck,
  exchangeRate,
  rateSourceLabel,
  symbol,
  salaryCurrency,
  onConfirm,
  onCancel,
  onGoToBank,
  confirming,
}) {
  const {
    desc,
    categoryIcon,
    categoryLabel,
    date,
    originalAmount,
    originalCurrency,
    budgetAmount,
    needsConversion,
    budgetBucket,
    budgetBucketLabel,
  } = preview;

  const showFundingWarning =
    fundingCheck && !fundingCheck.affordable && fundingCheck.shortfall > 0;
  const canConfirmExpense = fundingCheck?.canConfirm !== false;

  return (
    <div
      className="confirm-overlay expense-confirm-overlay"
      onClick={(e) => e.target === e.currentTarget && !confirming && onCancel()}
    >
      <div
        className="confirm-dialog expense-confirm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="expense-confirm-title"
      >
        <div className="expense-confirm-sheet-handle" aria-hidden="true" />

        <div className="expense-confirm-header">
          <button
            type="button"
            className="expense-confirm-close"
            onClick={onCancel}
            disabled={confirming}
            aria-label="Close"
          >
            ✕
          </button>
          <div className="expense-confirm-header-main">
            <div className="expense-confirm-bank-badge" aria-hidden="true">
              🏦
            </div>
            <div>
              <div className="confirm-dialog-title" id="expense-confirm-title">
                Confirm Transaction
              </div>
              <p className="expense-confirm-sub">
                Review amount and rate before posting.
              </p>
            </div>
          </div>
        </div>

        <div className="expense-confirm-body">
          <div className="expense-confirm-amount-block">
            <span className="expense-confirm-amount-label">Amount</span>
            <div className="expense-confirm-amount-value">
              {formatEnteredAmount(originalAmount, originalCurrency)}
            </div>
            {needsConversion && (
              <div className="expense-confirm-converted">
                ≈ {fmtAmount(budgetAmount, symbol)} in budget ({salaryCurrency})
              </div>
            )}
          </div>

          <div className="expense-confirm-details">
            <div className="expense-confirm-row">
              <span className="expense-confirm-row-label">Exchange rate</span>
              <span className="expense-confirm-row-value">
                1 {salaryCurrency === "KHR" ? "USD" : salaryCurrency} ={" "}
                {exchangeRate.toLocaleString("en-US", {
                  maximumFractionDigits: 2,
                })}{" "}
                ៛
              </span>
            </div>
            <div className="expense-confirm-row">
              <span className="expense-confirm-row-label">Rate source</span>
              <span className="expense-confirm-row-value">{rateSourceLabel}</span>
            </div>
            <div className="expense-confirm-row">
              <span className="expense-confirm-row-label">Description</span>
              <span className="expense-confirm-row-value expense-confirm-row-value--wrap">
                {desc}
              </span>
            </div>
            <div className="expense-confirm-row">
              <span className="expense-confirm-row-label">Category</span>
              <span className="expense-confirm-row-value expense-confirm-row-value--category">
                <span>
                  {categoryIcon} {categoryLabel}
                </span>
                {budgetBucketLabel && (
                  <span
                    className={`expense-confirm-bucket-tag expense-confirm-bucket-tag--${budgetBucket || "needs"}`}
                  >
                    {budgetBucketLabel} wallet
                  </span>
                )}
              </span>
            </div>
            <div className="expense-confirm-row">
              <span className="expense-confirm-row-label">Date</span>
              <span className="expense-confirm-row-value">{fmtDate(date)}</span>
            </div>
            {fundingCheck && (
              <div className="expense-confirm-row">
                <span className="expense-confirm-row-label">
                  {fundingCheck.expenseTypeLabel} leftover
                </span>
                <span
                  className={`expense-confirm-row-value ${fundingCheck.envelopeLeft < 0 ? "expense-confirm-negative" : ""}`}
                >
                  {fmtAmount(fundingCheck.envelopeLeft, symbol)}
                </span>
              </div>
            )}
          </div>

          {showFundingWarning && (
            <div
              className={`expense-funding-warning expense-funding-warning--${fundingCheck.expenseAccent || fundingCheck.expenseType}`}
              role="alert"
            >
              <div className="expense-funding-warning-title">
                Not enough in {fundingCheck.expenseTypeLabel}
              </div>
              <p className="expense-funding-warning-text">
                This <strong>{fundingCheck.expenseTypeLabel}</strong> expense is{" "}
                <strong>{fmtAmount(budgetAmount, symbol)}</strong>. Your{" "}
                {fundingCheck.expenseTypeLabel} envelope has{" "}
                <strong>
                  {fmtAmount(Math.max(0, fundingCheck.envelopeLeft), symbol)}
                </strong>{" "}
                left — you need{" "}
                <strong>{fmtAmount(fundingCheck.shortfall, symbol)}</strong> more.
              </p>
              {fundingCheck.suggestions.length > 0 ? (
                <>
                  <p className="expense-funding-warning-sub">
                    {fundingCheck.fundingHeadline}
                  </p>
                  <p className="expense-funding-warning-hint">
                    {fundingCheck.fundingSubline}
                  </p>
                  <ul className="expense-funding-suggestions">
                    {fundingCheck.suggestions.map((s, idx) => (
                      <li
                        key={`${s.kind}-${s.category}`}
                        className={`expense-funding-suggestion expense-funding-suggestion--${s.category}${idx === 0 ? " expense-funding-suggestion--primary" : ""}`}
                      >
                        <img
                          src={s.iconSrc}
                          alt=""
                          className="expense-funding-suggestion-icon"
                          draggable={false}
                        />
                        <div className="expense-funding-suggestion-body">
                          <div className="expense-funding-suggestion-title">
                            <span className="expense-funding-suggestion-name">
                              Currency Bank · {s.label}
                            </span>
                            <span className="expense-funding-suggestion-amount">
                              {fmtAmount(s.available, symbol)}
                            </span>
                          </div>
                          <p className="expense-funding-suggestion-hint">
                            {s.hint}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="expense-funding-warning-hint">
                  {fundingCheck.fundingSubline} Lower this amount or wait for the
                  next paycheck period.
                </p>
              )}
              {onGoToBank && (
                <button
                  type="button"
                  className="btn-expense-go-bank"
                  onClick={onGoToBank}
                  disabled={confirming}
                >
                  Open {fundingCheck.expenseTypeLabel} in Currency Bank
                </button>
              )}
              <p className="expense-funding-blocked-note">
                This expense cannot be confirmed until your {fundingCheck.expenseTypeLabel}{" "}
                envelope has enough left.
              </p>
            </div>
          )}
        </div>

        <div className="expense-confirm-footer">
          <div className="confirm-dialog-actions expense-confirm-actions">
            <button
              type="button"
              className="btn-confirm-expense"
              onClick={onConfirm}
              disabled={confirming || !canConfirmExpense}
              id="btn-confirm-expense"
              title={
                canConfirmExpense
                  ? undefined
                  : fundingCheck?.blockReason || "Not enough budget for this expense"
              }
            >
              {confirming
                ? "⏳ Processing…"
                : canConfirmExpense
                  ? "Confirm expense"
                  : "Not enough budget"}
            </button>
            <button
              type="button"
              className="btn-cancel"
              onClick={onCancel}
              disabled={confirming}
              id="btn-cancel-expense-confirm"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── PaycheckPlanPanel ── */
function PaycheckPlanPanel({
  salary,
  symbol,
  totalPeriodDays,
  isBimonthly,
  periodInfo,
  showKHR,
  khrRate,
}) {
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
      iconSrc: "/image/wallet.png",
      label: "Needs",
      pct: 50,
      amount: needs,
      daily: dailyNeeds,
    },
    {
      type: "wants",
      iconSrc: "/image/dog.png",
      label: "Wants",
      pct: 30,
      amount: wants,
      daily: dailyWants,
    },
    {
      type: "savings",
      iconSrc: "/image/piggy-bank.png",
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

function SummaryBar({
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

/* ══════════════════════════════════════
   MAIN HOME PAGE
══════════════════════════════════════ */
export default function HomePage() {
  const { user, isAdmin, logout, updateProfile, refreshUser } = useAuth();
  const { theme } = useTheme();
  const now = new Date();

  const [payrollGate, setPayrollGate] = useState(null);

  const [month, setMonth] = useState(() => now.getMonth());
  const [year, setYear] = useState(() => now.getFullYear());
  const [bimonthlyPeriod, setBimonthlyPeriod] = useState(() => {
    return getBimonthlyPeriod(now).period;
  });

  const [salaryInfo, setSalaryInfo] = useState({
    salary: 0,
    currency: "USD",
    symbol: "$",
    payrollType: "monthly",
    showKHR: false,
    customKhrRate: 0,
    useCustomRate: false,
  });
  const [expenses, setExpenses] = useState([]);
  const [bankEntries, setBankEntries] = useState([]);
  const [sortField, setSortField] = useState("date");
  const [sortDir, setSortDir] = useState("desc");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [expenseTab, setExpenseTab] = useState("list");
  /** When set (YYYY-MM-DD), list and spend totals use only that day within the current period/month. */
  const [expenseDayFilterKey, setExpenseDayFilterKey] = useState(null);
  const [expensePage, setExpensePage] = useState(1);
  const [expensePageSize, setExpensePageSize] = useState(10);
  const [activeView, setActiveView] = useState(() => {
    const saved = localStorage.getItem("activeView");
    return saved && saved !== "admin" ? saved : "dashboard";
  });
  const [hideSalary, setHideSalary] = useState(
    () => localStorage.getItem("hideSalary") === "true",
  );

  useEffect(() => {
    localStorage.setItem("activeView", activeView);
  }, [activeView]);

  useEffect(() => {
    localStorage.setItem("hideSalary", hideSalary);
  }, [hideSalary]);

  const [liveKhrRate, setLiveKhrRate] = useState(0);
  const [liveRateFetchedAt, setLiveRateFetchedAt] = useState(null);
  const [liveRateValidDate, setLiveRateValidDate] = useState(null);
  const [rateRefreshing, setRateRefreshing] = useState(false);

  // Hydrate live rate from cache (no API call)
  useEffect(() => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    const cached = getCachedLiveRate(salaryInfo.currency);
    if (cached?.rate) {
      setLiveKhrRate(cached.rate);
      setLiveRateFetchedAt(cached.fetchedAt);
      setLiveRateValidDate(cached.validDate ?? null);
    } else {
      setLiveKhrRate(getOfflineKhrRate(salaryInfo.currency));
      setLiveRateFetchedAt(null);
      setLiveRateValidDate(null);
    }
  }, [salaryInfo.currency]);

  // Auto-fetch live rate only when using API rate and cache is stale
  useEffect(() => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    if (salaryInfo.useCustomRate) return;

    const cached = getCachedLiveRate(salaryInfo.currency);
    if (cached?.rate && cached.fetchedAt && Date.now() - cached.fetchedAt < 24 * 60 * 60 * 1000) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { rate, fetchedAt, validDate } = await fetchLiveKhrRate(salaryInfo.currency);
        if (!cancelled && rate) {
          setLiveKhrRate(rate);
          setLiveRateFetchedAt(fetchedAt);
          setLiveRateValidDate(validDate ?? null);
        }
      } catch (err) {
        console.error("Failed to fetch live KHR rate", err);
        if (!cancelled) {
          setLiveKhrRate(getOfflineKhrRate(salaryInfo.currency));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [salaryInfo.currency, salaryInfo.useCustomRate]);

  // Smart dual-rate: if useCustomRate is on AND a custom rate is set, use it; otherwise use live API
  const effectiveKhrRate = salaryInfo.useCustomRate && salaryInfo.customKhrRate > 0
    ? salaryInfo.customKhrRate
    : liveKhrRate > 0 ? liveKhrRate : 4000;

  /* form state */
  const [form, setForm] = useState({
    desc: "",
    amount: "",
    currency: "USD",
    category: "groceries",
    date: todayISO(),
  });
  const [adding, setAdding] = useState(false);
  const [pendingExpenseConfirm, setPendingExpenseConfirm] = useState(null);
  const [loading, setLoading] = useState(true);

  const { notifs, push } = useNotifications();

  const handleRefreshLiveRate = useCallback(async () => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    setRateRefreshing(true);
    try {
      const { rate, fetchedAt, validDate, fromCache } = await fetchLiveKhrRate(salaryInfo.currency, { force: true });
      if (rate && !fromCache) {
        setLiveKhrRate(rate);
        setLiveRateFetchedAt(fetchedAt);
        setLiveRateValidDate(validDate ?? null);
        push("Live rate updated", "success");
      } else {
        push("Could not refresh live rate", "error");
      }
    } catch (err) {
      console.error("Failed to refresh live rate", err);
      push("Could not refresh live rate", "error");
    } finally {
      setRateRefreshing(false);
    }
  }, [salaryInfo.currency, push]);

  // Removed: useEffect that synced form date to selected month/year
  // Now the date field always defaults to today (todayISO())

  /* load from API */
  const fetchSalary = useCallback(async (m, y) => {
    try {
      const res = await fetch(`/api/salary?month=${m}&year=${y}`);
      if (res.ok) {
        const salaryData = await res.json();
        if (salaryData && Object.keys(salaryData).length > 0) {
          const pType = salaryData.payrollType || "monthly";
          setSalaryInfo({
            salary: salaryData.salary || 0,
            currency: salaryData.currency || "USD",
            symbol: salaryData.symbol || "$",
            payrollType: pType,
            showKHR: salaryData.showKHR || false,
            customKhrRate: salaryData.customKhrRate || 0,
            useCustomRate: salaryData.useCustomRate || false,
          });
          setForm((f) => ({ ...f, currency: salaryData.currency || "USD" }));
          return pType;
        }
      }
    } catch (err) {
      console.error("Failed to fetch salary:", err);
    }
    return "monthly";
  }, []);

  const refreshPayrollGate = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        viewYear: String(year),
        viewMonth: String(month),
        viewBimonthlyPeriod: bimonthlyPeriod || "A",
        today: todayISO(),
      });
      const res = await fetch(`/api/payroll/claim-status?${params}`);
      if (res.ok) setPayrollGate(await res.json());
    } catch (err) {
      console.error("Payroll gate:", err);
    }
  }, [year, month, bimonthlyPeriod]);

  /* load from API */
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const expensesRes = await fetch("/api/expenses");
        if (expensesRes.ok) {
          const expensesData = await expensesRes.json();
          if (Array.isArray(expensesData)) setExpenses(expensesData);
        }
        const bankRes = await fetch("/api/bank");
        if (bankRes.ok) {
          const bankData = await bankRes.json();
          if (Array.isArray(bankData)) setBankEntries(bankData);
        }
        await fetchSalary(month, year);
        await refreshPayrollGate();
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setTimeout(() => setLoading(false), 800); // Slight delay for smooth transition
      }
    }
    fetchData();
  }, [month, year, fetchSalary, refreshPayrollGate]);

  const handleSalarySave = async (newSalaryInfo) => {
    try {
      const payload = { ...newSalaryInfo, month, year };
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save salary info");
      const data = await res.json();
      setSalaryInfo({
        ...newSalaryInfo,
        ...data,
      });

      push("Salary info updated", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const handleToggleKHR = async () => {
    const newVal = !salaryInfo.showKHR;
    const updated = { ...salaryInfo, showKHR: newVal };
    setSalaryInfo(updated);
    try {
      const payload = { ...updated, month, year };
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save preference");
      push(`Khmer Riel (KHR) display ${newVal ? 'enabled' : 'disabled'}`, "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  /* derived — budget uses last claimed period until new paycheck is claimed */
  const symbol = salaryInfo.symbol || "$";
  const monthlySalary = Number(salaryInfo.salary) || 0;
  const isBimonthly = salaryInfo.payrollType === "bimonthly";

  const budgetPeriod = useMemo(
    () =>
      resolveBudgetPeriodView(year, month, bimonthlyPeriod, payrollGate, {
        payrollType: salaryInfo.payrollType || "monthly",
        expenses,
      }),
    [year, month, bimonthlyPeriod, payrollGate, expenses, salaryInfo.payrollType],
  );

  /** Wait for claim status so we do not flash the wrong (empty) calendar period. */
  const dashboardDataReady =
    !loading &&
    (payrollGate !== null || !isBimonthly || monthlySalary <= 0);
  const budgetYear = budgetPeriod.year;
  const budgetMonth = budgetPeriod.month;
  const budgetBimonthly = budgetPeriod.bimonthlyPeriod;
  const periodLockedUntilClaim = budgetPeriod.lockedToLastClaimed;

  /** Header period controls always reflect the live pay period (Period B → month of the 9th). */
  const activeCalendarPeriod = useMemo(() => {
    if (isBimonthly) {
      const ap = payrollGate?.activePeriod;
      if (ap) {
        return {
          year: ap.year,
          month: ap.month,
          bimonthlyPeriod: ap.bimonthlyPeriod || "A",
        };
      }
      const active = getActivePayPeriod("bimonthly", new Date());
      return {
        year: active.year,
        month: active.month,
        bimonthlyPeriod: active.bimonthlyPeriod || "A",
      };
    }
    return {
      year: budgetYear,
      month: budgetMonth,
      bimonthlyPeriod: budgetBimonthly,
    };
  }, [
    isBimonthly,
    payrollGate?.activePeriod,
    budgetYear,
    budgetMonth,
    budgetBimonthly,
  ]);

  useEffect(() => {
    if (!isBimonthly || periodLockedUntilClaim) return;
    const active = getActivePayPeriod("bimonthly", new Date());
    if (
      year !== active.year ||
      month !== active.month ||
      bimonthlyPeriod !== active.bimonthlyPeriod
    ) {
      setYear(active.year);
      setMonth(active.month);
      setBimonthlyPeriod(active.bimonthlyPeriod);
    }
  }, [
    isBimonthly,
    periodLockedUntilClaim,
    payrollGate?.activePeriod?.periodKey,
    year,
    month,
    bimonthlyPeriod,
  ]);

  useEffect(() => {
    if (!budgetPeriod.lockedToLastClaimed) return;
    if (
      year !== budgetYear ||
      month !== budgetMonth ||
      bimonthlyPeriod !== budgetBimonthly
    ) {
      setYear(budgetYear);
      setMonth(budgetMonth);
      setBimonthlyPeriod(budgetBimonthly);
    }
  }, [
    budgetPeriod.lockedToLastClaimed,
    budgetYear,
    budgetMonth,
    budgetBimonthly,
    year,
    month,
    bimonthlyPeriod,
  ]);

  const paycheck = isBimonthly ? monthlySalary / 2 : monthlySalary;

  let periodInfo = null;
  let periodExpenses = [];
  let salary = paycheck;
  let daysLeft = 0;

  if (isBimonthly) {
    if (budgetBimonthly === "A") {
      const start = new Date(budgetYear, budgetMonth, 10);
      const end = new Date(budgetYear, budgetMonth, 24);
      periodInfo = { label: "Period A (10th–24th)", start, end, days: 15 };
    } else {
      // Period B: always from previous month's 25th → current month's 9th
      const start =
        budgetMonth === 0
          ? new Date(budgetYear - 1, 11, 25)
          : new Date(budgetYear, budgetMonth - 1, 25);
      const end = new Date(budgetYear, budgetMonth, 9);
      const ms = end - start;
      const days = Math.round(ms / 86400000) + 1;
      periodInfo = { label: "Period B (25th–9th)", start, end, days };
    }

    periodExpenses = filterExpensesForPeriod(
      expenses,
      "bimonthly",
      budgetYear,
      budgetMonth,
      budgetBimonthly,
      periodInfo.label,
    );

    const todayMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    if (todayMidnight > periodInfo.end) {
      daysLeft = 0;
    } else if (todayMidnight < periodInfo.start) {
      daysLeft = periodInfo.days;
    } else {
      daysLeft = Math.max(
        0,
        Math.round((periodInfo.end - todayMidnight) / 86400000) + 1,
      );
    }
  } else {
    const daysInMonth = new Date(budgetYear, budgetMonth + 1, 0).getDate();
    const today = now.getDate();
    daysLeft =
      budgetMonth === now.getMonth() && budgetYear === now.getFullYear()
        ? Math.max(0, daysInMonth - today + 1)
        : daysInMonth;
  }

  const monthExpenses = filterExpensesForPeriod(
    expenses,
    "monthly",
    budgetYear,
    budgetMonth,
    "A",
    `${MONTHS[budgetMonth]} ${budgetYear}`,
  );

  const activeExpenses = isBimonthly ? periodExpenses : monthExpenses;

  const periodStartDate =
    isBimonthly && periodInfo
      ? periodInfo.start
      : new Date(budgetYear, budgetMonth, 1);
  const periodEndDate =
    isBimonthly && periodInfo
      ? periodInfo.end
      : new Date(budgetYear, budgetMonth + 1, 0);
  const periodDayMinKey = dateToLocalKey(periodStartDate);
  const periodDayMaxKey = dateToLocalKey(periodEndDate);

  const todayKey = todayISO();
  /** Do not allow picking calendar days after today while still respecting period end. */
  const periodDayPickerMaxKey =
    todayKey < periodDayMinKey
      ? periodDayMaxKey
      : todayKey <= periodDayMaxKey
        ? todayKey
        : periodDayMaxKey;

  useEffect(() => {
    const t = todayISO();
    if (t >= periodDayMinKey && t <= periodDayMaxKey) {
      setExpenseDayFilterKey(t);
    } else {
      setExpenseDayFilterKey(null);
    }
  }, [budgetMonth, budgetYear, salaryInfo.payrollType, budgetBimonthly, periodDayMinKey, periodDayMaxKey]);

  const filteredExpenses = expenseDayFilterKey
    ? activeExpenses.filter((e) => e.date === expenseDayFilterKey)
    : activeExpenses;
  const expenseCountLabel = expenseDayFilterKey
    ? `${filteredExpenses.length} transaction${filteredExpenses.length === 1 ? "" : "s"} on ${fmtDate(expenseDayFilterKey)}`
    : `${activeExpenses.length} transactions this ${isBimonthly ? "period" : "month"}`;
  const allocated = {
    needs: salary * 0.5,
    wants: salary * 0.3,
    savings: salary * 0.2,
  };

  /** Full period/month totals — never use the expense list day filter here. */
  const spent = activeExpenses.reduce(
    (acc, e) => {
      acc[e.type] = (acc[e.type] || 0) + e.amount;
      return acc;
    },
    { needs: 0, wants: 0, savings: 0 },
  );
  const totalSpent = spent.needs + spent.wants + spent.savings;

  /** Sum for the expense table footer (respects day filter when active). */
  const spentInExpenseView = filteredExpenses.reduce(
    (acc, e) => {
      acc[e.type] = (acc[e.type] || 0) + e.amount;
      return acc;
    },
    { needs: 0, wants: 0, savings: 0 },
  );
  const totalSpentInExpenseView =
    spentInExpenseView.needs +
    spentInExpenseView.wants +
    spentInExpenseView.savings;
  /** Total unspent from the paycheck (ignores bank deposits). */
  const grossUnspent = salary - totalSpent;

  // Calculate leftover by category and deposits for current period
  const periodLabel =
    isBimonthly && periodInfo ? periodInfo.label : `${MONTHS[budgetMonth]} ${budgetYear}`;
  const periodDeposits = netPeriodDepositedByCategory(
    bankEntries,
    periodLabel,
    detectBankWalletCategoryLegacyHome,
  );

  const categoryLeftover = {
    needs: Math.max(0, allocated.needs - spent.needs),
    wants: Math.max(0, allocated.wants - spent.wants),
    savings: Math.max(0, allocated.savings - spent.savings),
  };

  const showBudgetCard = (type) =>
    envelopeLeftover(
      allocated[type],
      spent[type],
      periodDeposits[type] || 0,
    ) > 0;

  /** Unspent allocation still available in envelopes (not yet moved to the bank).
   *  Clamp periodDeposits to >= 0: envelope-return withdrawals must not inflate remaining. */
  const availableLeftoverByCategory = {
    needs: Math.max(0, categoryLeftover.needs - Math.max(0, periodDeposits.needs || 0)),
    wants: Math.max(0, categoryLeftover.wants - Math.max(0, periodDeposits.wants || 0)),
    savings: Math.max(
      0,
      categoryLeftover.savings - Math.max(0, periodDeposits.savings || 0),
    ),
  };
  const envelopeRemaining =
    availableLeftoverByCategory.needs +
    availableLeftoverByCategory.wants +
    availableLeftoverByCategory.savings;

  const walletBalances = useMemo(
    () => computeWalletBalances(bankEntries),
    [bankEntries],
  );

  /** Summary bar remaining: never exceed grossUnspent so cross-category overspending
   *  is correctly reflected even when individual envelopes still show leftover. */
  const dashboardRemaining =
    grossUnspent < 0 ? grossUnspent : Math.min(grossUnspent, envelopeRemaining);

  // Period progress: total days and how many have passed
  const totalPeriodDays =
    isBimonthly && periodInfo
      ? periodInfo.days
      : new Date(budgetYear, budgetMonth + 1, 0).getDate();
  const dailyBudget =
    daysLeft > 0 ? dashboardRemaining / daysLeft : 0;

  /* sorting */
  const sortedExpenses = [...filteredExpenses].sort((a, b) => {
    let va = a[sortField],
      vb = b[sortField];
    if (sortField === "date") {
      va = va.replace(/-/g, "");
      vb = vb.replace(/-/g, "");
    }
    if (sortField === "amount") {
      va = Number(va);
      vb = Number(vb);
    }
    return sortDir === "asc" ? (va > vb ? 1 : -1) : va < vb ? 1 : -1;
  });

  const totalExpensePages = Math.max(
    1,
    Math.ceil(sortedExpenses.length / expensePageSize),
  );
  const currentExpensePage = Math.min(expensePage, totalExpensePages);
  const pageOffset = (currentExpensePage - 1) * expensePageSize;
  const pageItems = sortedExpenses.slice(
    pageOffset,
    pageOffset + expensePageSize,
  );

  useEffect(() => {
    setExpensePage(1);
  }, [expenseDayFilterKey, expensePageSize, filteredExpenses.length]);

  useEffect(() => {
    if (expensePage > totalExpensePages) setExpensePage(1);
  }, [totalExpensePages, expensePage]);

  function toggleSort(field) {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortField(field);
      setSortDir("desc");
    }
  }

  function buildExpensePayload(formData) {
    const cat = CATEGORIES.find((c) => c.id === formData.category);
    let finalAmount = Number(formData.amount);
    const effectiveRate = effectiveKhrRate;

    if (formData.currency === "KHR" && salaryInfo.currency === "USD") {
      finalAmount = finalAmount / effectiveRate;
    } else if (formData.currency === "USD" && salaryInfo.currency === "KHR") {
      finalAmount = finalAmount * effectiveRate;
    }

    const expDate = new Date(formData.date + "T00:00:00");
    let expMonth = expDate.getMonth();
    let expYear = expDate.getFullYear();
    let expPeriodLabel = "";

    if (salaryInfo.payrollType === "bimonthly") {
      const p = getBimonthlyPeriod(expDate);
      expPeriodLabel = p.label;
      expMonth = p.end.getMonth();
      expYear = p.end.getFullYear();
    } else {
      expPeriodLabel = `${MONTHS[expMonth]} ${expYear}`;
    }

    const newExp = {
      id: Date.now(),
      desc: formData.desc.trim(),
      amount: finalAmount,
      originalAmount: Number(formData.amount),
      originalCurrency: formData.currency,
      category: formData.category,
      categoryLabel: cat?.label || formData.category,
      categoryIcon: cat?.icon || "💸",
      type: cat?.type || "needs",
      date: formData.date,
      month: expMonth,
      year: expYear,
      periodLabel: expPeriodLabel,
    };

    const needsConversion = formData.currency !== salaryInfo.currency;

    return {
      newExp,
      preview: {
        desc: newExp.desc,
        categoryIcon: newExp.categoryIcon,
        categoryLabel: newExp.categoryLabel,
        date: newExp.date,
        originalAmount: newExp.originalAmount,
        originalCurrency: newExp.originalCurrency,
        budgetAmount: finalAmount,
        needsConversion,
        budgetBucket: newExp.type,
        budgetBucketLabel: BUDGET_BUCKET_META[newExp.type]?.label || newExp.type,
      },
    };
  }

  /* add expense — open bank-style confirmation first */
  function handleAdd(e) {
    e.preventDefault();
    if (!form.desc.trim() || !form.amount || Number(form.amount) <= 0) {
      push("Please fill all fields correctly.", "error");
      return;
    }
    const { newExp, preview } = buildExpensePayload(form);
    const fundingCheck = analyzeExpenseAffordability({
      expenseType: newExp.type,
      budgetAmount: preview.budgetAmount,
      allocated,
      spent,
      periodDeposits,
      walletBalances,
    });
    setPendingExpenseConfirm({ newExp, preview, fundingCheck });
  }

  function goToCurrencyBankFromConfirm() {
    setPendingExpenseConfirm(null);
    setActiveView("bank");
  }

  async function confirmAddExpense() {
    if (!pendingExpenseConfirm) return;
    const { newExp, fundingCheck } = pendingExpenseConfirm;
    if (fundingCheck && fundingCheck.canConfirm === false) {
      push(
        fundingCheck.blockReason ||
          "Not enough budget left in this category for this expense.",
        "error",
      );
      return;
    }
    setAdding(true);

    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newExp),
      });
      if (!res.ok) throw new Error("Failed to add expense");
      const savedExp = await res.json();
      setExpenses((prev) => [savedExp, ...prev]);
      setForm({
        desc: "",
        amount: "",
        currency: salaryInfo.currency || "USD",
        category: "groceries",
        date: todayISO(),
      });
      setPendingExpenseConfirm(null);
      setExpenseTab("list");
      push(
        `Added "${savedExp.desc}" — ${fmtAmount(savedExp.amount, symbol)}`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setAdding(false);
    }
  }

  /* delete */
  function askDelete(exp) {
    setConfirmDelete(exp);
  }
  async function doDelete() {
    try {
      const res = await fetch(`/api/expenses/${confirmDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setExpenses((prev) => prev.filter((e) => e.id !== confirmDelete.id));
      push(`Deleted "${confirmDelete.desc}"`, "info");
      setConfirmDelete(null);
    } catch (err) {
      push(err.message, "error");
    }
  }

  /* reset data */
  async function handleResetData() {
    const confirmed = window.confirm(
      "Are you sure you want to reset all your data? This will permanently delete all your expenses, currency bank entries, saving goals, period snapshots, and salary settings. This action cannot be undone."
    );
    if (!confirmed) return;

    try {
      const res = await fetch("/api/auth/reset-data", {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.message || "Failed to reset data");
      }
      push("All your data has been reset successfully. Starting from zero!", "success");
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err) {
      push(err.message, "error");
    }
  }

  /* edit */
  function startEdit(exp) {
    setEditingId(exp.id);
    setEditValues({
      desc: exp.desc,
      amount: exp.originalAmount || exp.amount,
      currency: exp.originalCurrency || salaryInfo.currency || "USD",
      category: exp.category,
      date: exp.date,
    });
  }
  async function saveEdit(id) {
    const cat = CATEGORIES.find((c) => c.id === editValues.category);

    let finalAmount = Number(editValues.amount);
    const effectiveRate = effectiveKhrRate;

    if (editValues.currency === "KHR" && salaryInfo.currency === "USD") {
      finalAmount = finalAmount / effectiveRate;
    } else if (editValues.currency === "USD" && salaryInfo.currency === "KHR") {
      finalAmount = finalAmount * effectiveRate;
    }

    // Calculate period info for the backend reports
    const expDate = new Date(editValues.date + "T00:00:00");
    let expMonth = expDate.getMonth();
    let expYear = expDate.getFullYear();
    let expPeriodLabel = "";

    if (salaryInfo.payrollType === "bimonthly") {
      const p = getBimonthlyPeriod(expDate);
      expPeriodLabel = p.label;
      expMonth = p.end.getMonth();
      expYear = p.end.getFullYear();
    } else {
      expPeriodLabel = `${MONTHS[expMonth]} ${expYear}`;
    }

    const updatedData = {
      desc: editValues.desc,
      amount: finalAmount,
      originalAmount: Number(editValues.amount),
      originalCurrency: editValues.currency,
      category: editValues.category,
      categoryLabel: cat?.label || editValues.category,
      categoryIcon: cat?.icon || "💸",
      type: cat?.type || "needs",
      date: editValues.date,
      // Stamping for reports
      month: expMonth,
      year: expYear,
      periodLabel: expPeriodLabel,
    };

    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedData),
      });
      if (!res.ok) throw new Error("Failed to update");
      const updatedExp = await res.json();

      setExpenses((prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...updatedExp } : e)),
      );
      setEditingId(null);
      push("Expense updated!", "success");
    } catch (err) {
      push(err.message, "error");
    }
  }

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  const renderBudgetSettings = () => (
    <div className="profile-budget-settings">
      <div className="header-period-row">
        <div className="budget-input-group">
          <label className="budget-input-label">Period Date</label>
          <input
            type="month"
            className="select-input"
            value={`${activeCalendarPeriod.year}-${String(activeCalendarPeriod.month + 1).padStart(2, "0")}`}
            disabled={isBimonthly || periodLockedUntilClaim}
            readOnly={isBimonthly}
            title={
              isBimonthly
                ? "Period date is set automatically from your pay schedule"
                : periodLockedUntilClaim
                  ? "Claim your paycheck to open the new pay period"
                  : undefined
            }
            onChange={(e) => {
              if (isBimonthly || periodLockedUntilClaim) return;
              const [y, m] = e.target.value.split("-");
              if (y && m) {
                setYear(Number(y));
                setMonth(Number(m) - 1);
              }
            }}
            style={{
              paddingRight: 12,
              backgroundImage: "none",
              cursor:
                isBimonthly || periodLockedUntilClaim
                  ? "not-allowed"
                  : undefined,
              opacity: isBimonthly || periodLockedUntilClaim ? 0.8 : 1,
            }}
          />
        </div>
        {isBimonthly && (
          <div className="budget-input-group">
            <label className="budget-input-label">Period (Auto)</label>
            <select
              className="select-input"
              value={activeCalendarPeriod.bimonthlyPeriod}
              disabled
              style={{ cursor: "not-allowed", opacity: 0.8 }}
            >
              <option value="A">10th – 24th</option>
              <option value="B">25th – 9th</option>
            </select>
          </div>
        )}
      </div>
      <div className="budget-input-group">
        <label className="budget-input-label">Salary</label>
        <div className="salary-control-row">
          <SalarySetup
            salary={salaryInfo.salary}
            currency={salaryInfo.currency}
            payrollType={salaryInfo.payrollType}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveKhrRate}
            onSave={handleSalarySave}
            hideSalary={hideSalary}
          />
          <button
            type="button"
            className="hide-salary-toggle"
            onClick={() => setHideSalary(!hideSalary)}
            title={hideSalary ? "Show Salary" : "Hide Salary"}
          >
            {hideSalary ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const renderBudgetOverviewAndAnalytics = () => (
    <>
      {/* BUDGET CARDS */}
      {(loading || !dashboardDataReady || salary > 0) && (
        <div>
          <div className="section-header-row">
            <p className="section-title" style={{ marginBottom: 0 }}>
              Budget Overview
              {!loading && isBimonthly && periodInfo && (
                <span className="section-period-tag">
                  {periodInfo.label}
                </span>
              )}
            </p>
          </div>
          <div className="budget-cards-grid">
            {loading || !dashboardDataReady ? (
              <>
                <BudgetCardSkeleton />
                <BudgetCardSkeleton />
                <BudgetCardSkeleton />
              </>
            ) : (
              <>
                {showBudgetCard("needs") && (
                  <BudgetCard
                    type="needs"
                    label="Needs"
                    icon="/image/wallet.png"
                    targetPct={50}
                    allocated={allocated.needs}
                    spent={spent.needs}
                    depositedThisPeriod={periodDeposits.needs || 0}
                    symbol={symbol}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                )}
                {showBudgetCard("wants") && (
                  <BudgetCard
                    type="wants"
                    label="Wants"
                    icon="/image/dog.png"
                    targetPct={30}
                    allocated={allocated.wants}
                    spent={spent.wants}
                    depositedThisPeriod={periodDeposits.wants || 0}
                    symbol={symbol}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                )}
                {showBudgetCard("savings") && (
                  <BudgetCard
                    type="savings"
                    label="Savings & Debt"
                    icon="/image/piggy-bank.png"
                    targetPct={20}
                    allocated={allocated.savings}
                    spent={spent.savings}
                    depositedThisPeriod={periodDeposits.savings || 0}
                    symbol={symbol}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* CHARTS */}
      <div>
        <p className="section-title">
          Analytics
          {!loading && periodInfo && (
            <span className="section-period-tag">{periodInfo.label}</span>
          )}
        </p>
        {dashboardDataReady && periodLockedUntilClaim && (
          <p
            style={{
              margin: "0 0 12px",
              fontSize: "0.85rem",
              color: "var(--text-muted, #94a3b8)",
            }}
          >
            Showing your previous period
            {periodInfo ? ` (${periodInfo.label})` : ""} — including
            spending you already recorded. Claim your paycheck to start the
            new period.
            {activeExpenses.length === 0 && (
              <> No expenses found for this period in your records.</>
            )}
          </p>
        )}
        <div className="charts-grid">
          {loading || !dashboardDataReady ? (
            <>
              <ChartSkeleton />
              <ChartSkeleton />
            </>
          ) : (
            <>
              <div className="chart-card">
                <div className="chart-card-title">Budget Breakdown</div>
                <div className="chart-card-sub">
                  50/30/20 Rule Distribution
                </div>
                <DonutChart
                  needs={spent.needs}
                  wants={spent.wants}
                  savings={spent.savings}
                  total={totalSpent}
                  symbol={symbol}
                  allocated={allocated}
                />
              </div>
              <div className="chart-card">
                <div className="chart-card-title">Weekly Spending</div>
                <div className="chart-card-sub">
                  Breakdown by category
                </div>
                <WeeklyBarChart
                  expenses={activeExpenses}
                  periodStart={
                    isBimonthly && periodInfo ? periodInfo.start : null
                  }
                  symbol={symbol}
                />
              </div>
            </>
          )}
        </div>
        {dashboardDataReady && expenses.length > 0 && salary > 0 && (
          <div style={{ marginTop: 24 }}>
            <SpendingPredictions
              expenses={expenses}
              symbol={symbol}
              forecastDays={totalPeriodDays}
              isBimonthly={isBimonthly}
              payrollType={salaryInfo.payrollType}
              periodLabel={periodInfo?.label}
              periodBudget={salary}
              showKHR={salaryInfo.showKHR}
              khrRate={effectiveKhrRate}
            />
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="app-container">
      <Snowfall />
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        user={user}
        onLogout={logout}
        hideMobileBottomNav
        renderExtra={(collapsed) => <SidebarStorage collapsed={collapsed} />}
        renderProfileSettings={renderBudgetSettings}
      />

      <div className="main-content">
        {/* NOTIFICATIONS */}
        <div className="notification-container">
          {notifs.map((n) => (
            <div key={n.id} className={`notification ${n.kind}`}>
              {n.kind === "success" ? "✅" : n.kind === "error" ? "❌" : "ℹ️"}{" "}
              {n.msg}
            </div>
          ))}
        </div>

        {/* CONFIRM DIALOG */}
        {confirmDelete && (
          <ConfirmDialog
            message={`"${confirmDelete.desc}" — ${fmtAmount(confirmDelete.amount, symbol)}`}
            onConfirm={doDelete}
            onCancel={() => setConfirmDelete(null)}
          />
        )}

        {pendingExpenseConfirm && (
          <ExpenseConfirmDialog
            preview={pendingExpenseConfirm.preview}
            fundingCheck={pendingExpenseConfirm.fundingCheck}
            exchangeRate={effectiveKhrRate}
            rateSourceLabel={
              salaryInfo.useCustomRate && salaryInfo.customKhrRate > 0
                ? "Custom business rate"
                : "Live API rate"
            }
            symbol={symbol}
            salaryCurrency={salaryInfo.currency || "USD"}
            onConfirm={confirmAddExpense}
            onCancel={() => !adding && setPendingExpenseConfirm(null)}
            onGoToBank={goToCurrencyBankFromConfirm}
            confirming={adding}
          />
        )}

        {/* MOBILE SUB-PAGE BACK BAR (< 1024px) */}
        {activeView !== "dashboard" && (
          <div className="mobile-subpage-bar">
            <button
              type="button"
              className="mobile-subpage-back"
              onClick={() => setActiveView("dashboard")}
            >
              <span>‹</span>
              <span>Home</span>
            </button>
            <span className="mobile-subpage-title">
              {activeView === "bank"
                ? "Accounts"
                : activeView === "expenses"
                  ? "Expenses"
                  : activeView === "goals"
                    ? "Saving Goals"
                    : activeView === "history"
                      ? "Financial History"
                      : activeView === "formula"
                        ? "50/30/20 Plan"
                        : activeView === "balance"
                          ? "Account Balance"
                          : activeView === "analytics"
                            ? "Analytics"
                          : activeView === "profile"
                            ? "My Profile"
                            : "Exchange Rate"}
            </span>
          </div>
        )}

        {/* GLOBAL HEADER */}
        {(activeView === "dashboard" || activeView === "expenses") && (
          <div className={`header ${activeView === "dashboard" ? "header--dashboard-desktop" : ""}`}>
            <div className="header-inner">
              <div className="header-brand">
                <div
                  style={{ display: "flex", alignItems: "center", gap: "12px" }}
                >
                  <img src={APP_LOGO} alt="" className="header-logo" />
                  <h1 className="header-title">
                    {activeView === "dashboard"
                      ? "My Finance Manager"
                      : "Expense Management"}
                  </h1>
                </div>
                <p className="header-subtitle">
                  {activeView === "dashboard"
                    ? "Track your spending using the 50/30/20 budget rule — Needs · Wants · Savings & Debt"
                    : "Manage your transactions and monitor your spending limits"}
                </p>
              </div>
              {activeView === "dashboard" && !loading && salary > 0 && (
                <div className="header-controls">
                  <ClaimSalaryButton
                    payrollType={salaryInfo.payrollType}
                    viewYear={budgetYear}
                    viewMonth={budgetMonth}
                    viewBimonthlyPeriod={budgetBimonthly}
                    push={push}
                    onClaimed={async (data) => {
                      const ap = data.activePeriod;
                      if (ap) {
                        setYear(ap.year);
                        setMonth(ap.month);
                        if (ap.bimonthlyPeriod) setBimonthlyPeriod(ap.bimonthlyPeriod);
                      }
                      await refreshPayrollGate();
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* DASHBOARD VIEW */}
        {activeView === "dashboard" && (
          <div className="dashboard-view">
            {/* ABA / AC STYLE MOBILE HOME (< 640px) */}
            <div className="aba-mobile-home">
              <div className="aba-mobile-topbar">
                <button
                  type="button"
                  className="aba-mobile-user"
                  onClick={() => setActiveView("profile")}
                  title="Open Profile & Settings"
                >
                  <span className="aba-mobile-avatar-wrap">
                    <ProfileAvatar
                      avatarUrl={user?.avatarUrl}
                      name={user?.displayName || user?.username || "User"}
                      role={user?.role}
                    />
                    {theme === "christmas" && (
                      <svg viewBox="0 0 28 24" className="xmas-santa-hat" aria-hidden="true">
                        <path d="M4 19 C7 7 18 3 23 11 L20 19 Z" fill="#dc2626" />
                        <rect x="2" y="17" width="20" height="5" rx="2.5" fill="#f8fafc" />
                        <circle cx="24" cy="11" r="3" fill="#f8fafc" />
                      </svg>
                    )}
                  </span>
                  <div className="aba-mobile-greeting">
                    <div className="aba-mobile-hello">
                      Hello, {user?.displayName || user?.username || "User"}!
                    </div>
                    <div className="aba-mobile-period">
                      {periodInfo?.label ||
                        `${new Date(activeCalendarPeriod.year, activeCalendarPeriod.month).toLocaleString("en-US", { month: "short", year: "numeric" })}`}
                    </div>
                  </div>
                </button>
                <div className="aba-mobile-top-actions">
                  <button
                    type="button"
                    className="aba-icon-btn"
                    onClick={() => setHideSalary((h) => !h)}
                    title={hideSalary ? "Show Balance" : "Hide Balance"}
                    aria-label={hideSalary ? "Show Balance" : "Hide Balance"}
                  >
                    {hideSalary ? "🙈" : "👁️"}
                  </button>
                  {activeView === "dashboard" && !loading && salary > 0 && (
                    <ClaimSalaryButton
                      payrollType={salaryInfo.payrollType}
                      viewYear={budgetYear}
                      viewMonth={budgetMonth}
                      viewBimonthlyPeriod={budgetBimonthly}
                      push={push}
                      onClaimed={async (data) => {
                        const ap = data.activePeriod;
                        if (ap) {
                          setYear(ap.year);
                          setMonth(ap.month);
                          if (ap.bimonthlyPeriod) setBimonthlyPeriod(ap.bimonthlyPeriod);
                        }
                        await refreshPayrollGate();
                      }}
                    />
                  )}
                </div>
              </div>

              <XmasLightsParade />

              <div
                className="aba-hero-card aba-hero-card--clickable"
                role="button"
                tabIndex={0}
                onClick={() => setActiveView("balance")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveView("balance");
                  }
                }}
              >
                {theme === "christmas" && (
                  <svg
                    viewBox="0 0 320 20"
                    preserveAspectRatio="none"
                    className="xmas-hero-snow"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,0 L320,0 L320,7 Q300,15 280,8 T240,10 T200,7 T160,12 T120,8 T80,11 T40,7 T0,10 Z"
                      fill="#f8fafc"
                    />
                  </svg>
                )}
                <div className="aba-hero-top">
                  <span className="aba-hero-label">Available Balance</span>
                  <span className="aba-hero-badge">
                    {salaryInfo.currency || "USD"} ›
                  </span>
                </div>
                {loading || !dashboardDataReady ? (
                  <div className="aba-hero-amount">…</div>
                ) : salary > 0 ? (
                  <>
                    <div className="aba-hero-amount">
                      {hideSalary ? "••••••" : fmtAmount(dashboardRemaining, symbol)}
                    </div>
                    <div className="aba-hero-khr">
                      {hideSalary
                        ? "•••• ៛"
                        : salaryInfo.currency === "KHR"
                          ? `${(dashboardRemaining / (effectiveKhrRate || 4000)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
                          : fmtKHR(dashboardRemaining, effectiveKhrRate)}
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="aba-hero-empty"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveView("profile");
                    }}
                  >
                    Tap here to set your salary &amp; period
                  </button>
                )}

                <div className="aba-hero-metrics">
                  <div className="aba-hero-metric">
                    <span className="aba-hero-metric-lbl">Salary</span>
                    <span className="aba-hero-metric-val">
                      {hideSalary ? "••••" : fmtAmount(salary, symbol)}
                    </span>
                  </div>
                  <div className="aba-hero-metric">
                    <span className="aba-hero-metric-lbl">Spent</span>
                    <span className="aba-hero-metric-val">
                      {fmtAmount(totalSpent, symbol)}
                    </span>
                  </div>
                  <div className="aba-hero-metric">
                    <span className="aba-hero-metric-lbl">Daily</span>
                    <span className="aba-hero-metric-val">
                      {hideSalary ? "••••" : fmtAmount(dailyBudget, symbol)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="aba-services-grid" aria-label="Quick Services">
                {[
                  { view: "expenses", label: "Add Expense", Icon: AddExpenseIcon, XmasIcon: XmasAddExpenseIcon },
                  { view: "bank", label: "Accounts", Icon: AccountsIcon, XmasIcon: XmasAccountsIcon },
                  { view: "goals", label: "Goals", Icon: GoalsIcon, XmasIcon: XmasGoalsIcon },
                  { view: "exchange", label: "MEF Rate", Icon: MefRateIcon, XmasIcon: XmasMefRateIcon },
                  { view: "formula", label: "50/30/20", Icon: RulePieIcon, XmasIcon: XmasRulePieIcon },
                  { view: "history", label: "History", Icon: HistoryIcon, XmasIcon: XmasHistoryIcon },
                ].map(({ view, label, Icon, XmasIcon }) => (
                  <ServiceTile
                    key={view}
                    label={label}
                    Icon={Icon}
                    XmasIcon={XmasIcon}
                    onClick={() => setActiveView(view)}
                  />
                ))}
              </div>
            </div>
            {dashboardDataReady &&
              periodLockedUntilClaim &&
              payrollGate?.canClaim &&
              payrollGate?.activePeriod?.periodLabel && (
                <div
                  className="payroll-gate-banner"
                  role="status"
                  style={{
                    marginBottom: 12,
                    padding: "10px 14px",
                    borderRadius: 8,
                    background: "rgba(251, 191, 36, 0.12)",
                    border: "1px solid rgba(251, 191, 36, 0.35)",
                    color: "var(--text-primary, #e8eaed)",
                    fontSize: "0.9rem",
                  }}
                >
                  {payrollGate.skippedPeriodsCount > 1 ? (
                    <>
                      You missed <strong>{payrollGate.skippedPeriodsCount}</strong>{" "}
                      paychecks — tap the bell and <strong>Claim</strong> once to
                      start <strong>{payrollGate.activePeriod.periodLabel}</strong>{" "}
                      fresh. Until then, everything stays on your last claimed
                      period (no new budget).
                    </>
                  ) : (
                    <>
                      New pay period is ready — use the bell icon and tap{" "}
                      <strong>Claim</strong> to start{" "}
                      <strong>{payrollGate.activePeriod.periodLabel}</strong>.
                      Until then, the dashboard stays on your last claimed period.
                    </>
                  )}
                </div>
              )}
            {/* SUMMARY BAR */}
            {loading || !dashboardDataReady ? (
              <SummaryBarSkeleton />
            ) : (
              salary > 0 && (
                <SummaryBar
                  totalBudget={salary}
                  remaining={dashboardRemaining}
                  symbol={symbol}
                  dailyBudget={dailyBudget}
                  daysLeft={daysLeft}
                  totalPeriodDays={totalPeriodDays}
                  periodLabel={periodInfo?.label}
                  isBimonthly={isBimonthly}
                  showKHR={salaryInfo.showKHR}
                  khrRate={effectiveKhrRate}
                />
              )
            )}

            <div className="dashboard-overview-desktop">
              {renderBudgetOverviewAndAnalytics()}
            </div>
          </div>
        )}

        {/* BALANCE & ANALYTICS VIEW (Mobile drill-down) */}
        {(activeView === "balance" || activeView === "analytics") && (
          <AbaBalanceView
            salary={salary}
            totalSpent={totalSpent}
            remaining={dashboardRemaining}
            dailyBudget={dailyBudget}
            allocated={allocated}
            spent={spent}
            expenses={expenses}
            activeExpenses={activeExpenses}
            periodInfo={periodInfo}
            isBimonthly={isBimonthly}
            payrollType={salaryInfo.payrollType}
            totalPeriodDays={totalPeriodDays}
            baseCurrency={salaryInfo.currency || "USD"}
            khrRate={effectiveKhrRate}
            hideSalary={hideSalary}
            loading={loading || !dashboardDataReady}
          />
        )}

        {/* FORMULA VIEW */}
        {activeView === "formula" && (
          <div className="dashboard-view">
            <div className="header">
              <div className="header-inner">
                <div className="header-brand">
                  <h1 className="header-title">🧮 Formula Plan</h1>
                  <p className="header-subtitle">
                    50/30/20 budget plus habit forecasts for your pay period (
                    {isBimonthly ? "~15 days per paycheck" : "full month"})
                  </p>
                </div>
              </div>
            </div>

            <div style={{ padding: "0 24px" }}>
              {loading ? (
                <FormulaPlanSkeleton />
              ) : salary > 0 ? (
                <>
                  <PaycheckPlanPanel
                    salary={salary}
                    symbol={symbol}
                    totalPeriodDays={totalPeriodDays}
                    isBimonthly={isBimonthly}
                    periodInfo={periodInfo}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                  <SpendingPredictions
                    expenses={expenses}
                    symbol={symbol}
                    forecastDays={totalPeriodDays}
                    isBimonthly={isBimonthly}
                    payrollType={salaryInfo.payrollType}
                    periodLabel={periodInfo?.label}
                    periodBudget={salary}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                </>
              ) : (
                <div className="empty-state" style={{ marginTop: "40px" }}>
                  <div className="empty-state-icon">💼</div>
                  <div className="empty-state-title">No Salary Configured</div>
                  <div className="empty-state-sub">
                    Please set your salary in the Dashboard to view your Formula
                    Plan.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* EXCHANGE RATE VIEW */}
        {activeView === "exchange" && (
          <div className="dashboard-view">
            <div className="header">
              <div className="header-inner">
                <div className="header-brand">
                  <h1 className="header-title">💱 Exchange Rate</h1>
                  <p className="header-subtitle">Smart dual-rate system — live forex vs your stable business rate</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleRefreshLiveRate}
                  disabled={rateRefreshing}
                  style={{ whiteSpace: "nowrap", alignSelf: "center" }}
                >
                  {rateRefreshing ? "Refreshing…" : "↻ Refresh live rate"}
                </button>
              </div>
            </div>

            <div style={{ padding: "24px" }}>
              {salaryInfo.currency !== "KHR" ? (
                <div style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: "24px",
                  alignItems: "start"
                }}>

                  {/* LEFT COLUMN — Rates */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

                    {/* Active Rate Hero */}
                    <div style={{
                      background: "var(--bg-card)", padding: "32px", borderRadius: "16px",
                      border: `1px solid ${salaryInfo.useCustomRate ? "rgba(245,158,11,0.4)" : "var(--border)"}`,
                      display: "flex", flexDirection: "column", alignItems: "center", gap: "12px",
                      boxShadow: "0 8px 24px rgba(0,0,0,0.1)"
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ width: "8px", height: "8px", background: salaryInfo.useCustomRate ? "#f59e0b" : "#10b981", borderRadius: "50%", display: "inline-block" }}></span>
                        <span style={{ color: salaryInfo.useCustomRate ? "#f59e0b" : "#10b981", fontWeight: 600, fontSize: "0.85em", textTransform: "uppercase", letterSpacing: "1px" }}>
                          {salaryInfo.useCustomRate ? "Custom Business Rate (Active)" : "Live API Rate (Active)"}
                        </span>
                      </div>
                      <div style={{ fontSize: "2.5em", fontWeight: 700, color: "var(--text)", textAlign: "center", display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "8px" }}>
                        <span>1 {salaryInfo.currency} =</span>
                        <span style={{ color: salaryInfo.useCustomRate ? "#f59e0b" : "var(--primary)" }}>
                          {effectiveKhrRate.toLocaleString()} ៛
                        </span>
                      </div>
                    </div>

                    {/* Side-by-side rate comparison */}
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div style={{
                        padding: "16px", borderRadius: "12px",
                        border: `2px solid ${!salaryInfo.useCustomRate ? "#10b981" : "var(--border)"}`,
                        background: !salaryInfo.useCustomRate ? "rgba(16,185,129,0.07)" : "var(--bg-card)",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                          <span style={{ width: "6px", height: "6px", background: "#10b981", borderRadius: "50%", display: "inline-block" }}></span>
                          <span style={{ fontSize: "0.78em", color: "#10b981", fontWeight: 700, textTransform: "uppercase" }}>Live API</span>
                          {!salaryInfo.useCustomRate && <span style={{ marginLeft: "auto", fontSize: "0.7em", background: "#10b981", color: "#fff", borderRadius: "6px", padding: "1px 7px", fontWeight: 700 }}>ACTIVE</span>}
                        </div>
                        <div style={{ fontSize: "1.35em", fontWeight: 700, color: "var(--text)" }}>
                          {liveKhrRate > 0 ? liveKhrRate.toLocaleString(undefined, { maximumFractionDigits: 2 }) : "..."} <span style={{ fontSize: "0.55em", color: "var(--text-muted)" }}>KHR</span>
                        </div>
                        <div style={{ fontSize: "0.78em", color: "var(--text-muted)", marginTop: "4px" }}>
                          {salaryInfo.useCustomRate ? "Cached — refresh to compare" : "Cambodia MEF official rate"}
                          {liveRateFetchedAt && (
                            <span style={{ display: "block", marginTop: "2px" }}>
                              Updated {formatRateAge(liveRateFetchedAt)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{
                        padding: "16px", borderRadius: "12px",
                        border: `2px solid ${salaryInfo.useCustomRate ? "#f59e0b" : "var(--border)"}`,
                        background: salaryInfo.useCustomRate ? "rgba(245,158,11,0.07)" : "var(--bg-card)",
                      }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                          <span style={{ width: "6px", height: "6px", background: "#f59e0b", borderRadius: "50%", display: "inline-block" }}></span>
                          <span style={{ fontSize: "0.78em", color: "#f59e0b", fontWeight: 700, textTransform: "uppercase" }}>Custom</span>
                          {salaryInfo.useCustomRate && <span style={{ marginLeft: "auto", fontSize: "0.7em", background: "#f59e0b", color: "#fff", borderRadius: "6px", padding: "1px 7px", fontWeight: 700 }}>ACTIVE</span>}
                        </div>
                        <div style={{ fontSize: "1.35em", fontWeight: 700, color: "var(--text)" }}>
                          {salaryInfo.customKhrRate > 0 ? Number(salaryInfo.customKhrRate).toLocaleString() : "—"} <span style={{ fontSize: "0.55em", color: "var(--text-muted)" }}>KHR</span>
                        </div>
                        <div style={{ fontSize: "0.78em", color: "var(--text-muted)", marginTop: "4px" }}>Stable business rate</div>
                      </div>
                    </div>
                  </div>

                  {/* RIGHT COLUMN — Settings + Quota */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>

                    {/* Settings Panel */}
                    <div style={{ background: "var(--bg-card)", borderRadius: "12px", border: "1px solid var(--border)", overflow: "hidden" }}>

                      {/* Use Custom toggle */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px", borderBottom: "1px solid var(--border)" }}>
                        <div>
                          <div style={{ fontWeight: 600, color: "var(--text)", fontSize: "0.95em" }}>Use Custom Business Rate</div>
                          <div style={{ fontSize: "0.82em", color: "var(--text-muted)", marginTop: "2px" }}>Override live rate with your own stable rate</div>
                        </div>
                        <button
                          type="button"
                          className={`toggle-switch ${salaryInfo.useCustomRate ? "on" : ""}`}
                          onClick={async () => {
                            const updated = { ...salaryInfo, useCustomRate: !salaryInfo.useCustomRate };
                            setSalaryInfo(updated);
                            await fetch("/api/salary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...updated, month, year }) });
                            push(`Now using ${!salaryInfo.useCustomRate ? "custom business" : "live API"} rate`, "success");
                          }}
                        >
                          <span className="toggle-knob" />
                        </button>
                      </div>

                      {/* Custom rate input */}
                      <div style={{ padding: "16px 20px", borderBottom: "1px solid var(--border)" }}>
                        <div style={{ fontWeight: 600, color: "var(--text)", fontSize: "0.95em", marginBottom: "10px" }}>Set Custom Rate</div>
                        <div style={{ display: "flex", alignItems: "center", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: "8px", padding: "0 12px", gap: "8px" }}>
                          <span style={{ fontSize: "0.9em", color: "var(--text-muted)", whiteSpace: "nowrap" }}>1 {salaryInfo.currency} =</span>
                          <input
                            id="custom-khr-rate-input"
                            type="number"
                            min="0"
                            step="1"
                            placeholder={liveKhrRate > 0 ? Math.round(liveKhrRate).toString() : "4000"}
                            defaultValue={salaryInfo.customKhrRate > 0 ? salaryInfo.customKhrRate : ""}
                            key={salaryInfo.customKhrRate}
                            style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "var(--text)", fontSize: "1em", padding: "10px 0" }}
                            onBlur={async (e) => {
                              const val = parseFloat(e.target.value);
                              if (!val || val <= 0) return;
                              const updated = { ...salaryInfo, customKhrRate: val };
                              setSalaryInfo(updated);
                              await fetch("/api/salary", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...updated, month, year }) });
                              push(`Custom rate saved: ${val.toLocaleString()} ៛`, "success");
                            }}
                          />
                          <span style={{ color: "var(--text-muted)" }}>៛</span>
                        </div>
                        {liveKhrRate > 0 && salaryInfo.customKhrRate > 0 && (
                          <div style={{ marginTop: "8px", fontSize: "0.82em", color: "var(--text-muted)" }}>
                            vs live rate: <span style={{ color: salaryInfo.customKhrRate > liveKhrRate ? "#f59e0b" : "#10b981", fontWeight: 600 }}>
                              {salaryInfo.customKhrRate > liveKhrRate ? "+" : ""}{(salaryInfo.customKhrRate - liveKhrRate).toFixed(2)} ៛
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Show KHR on dashboard */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px" }}>
                        <div>
                          <div style={{ fontWeight: 600, color: "var(--text)", fontSize: "0.95em" }}>🇰🇭 Show KHR on Dashboard</div>
                          <div style={{ fontSize: "0.82em", color: "var(--text-muted)", marginTop: "2px" }}>Display ៛ values next to {salaryInfo.currency} amounts</div>
                        </div>
                        <button
                          type="button"
                          id="btn-toggle-khr"
                          className={`toggle-switch ${salaryInfo.showKHR ? "on" : ""}`}
                          onClick={handleToggleKHR}
                          aria-label="Toggle KHR display"
                        >
                          <span className="toggle-knob" />
                        </button>
                      </div>
                    </div>

                    {/* Official Rate Source — Cambodia MEF */}
                    <div style={{
                      background: "rgba(16, 185, 129, 0.05)",
                      border: "1px solid rgba(16, 185, 129, 0.2)",
                      borderRadius: "12px", padding: "16px 20px",
                      display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px"
                    }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                        <div style={{ fontSize: "0.8em", color: "var(--text-muted)", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                          Official Rate Source
                        </div>
                        <div style={{ fontSize: "1.05em", fontWeight: 700, color: "var(--text)" }}>
                          Cambodia MEF (data.mef.gov.kh)
                        </div>
                        <div style={{ fontSize: "0.78em", color: "var(--text-muted)" }}>
                          {liveRateFetchedAt
                            ? `Checked ${formatRateAge(liveRateFetchedAt)}`
                            : "Public real-time exchange rate API"}
                        </div>
                      </div>
                      {liveRateValidDate && (
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: "0.78em", color: "var(--text-muted)" }}>Valid date</div>
                          <div style={{ fontSize: "1.05em", fontWeight: 700, color: "var(--primary)" }}>{liveRateValidDate}</div>
                        </div>
                      )}
                    </div>

                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-state-icon">🇰🇭</div>
                  <div className="empty-state-title">Base Currency is KHR</div>
                  <div className="empty-state-sub">Your primary salary currency is already set to Khmer Riel. No conversion needed.</div>
                </div>
              )}
            </div>
          </div>
        )}



        {/* HISTORY VIEW */}
        {activeView === "history" && <ReportsPage />}

        {/* MOBILE PROFILE VIEW */}
        {activeView === "profile" && (
          <div className="dashboard-view">
            <ProfileModal
              inline
              open
              user={user}
              onSave={updateProfile}
              onRefresh={refreshUser}
              onLogout={logout}
              budgetSummary={{
                periodLabel:
                  periodInfo?.label ||
                  new Date(
                    activeCalendarPeriod.year,
                    activeCalendarPeriod.month,
                  ).toLocaleString("en-US", {
                    month: "short",
                    year: "numeric",
                  }),
                usedPct:
                  salary > 0
                    ? Math.round((totalSpent / salary) * 100)
                    : 0,
                remainingText:
                  salary > 0
                    ? hideSalary
                      ? "•••• left this period"
                      : `${fmtAmount(dashboardRemaining, symbol)} left this period`
                    : "No salary set yet",
              }}
              renderSettings={() => (
                <>
                  <div className="profile-list-row profile-list-row--static">
                    <span className="profile-list-row-left">Period</span>
                    <div className="profile-period-stepper">
                      <button
                        type="button"
                        className="profile-stepper-btn"
                        disabled={isBimonthly || periodLockedUntilClaim}
                        onClick={() => {
                          if (isBimonthly || periodLockedUntilClaim) return;
                          const prev = new Date(
                            activeCalendarPeriod.year,
                            activeCalendarPeriod.month - 1,
                            1,
                          );
                          setYear(prev.getFullYear());
                          setMonth(prev.getMonth());
                        }}
                        aria-label="Previous month"
                      >
                        ‹
                      </button>
                      <span className="profile-stepper-val">
                        {new Date(
                          activeCalendarPeriod.year,
                          activeCalendarPeriod.month,
                        ).toLocaleString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <button
                        type="button"
                        className="profile-stepper-btn"
                        disabled={isBimonthly || periodLockedUntilClaim}
                        onClick={() => {
                          if (isBimonthly || periodLockedUntilClaim) return;
                          const next = new Date(
                            activeCalendarPeriod.year,
                            activeCalendarPeriod.month + 1,
                            1,
                          );
                          setYear(next.getFullYear());
                          setMonth(next.getMonth());
                        }}
                        aria-label="Next month"
                      >
                        ›
                      </button>
                    </div>
                  </div>

                  <div className="profile-list-row profile-list-row--static">
                    <div className="profile-salary-info">
                      <span className="profile-salary-sub">Monthly salary</span>
                      <span className="profile-salary-val">
                        {salary > 0
                          ? hideSalary
                            ? "••••••"
                            : fmtAmount(salary, symbol)
                          : "Not set"}
                      </span>
                    </div>
                    <div className="profile-salary-actions">
                      <button
                        type="button"
                        className="profile-stepper-btn"
                        onClick={() => setHideSalary((h) => !h)}
                        title={hideSalary ? "Show Salary" : "Hide Salary"}
                        aria-label={hideSalary ? "Show Salary" : "Hide Salary"}
                      >
                        {hideSalary ? "🙈" : "👁️"}
                      </button>
                      <SalarySetup
                        iconOnly
                        salary={salaryInfo.salary}
                        currency={salaryInfo.currency}
                        payrollType={salaryInfo.payrollType}
                        showKHR={salaryInfo.showKHR}
                        khrRate={effectiveKhrRate}
                        onSave={handleSalarySave}
                        hideSalary={hideSalary}
                      />
                    </div>
                  </div>

                  <div className="profile-list-row profile-list-row--static">
                    <span className="profile-list-row-left">Currency</span>
                    <span className="profile-list-row-right">
                      <span className="profile-list-val">
                        {salaryInfo.currency || "USD"}
                      </span>
                    </span>
                  </div>
                </>
              )}
            />
          </div>
        )}

        {/* EXPENSES VIEW */}
        {activeView === "expenses" && (
          <div className="expenses-view">
            <div className="expenses-view-header">
              <div className="expense-tab-switcher">
                <button
                  className={`expense-tab-btn ${expenseTab === "list" ? "active" : ""}`}
                  onClick={() => setExpenseTab("list")}
                >
                  📄 Recent Expenses
                </button>
                <button
                  className={`expense-tab-btn ${expenseTab === "add" ? "active" : ""}`}
                  onClick={() => setExpenseTab("add")}
                >
                  ➕ Add Expense
                </button>
              </div>
            </div>

            <div className="expenses-view-body">
              {/* FORM */}
              {expenseTab === "add" && (
                <div className="expense-form-card expense-form-card--centered">
                  <div className="expense-form-title">
                    <img
                      src="/image/wallet.png"
                      alt=""
                      className="expense-form-title-icon"
                    />
                    <span>Add Expense</span>{" "}
                    <span
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        fontWeight: 400,
                      }}
                    >
                      Log a new transaction
                    </span>
                  </div>
                  <form onSubmit={handleAdd} id="form-add-expense">
                    <div className="form-group">
                      <label className="form-label" htmlFor="input-desc">
                        Description
                      </label>
                      <input
                        id="input-desc"
                        className="form-input"
                        type="text"
                        placeholder="e.g., Weekly groceries"
                        value={form.desc}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, desc: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="input-amount">
                        Amount
                      </label>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <select
                          className="form-select"
                          style={{
                            width: "80px",
                            padding: "10px 8px",
                            backgroundImage: "none",
                          }}
                          value={form.currency}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, currency: e.target.value }))
                          }
                        >
                          <option value="USD">USD</option>
                          <option value="KHR">KHR</option>
                        </select>
                        <input
                          id="input-amount"
                          className="form-input"
                          type="number"
                          placeholder="0.00"
                          min="0.01"
                          step="0.01"
                          value={form.amount}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, amount: e.target.value }))
                          }
                          required
                        />
                      </div>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="input-category">
                        Category
                      </label>
                      <select
                        id="input-category"
                        className="form-select"
                        value={form.category}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, category: e.target.value }))
                        }
                      >
                        <optgroup label="👛 Needs (50%)">
                          {CATEGORIES.filter((c) => c.type === "needs").map(
                            (c) => (
                              <option key={c.id} value={c.id}>
                                {c.icon} {c.label}
                              </option>
                            ),
                          )}
                        </optgroup>
                        <optgroup label="🎉 Wants (30%)">
                          {CATEGORIES.filter((c) => c.type === "wants").map(
                            (c) => (
                              <option key={c.id} value={c.id}>
                                {c.icon} {c.label}
                              </option>
                            ),
                          )}
                        </optgroup>
                        <optgroup label="🏦 Savings & Debt (20%)">
                          {CATEGORIES.filter((c) => c.type === "savings").map(
                            (c) => (
                              <option key={c.id} value={c.id}>
                                {c.icon} {c.label}
                              </option>
                            ),
                          )}
                        </optgroup>
                      </select>
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="input-date">
                        Date
                      </label>
                      <input
                        id="input-date"
                        className="form-input"
                        type="date"
                        value={form.date}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, date: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <button
                      type="submit"
                      id="btn-add-expense"
                      className={`btn-add-expense ${adding ? "loading" : ""}`}
                    >
                      {adding ? "⏳ Adding…" : "+ Add Expense "}
                    </button>
                  </form>
                </div>
              )}

              {/* EXPENSE LIST */}
              {expenseTab === "list" && (
                <div className="expense-list-card">
                  <div className="expense-list-header">
                    <div className="expense-list-title">Recent Expenses</div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                      {loading ? "Loading…" : expenseCountLabel}
                    </div>
                    <div className="expense-list-actions">

                      <label
                        className={`expense-day-picker sort-btn ${expenseDayFilterKey ? "active" : ""}`}
                        title="Pick a day in this period to see spending for that date"
                      >
                        <span>Day</span>
                        <input
                          id="filter-by-day"
                          type="date"
                          className="expense-day-picker-input"
                          value={expenseDayFilterKey || ""}
                          min={periodDayMinKey}
                          max={periodDayPickerMaxKey}
                          aria-label="Filter expenses by calendar day"
                          onChange={(e) =>
                            setExpenseDayFilterKey(e.target.value || null)
                          }
                        />
                      </label>
                      <button
                        id="sort-amount"
                        className={`sort-btn ${sortField === "amount" ? "active" : ""}`}
                        onClick={() => toggleSort("amount")}
                      >
                        💲 Amount{" "}
                        {sortField === "amount"
                          ? sortDir === "asc"
                            ? "↑"
                            : "↓"
                          : ""}
                      </button>

                    </div>
                  </div>

                  {loading ? (
                    <ExpenseListSkeleton />
                  ) : sortedExpenses.length === 0 ? (
                    <div className="empty-state">
                      <div className="empty-state-icon">📭</div>
                      <div className="empty-state-title">
                        {expenseDayFilterKey
                          ? `No expenses on ${fmtDate(expenseDayFilterKey)}`
                          : "No expenses recorded for this period"}
                      </div>
                      <div className="empty-state-sub">
                        {expenseDayFilterKey
                          ? "Choose another day, clear the date filter, or add an expense for that date."
                          : 'Add your first expense using the "Add Expense" tab to start tracking.'}
                      </div>
                    </div>
                  ) : (
                    <>
                      {sortedExpenses.length > 0 && (
                        <div className="expense-pagination">
                          <div className="expense-pagination-info">
                            Showing {pageOffset + 1} -{" "}
                            {pageOffset + pageItems.length} of{" "}
                            {sortedExpenses.length}
                          </div>
                          {totalExpensePages > 1 && (
                            <div className="expense-pagination-controls">
                              <button
                                className="pagination-btn"
                                disabled={currentExpensePage === 1}
                                onClick={() => setExpensePage(1)}
                              >
                                «
                              </button>
                              <button
                                className="pagination-btn"
                                disabled={currentExpensePage === 1}
                                onClick={() =>
                                  setExpensePage((p) => Math.max(1, p - 1))
                                }
                              >
                                Prev
                              </button>
                              <span className="expense-pagination-page">
                                Page {currentExpensePage} of {totalExpensePages}
                              </span>
                              <button
                                className="pagination-btn"
                                disabled={
                                  currentExpensePage === totalExpensePages
                                }
                                onClick={() =>
                                  setExpensePage((p) =>
                                    Math.min(totalExpensePages, p + 1),
                                  )
                                }
                              >
                                Next
                              </button>
                              <button
                                className="pagination-btn"
                                disabled={
                                  currentExpensePage === totalExpensePages
                                }
                                onClick={() => setExpensePage(totalExpensePages)}
                              >
                                »
                              </button>
                            </div>
                          )}
                          <div className="expense-pagination-size">
                            <label>
                              Rows per page:
                              <select
                                className="form-select"
                                value={expensePageSize}
                                onChange={(e) =>
                                  setExpensePageSize(Number(e.target.value))
                                }
                              >
                                <option value={5}>5</option>
                                <option value={10}>10</option>
                                <option value={20}>20</option>
                                <option value={50}>50</option>
                              </select>
                            </label>
                          </div>
                        </div>
                      )}
                      <div className="expense-table-wrap">
                        <table className="expense-table">
                          <thead>
                            <tr>
                              <th
                                id="sort-date"
                                onClick={() => toggleSort("date")}
                                title="Sort by date"
                              >
                                Date{" "}
                                {sortField === "date"
                                  ? sortDir === "asc"
                                    ? "↑"
                                    : "↓"
                                  : ""}
                              </th>
                              <th>Description</th>
                              <th onClick={() => toggleSort("amount")}>
                                Amount{" "}
                                {sortField === "amount"
                                  ? sortDir === "asc"
                                    ? "↑"
                                    : "↓"
                                  : ""}
                              </th>
                              <th>Category</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pageItems.map((exp) => (
                              <tr key={exp.id}>
                                <td className="expense-date">
                                  {editingId === exp.id ? (
                                    <input
                                      className="edit-input"
                                      type="date"
                                      value={editValues.date}
                                      onChange={(e) =>
                                        setEditValues((v) => ({
                                          ...v,
                                          date: e.target.value,
                                        }))
                                      }
                                    />
                                  ) : (
                                    fmtDate(exp.date)
                                  )}
                                </td>
                                <td className="expense-desc" title={exp.desc}>
                                  {editingId === exp.id ? (
                                    <input
                                      className="edit-input"
                                      style={{ maxWidth: 180 }}
                                      value={editValues.desc}
                                      onChange={(e) =>
                                        setEditValues((v) => ({
                                          ...v,
                                          desc: e.target.value,
                                        }))
                                      }
                                    />
                                  ) : (
                                    <>
                                      {exp.categoryIcon} {exp.desc}
                                    </>
                                  )}
                                </td>
                                <td
                                  className={`expense-amount`}
                                  style={{
                                    color:
                                      exp.type === "needs"
                                        ? "var(--color-needs)"
                                        : exp.type === "wants"
                                          ? "var(--color-wants)"
                                          : "var(--color-savings)",
                                  }}
                                >
                                  {editingId === exp.id ? (
                                    <div style={{ display: "flex", gap: "4px" }}>
                                      <select
                                        className="edit-input"
                                        style={{ width: "60px", padding: "5px" }}
                                        value={editValues.currency}
                                        onChange={(e) =>
                                          setEditValues((v) => ({
                                            ...v,
                                            currency: e.target.value,
                                          }))
                                        }
                                      >
                                        <option value="USD">USD</option>
                                        <option value="KHR">KHR</option>
                                      </select>
                                      <input
                                        className="edit-input"
                                        type="number"
                                        style={{ maxWidth: 100 }}
                                        value={editValues.amount}
                                        onChange={(e) =>
                                          setEditValues((v) => ({
                                            ...v,
                                            amount: e.target.value,
                                          }))
                                        }
                                      />
                                    </div>
                                  ) : (
                                    <>
                                      {fmtAmount(exp.amount, symbol)}
                                      {salaryInfo.showKHR &&
                                        salaryInfo.khrRate > 0 && (
                                          <div className="khr-sub-table">
                                            {fmtKHR(
                                              exp.amount,
                                              salaryInfo.khrRate,
                                            )}
                                          </div>
                                        )}
                                    </>
                                  )}
                                </td>
                                <td>
                                  {editingId === exp.id ? (
                                    <select
                                      className="form-select"
                                      style={{
                                        fontSize: 12,
                                        padding: "4px 28px 4px 8px",
                                      }}
                                      value={editValues.category}
                                      onChange={(e) =>
                                        setEditValues((v) => ({
                                          ...v,
                                          category: e.target.value,
                                        }))
                                      }
                                    >
                                      {CATEGORIES.map((c) => (
                                        <option key={c.id} value={c.id}>
                                          {c.icon} {c.label}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span
                                      className={`expense-category-badge ${exp.type}`}
                                    >
                                      {exp.categoryIcon} {exp.categoryLabel}
                                    </span>
                                  )}
                                </td>
                                <td>
                                  <div className="expense-actions">
                                    {editingId === exp.id ? (
                                      <>
                                        <button
                                          className="btn-icon edit"
                                          title="Save"
                                          onClick={() => saveEdit(exp.id)}
                                          id={`btn-save-${exp.id}`}
                                        >
                                          ✓
                                        </button>
                                        <button
                                          className="btn-icon"
                                          title="Cancel"
                                          onClick={() => setEditingId(null)}
                                          id={`btn-cancel-edit-${exp.id}`}
                                        >
                                          ✕
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          className="btn-icon edit"
                                          title="Edit"
                                          onClick={() => startEdit(exp)}
                                          id={`btn-edit-${exp.id}`}
                                        >
                                          ✏️
                                        </button>
                                        <button
                                          className="btn-icon delete"
                                          title="Delete"
                                          onClick={() => askDelete(exp)}
                                          id={`btn-delete-${exp.id}`}
                                        >
                                          🗑️
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div
                        className="expense-table-total"
                        role="region"
                        aria-label="Total spending for this view"
                      >
                        <span className="expense-table-total-label">
                          Total spent
                          {expenseDayFilterKey
                            ? ` (${fmtDate(expenseDayFilterKey)})`
                            : ""}
                        </span>
                        <div className="expense-table-total-amounts">
                          <span className="expense-table-total-main">
                            {fmtAmount(totalSpentInExpenseView, symbol)}
                          </span>
                          {salaryInfo.showKHR &&
                            salaryInfo.khrRate > 0 && (
                              <span className="expense-table-total-khr">
                                {fmtKHR(
                                  totalSpentInExpenseView,
                                  salaryInfo.khrRate,
                                )}
                              </span>
                            )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* CURRENCY BANK VIEW */}
        {activeView === "bank" && (
          <CurrencyBankPage
            salaryInfo={salaryInfo}
            salary={salary}
            allocated={allocated}
            spent={spent}
            remaining={dashboardRemaining}
            periodInfo={periodInfo}
            isBimonthly={isBimonthly}
            activePeriodLabel={
              isBimonthly && periodInfo
                ? periodInfo.label
                : `${MONTHS[budgetMonth]} ${budgetYear}`
            }
            totalPeriodDays={totalPeriodDays}
            daysLeft={daysLeft}
          />
        )}

        {/* GOALS VIEW */}
        {activeView === "goals" && (
          <GoalsView
            symbol={symbol}
            showKHR={salaryInfo.showKHR}
            khrRate={salaryInfo.khrRate}
            pushNotification={push}
          />
        )}
      </div>
    </div>
  );
}
