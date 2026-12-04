import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  fetchLiveKhrRate,
  getCachedLiveRate,
  getOfflineKhrRate,
  OFFLINE_KHR_RATES,
} from "../utils/exchangeRateCache";
import { APP_LOGO } from "@shared/constants/branding";

const CURRENCIES = [
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "KHR", symbol: "៛", name: "Khmer Riel" },
  { code: "THB", symbol: "฿", name: "Thai Baht" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen" },
  { code: "CNY", symbol: "¥", name: "Chinese Yuan" },
  { code: "KRW", symbol: "₩", name: "Korean Won" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar" },
  { code: "MYR", symbol: "RM", name: "Malaysian Ringgit" },
  { code: "VND", symbol: "₫", name: "Vietnamese Dong" },
];

export const PAYROLL_TYPES = {
  monthly: { label: "Monthly", desc: "Once a month" },
  bimonthly: {
    label: "Twice a month",
    desc: "10th and 25th",
  },
};

// Returns pay-period info for bi-monthly schedule given a specific date
export function getBimonthlyPeriod(date = new Date()) {
  const d = date.getDate();
  const m = date.getMonth();
  const y = date.getFullYear();

  // Period A: paycheck on 10th → covers 10th to 24th (15 days)
  // Period B: paycheck on 25th → covers 25th to 9th next month
  if (d >= 10 && d <= 24) {
    const start = new Date(y, m, 10);
    const end = new Date(y, m, 24);
    return {
      label: "Period A (10th–24th)",
      start,
      end,
      payDate: new Date(y, m, 10),
      days: 15,
      period: "A",
    };
  } else if (d >= 25) {
    const start = new Date(y, m, 25);
    const end = new Date(y, m + 1, 9); // 9th of next month
    const ms = end - start;
    const days = Math.round(ms / 86400000) + 1;
    return {
      label: "Period B (25th–9th)",
      start,
      end,
      payDate: new Date(y, m, 25),
      days,
      period: "B",
    };
  } else {
    // d <= 9: still in period B from previous month's 25th paycheck
    const start = new Date(y, m - 1, 25);
    const end = new Date(y, m, 9);
    const ms = end - start;
    const days = Math.round(ms / 86400000) + 1;
    return {
      label: "Period B (25th–9th)",
      start,
      end,
      payDate: new Date(y, m - 1, 25),
      days,
      period: "B",
    };
  }
}

function fmt(val, symbol) {
  return `${Number(val).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
}

const KHR_RATES = OFFLINE_KHR_RATES;

export default function SalarySetup({
  salary,
  currency,
  payrollType,
  showKHR: initialShowKHR,
  khrRate: initialKhrRate,
  onSave,
  hideSalary,
  iconOnly = false,
}) {
  const [localSalary, setLocalSalary] = useState(salary || "");
  const [localCurrency, setLocalCurrency] = useState(currency || "USD");
  const [localPayroll, setLocalPayroll] = useState(payrollType || "monthly");
  const [show, setShow] = useState(false);
  const [showKHR, setShowKHR] = useState(initialShowKHR || false);
  const [khrRate, setKhrRate] = useState(initialKhrRate || "");
  const [isFetchingRate, setIsFetchingRate] = useState(false);

  // Use cached rate when possible; only call API if cache is stale
  useEffect(() => {
    if (!showKHR || localCurrency === "KHR") return;

    const cached = getCachedLiveRate(localCurrency);
    if (cached?.rate) {
      setKhrRate(cached.rate.toString());
    } else if (!khrRate) {
      setKhrRate(getOfflineKhrRate(localCurrency).toString());
    }

    if (cached?.fetchedAt && Date.now() - cached.fetchedAt < 24 * 60 * 60 * 1000) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setIsFetchingRate(true);
        const { rate } = await fetchLiveKhrRate(localCurrency);
        if (!cancelled && rate) {
          setKhrRate(rate.toString());
        }
      } catch (err) {
        console.error("Failed to fetch exchange rate", err);
        if (!cancelled && !khrRate) {
          setKhrRate(getOfflineKhrRate(localCurrency).toString());
        }
      } finally {
        if (!cancelled) setIsFetchingRate(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [showKHR, localCurrency]);

  // Update local state when modal opens to ensure it has latest data
  useEffect(() => {
    if (show) {
      setLocalSalary(salary || "");
      setLocalCurrency(currency || "USD");
      setLocalPayroll(payrollType || "monthly");
      setShowKHR(initialShowKHR || false);
      setKhrRate(initialKhrRate || "");
    }
  }, [show, salary, currency, payrollType, initialShowKHR, initialKhrRate]);

  const cur = CURRENCIES.find((c) => c.code === localCurrency) || CURRENCIES[0];
  const monthly = parseFloat(localSalary) || 0;
  // For bi-monthly, each paycheck = monthly / 2
  const paycheck = localPayroll === "bimonthly" ? monthly / 2 : monthly;

  const daysInMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth() + 1,
    0,
  ).getDate();
  // Period days for display preview (use 15 for period A as the typical example)
  const periodDays = localPayroll === "bimonthly" ? 15 : daysInMonth;

  const needs = paycheck * 0.5;
  const wants = paycheck * 0.3;
  const savings = paycheck * 0.2;

  const dailyNeeds = needs / periodDays;
  const dailyWants = wants / periodDays;
  const dailySavings = savings / periodDays;
  const dailyTotal = paycheck / periodDays;

  // Effective rate: user-entered > auto default
  const effectiveRate = parseFloat(khrRate) || KHR_RATES[localCurrency] || 4000;

  function handleSave() {
    if (!monthly || monthly <= 0) return;
    onSave({
      salary: monthly,
      currency: localCurrency,
      symbol: cur.symbol,
      payrollType: localPayroll,
      showKHR
    });
    setShow(false);
  }

  const isBi = localPayroll === "bimonthly";

  return (
    <>
      {iconOnly ? (
        <button
          type="button"
          className="profile-salary-edit-btn"
          onClick={() => setShow(true)}
          id="btn-salary-setup-inline"
          title="Edit salary & currency"
          aria-label="Edit salary & currency"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
          >
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      ) : (
        <button
          className="salary-setup-btn"
          onClick={() => setShow(true)}
          id="btn-salary-setup"
        >
          <img src={APP_LOGO} alt="" className="salary-btn-logo" />
          <span className="salary-btn-value">
            {salary
              ? hideSalary
                ? "••••"
                : `${Number(salary).toLocaleString()} ${cur.symbol}`
              : "Set Salary"}
          </span>
          {payrollType === "bimonthly" && (
            <span className="payroll-badge">×2</span>
          )}
          <svg
            className="salary-btn-edit-icon"
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
          </svg>
        </button>
      )}

      {show &&
        createPortal(
          <div
            className="confirm-overlay salary-modal-overlay"
            style={{ zIndex: 9500 }}
            onClick={(e) => e.target === e.currentTarget && setShow(false)}
          >
          <div className="salary-modal">
            <div className="salary-sheet-handle" aria-hidden="true" />
            <div className="salary-modal-header">
              <div>
                <h2 className="salary-modal-title">Salary setup</h2>
                <p className="salary-modal-sub">
                  Used to build your 50/30/20 budget.
                </p>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShow(false)}
              >
                ✕
              </button>
            </div>

            {/* Payroll Type Toggle */}
            <div className="form-group" style={{ marginBottom: 14 }}>
              <label className="form-label">Pay Schedule</label>
              <div className="payroll-type-toggle">
                {Object.entries(PAYROLL_TYPES).map(([key, val]) => (
                  <button
                    key={key}
                    type="button"
                    className={`payroll-type-btn ${localPayroll === key ? "active" : ""}`}
                    onClick={() => setLocalPayroll(key)}
                    id={`payroll-type-${key}`}
                  >
                    <span className="payroll-type-label">{val.label}</span>
                    <span className="payroll-type-desc">{val.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bi-monthly info box */}
            {isBi && (
              <div className="bimonthly-info-box">
                <div className="bimonthly-split-bar" aria-hidden="true">
                  <span className="bimonthly-split-seg a" />
                  <span className="bimonthly-split-seg b" />
                </div>
                <div className="bimonthly-info-row">
                  <div className="bimonthly-period-pill a">10th</div>
                  <div className="bimonthly-period-range">
                    <strong>Covers 10th – 24th</strong>
                    <span>
                      15 days{monthly > 0 ? ` · ${fmt(paycheck, cur.symbol)} budget` : ""}
                    </span>
                  </div>
                </div>
                <div className="bimonthly-info-row">
                  <div className="bimonthly-period-pill b">25th</div>
                  <div className="bimonthly-period-range">
                    <strong>Covers 25th – 9th next month</strong>
                    <span>
                      about 15 days{monthly > 0 ? ` · ${fmt(paycheck, cur.symbol)} budget` : ""}
                    </span>
                  </div>
                </div>
                <div className="bimonthly-info-note">
                  ⓘ Each paycheck is half of your monthly salary. Your budget resets on every pay date.
                </div>
              </div>
            )}

            <div className="salary-inputs-row">
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">Currency</label>
                <select
                  className="form-select"
                  value={localCurrency}
                  onChange={(e) => setLocalCurrency(e.target.value)}
                  id="salary-currency"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ flex: 2.2 }}>
                <label className="form-label">
                  {isBi ? "Total Monthly Salary" : "Monthly Net Salary"}
                </label>
                <div className="salary-input-wrap">
                  <input
                    id="salary-amount"
                    type="number"
                    className="form-input salary-input"
                    placeholder="0.00"
                    value={localSalary}
                    onChange={(e) => setLocalSalary(e.target.value)}
                    min="0"
                    step="100"
                  />
                  <span className="salary-input-suffix">{cur.symbol}</span>
                </div>
              </div>
            </div>

            {monthly > 0 && (
              <div className="salary-analysis">
                <div className="salary-analysis-title">
                  {isBi
                    ? `Per paycheck: ${hideSalary ? "••••" : fmt(paycheck, cur.symbol)}`
                    : "Your monthly split"}
                </div>
                <div className="salary-split-bar" aria-hidden="true">
                  <span className="salary-split-seg needs" />
                  <span className="salary-split-seg wants" />
                  <span className="salary-split-seg savings" />
                </div>
                <div className="salary-split-cols">
                  <div className="salary-split-col">
                    <span className="salary-split-lbl">Needs 50%</span>
                    <strong className="salary-split-val">{fmt(needs, cur.symbol)}</strong>
                  </div>
                  <div className="salary-split-col">
                    <span className="salary-split-lbl">Wants 30%</span>
                    <strong className="salary-split-val">{fmt(wants, cur.symbol)}</strong>
                  </div>
                  <div className="salary-split-col">
                    <span className="salary-split-lbl">Savings 20%</span>
                    <strong className="salary-split-val">{fmt(savings, cur.symbol)}</strong>
                  </div>
                </div>
              </div>
            )}

            <div className="salary-modal-actions">
              <button className="btn-cancel salary-cancel-btn" onClick={() => setShow(false)}>
                Cancel
              </button>
              <button
                className="btn-add-expense salary-apply-btn"
                onClick={handleSave}
                id="btn-save-salary"
                disabled={!monthly || monthly <= 0}
              >
                Save and apply
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
