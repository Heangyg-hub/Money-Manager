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
    desc: "Custom pay dates",
  },
};

export function normalizePayDays(payDays = {}) {
  const raw1 = Number(payDays?.payDay1);
  const raw2 = Number(payDays?.payDay2);
  let p1 = Number.isInteger(raw1) && raw1 >= 1 && raw1 <= 28 ? raw1 : 10;
  let p2 = Number.isInteger(raw2) && raw2 >= 2 && raw2 <= 31 ? raw2 : 25;
  if (p1 >= p2) {
    p1 = Math.min(p1, 28);
    p2 = Math.min(31, p1 + 1);
  }
  return { payDay1: p1, payDay2: p2 };
}

export function clampDay(year, month, day) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Math.min(Math.max(1, day), daysInMonth);
}

export function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function bimonthlyRangeLabels(payDays = {}) {
  const { payDay1, payDay2 } = normalizePayDays(payDays);
  const aEnd = payDay2 - 1;
  const bEnd = payDay1 === 1 ? "End" : ordinal(payDay1 - 1);
  return {
    aRange: `${ordinal(payDay1)}–${ordinal(aEnd)}`,
    bRange: `${ordinal(payDay2)}–${bEnd}`,
    aLabel: `Period A (${ordinal(payDay1)}–${ordinal(aEnd)})`,
    bLabel: `Period B (${ordinal(payDay2)}–${bEnd})`,
  };
}

// Returns pay-period info for bi-monthly schedule given a specific date & user pay days
export function getBimonthlyPeriod(date = new Date(), payDays = {}) {
  const { payDay1, payDay2 } = normalizePayDays(payDays);
  const labels = bimonthlyRangeLabels({ payDay1, payDay2 });
  const d = date.getDate();
  const m = date.getMonth();
  const y = date.getFullYear();

  const p1This = clampDay(y, m, payDay1);
  const p2This = clampDay(y, m, payDay2);

  if (d >= p1This && d < p2This) {
    const start = new Date(y, m, p1This);
    const end = new Date(y, m, p2This - 1);
    return {
      label: labels.aLabel,
      start,
      end,
      payDate: start,
      days: Math.round((end - start) / 86400000) + 1,
      period: "A",
    };
  } else if (d >= p2This) {
    const start = new Date(y, m, p2This);
    const end =
      payDay1 === 1
        ? new Date(y, m + 1, 0)
        : new Date(y, m + 1, clampDay(y, m + 1, payDay1) - 1);
    const ms = end - start;
    const days = Math.round(ms / 86400000) + 1;
    return {
      label: labels.bLabel,
      start,
      end,
      payDate: start,
      days,
      period: "B",
    };
  } else {
    const start = new Date(y, m - 1, clampDay(y, m - 1, payDay2));
    const end = new Date(y, m, p1This - 1);
    const ms = end - start;
    const days = Math.round(ms / 86400000) + 1;
    return {
      label: labels.bLabel,
      start,
      end,
      payDate: start,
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
  payDay1 = 10,
  payDay2 = 25,
  showKHR: initialShowKHR,
  khrRate: initialKhrRate,
  onSave,
  hideSalary,
  iconOnly = false,
}) {
  const initialDays = normalizePayDays({ payDay1, payDay2 });
  const [localSalary, setLocalSalary] = useState(salary || "");
  const [localCurrency, setLocalCurrency] = useState(currency || "USD");
  const [localPayroll, setLocalPayroll] = useState(payrollType || "monthly");
  const [localPayDay1, setLocalPayDay1] = useState(initialDays.payDay1);
  const [localPayDay2, setLocalPayDay2] = useState(initialDays.payDay2);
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
      const norm = normalizePayDays({ payDay1, payDay2 });
      setLocalSalary(salary || "");
      setLocalCurrency(currency || "USD");
      setLocalPayroll(payrollType || "monthly");
      setLocalPayDay1(norm.payDay1);
      setLocalPayDay2(norm.payDay2);
      setShowKHR(initialShowKHR || false);
      setKhrRate(initialKhrRate || "");
    }
  }, [show, salary, currency, payrollType, payDay1, payDay2, initialShowKHR, initialKhrRate]);

  const cur = CURRENCIES.find((c) => c.code === localCurrency) || CURRENCIES[0];
  const monthly = parseFloat(localSalary) || 0;
  // For bi-monthly, each paycheck = monthly / 2
  const paycheck = localPayroll === "bimonthly" ? monthly / 2 : monthly;

  const daysInMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth() + 1,
    0,
  ).getDate();
  const normDays = normalizePayDays({ payDay1: localPayDay1, payDay2: localPayDay2 });
  const rangeLabels = bimonthlyRangeLabels(normDays);
  const daysA = normDays.payDay2 - normDays.payDay1;
  const daysB = Math.max(1, daysInMonth - daysA);
  // Period days for display preview
  const periodDays = localPayroll === "bimonthly" ? daysA : daysInMonth;

  const needs = paycheck * 0.5;
  const wants = paycheck * 0.3;
  const savings = paycheck * 0.2;

  const dailyNeeds = needs / periodDays;
  const dailyWants = wants / periodDays;
  const dailySavings = savings / periodDays;
  const dailyTotal = paycheck / periodDays;

  // Effective rate: user-entered > auto default
  const effectiveRate = parseFloat(khrRate) || KHR_RATES[localCurrency] || 4000;

  function closeSalaryModal() {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setShow(false);
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
      setTimeout(() => window.scrollTo(0, 0), 120);
    }
  }

  function handleSave() {
    if (!monthly || monthly <= 0) return;
    onSave({
      salary: monthly,
      currency: localCurrency,
      symbol: cur.symbol,
      payrollType: localPayroll,
      payDay1: normDays.payDay1,
      payDay2: normDays.payDay2,
      showKHR
    });
    closeSalaryModal();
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
                onClick={closeSalaryModal}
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
                    <span className="payroll-type-desc">
                      {key === "bimonthly"
                        ? `${ordinal(normDays.payDay1)} and ${ordinal(normDays.payDay2)}`
                        : val.desc}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Bi-monthly info box with user-configurable pay days */}
            {isBi && (
              <div className="bimonthly-info-box">
                <div className="salary-inputs-row" style={{ marginBottom: 10, gap: 10 }}>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label" htmlFor="salary-payday-1">1st Pay Day</label>
                    <select
                      id="salary-payday-1"
                      className="form-select"
                      value={normDays.payDay1}
                      onChange={(e) => {
                        const next1 = Number(e.target.value);
                        setLocalPayDay1(next1);
                        if (next1 >= localPayDay2) {
                          setLocalPayDay2(Math.min(31, next1 + 1));
                        }
                      }}
                    >
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                        <option key={d} value={d}>{ordinal(d)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label className="form-label" htmlFor="salary-payday-2">2nd Pay Day</label>
                    <select
                      id="salary-payday-2"
                      className="form-select"
                      value={normDays.payDay2}
                      onChange={(e) => setLocalPayDay2(Number(e.target.value))}
                    >
                      {Array.from({ length: 31 - normDays.payDay1 }, (_, i) => normDays.payDay1 + 1 + i).map((d) => (
                        <option key={d} value={d}>{ordinal(d)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="bimonthly-split-bar" aria-hidden="true">
                  <span className="bimonthly-split-seg a" />
                  <span className="bimonthly-split-seg b" />
                </div>
                <div className="bimonthly-info-row">
                  <div className="bimonthly-period-pill a">{ordinal(normDays.payDay1)}</div>
                  <div className="bimonthly-period-range">
                    <strong>Covers {rangeLabels.aRange}</strong>
                    <span>
                      {daysA} days{monthly > 0 ? ` · ${fmt(paycheck, cur.symbol)} budget` : ""}
                    </span>
                  </div>
                </div>
                <div className="bimonthly-info-row">
                  <div className="bimonthly-period-pill b">{ordinal(normDays.payDay2)}</div>
                  <div className="bimonthly-period-range">
                    <strong>
                      Covers {rangeLabels.bRange}{normDays.payDay1 > 1 ? " next month" : ""}
                    </strong>
                    <span>
                      about {daysB} days{monthly > 0 ? ` · ${fmt(paycheck, cur.symbol)} budget` : ""}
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
