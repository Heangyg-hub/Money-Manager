import { useState, useEffect } from "react";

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
  monthly: { label: "Monthly (once)", desc: "One paycheck per month" },
  bimonthly: {
    label: "Bi-Monthly (10th & 25th)",
    desc: "Paid on the 10th and 25th every month",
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
      label: "Period A (10th paycheck)",
      start,
      end,
      days: 15,
      period: "A",
    };
  } else if (d >= 25) {
    const start = new Date(y, m, 25);
    const end = new Date(y, m + 1, 9); // 9th of next month
    const ms = end - start;
    const days = Math.round(ms / 86400000) + 1;
    return { label: "Period B (25th paycheck)", start, end, days, period: "B" };
  } else {
    // d <= 9: still in period B from previous month's 25th paycheck
    const start = new Date(y, m - 1, 25);
    const end = new Date(y, m, 9);
    const ms = end - start;
    const days = Math.round(ms / 86400000) + 1;
    return { label: "Period B (25th paycheck)", start, end, days, period: "B" };
  }
}

function fmt(val, symbol) {
  return `${Number(val).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
}

// Approximate default KHR rates vs common currencies (offline fallback)
const KHR_RATES = {
  USD: 4000,
  THB: 118,
  EUR: 4500,
  GBP: 5200,
  JPY: 28,
  CNY: 570,
  KRW: 3,
  SGD: 3050,
  MYR: 900,
  VND: 0.16,
  KHR: 1,
};

export default function SalarySetup({
  salary,
  currency,
  payrollType,
  showKHR: initialShowKHR,
  khrRate: initialKhrRate,
  onSave,
  hideSalary,
}) {
  const [localSalary, setLocalSalary] = useState(salary || "");
  const [localCurrency, setLocalCurrency] = useState(currency || "USD");
  const [localPayroll, setLocalPayroll] = useState(payrollType || "monthly");
  const [show, setShow] = useState(false);
  const [showKHR, setShowKHR] = useState(initialShowKHR || false);
  const [khrRate, setKhrRate] = useState(initialKhrRate || "");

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
      showKHR,
      khrRate: showKHR ? effectiveRate : 0,
    });
    setShow(false);
  }

  const isBi = localPayroll === "bimonthly";

  return (
    <>
      <button
        className="salary-setup-btn"
        onClick={() => setShow(true)}
        id="btn-salary-setup"
      >
        <span className="salary-btn-icon">💼</span>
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

      {show && (
        <div
          className="confirm-overlay"
          onClick={(e) => e.target === e.currentTarget && setShow(false)}
        >
          <div className="salary-modal">
            <div className="salary-modal-header">
              <div>
                <h2 className="salary-modal-title">💼 Salary Setup</h2>
                <p className="salary-modal-sub">
                  Configure your payroll schedule and 50/30/20 budget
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
            <div className="form-group" style={{ marginBottom: 18 }}>
              <label className="form-label">Payroll Schedule</label>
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
                <div className="bimonthly-info-row">
                  <div className="bimonthly-period-pill a">📅 10th</div>
                  <div className="bimonthly-period-arrow">→</div>
                  <div className="bimonthly-period-range">
                    Covers 10th – 24th (15 days)
                  </div>
                </div>
                <div className="bimonthly-info-row">
                  <div className="bimonthly-period-pill b">📅 25th</div>
                  <div className="bimonthly-period-arrow">→</div>
                  <div className="bimonthly-period-range">
                    Covers 25th – 9th next month (~15 days)
                  </div>
                </div>
                <div className="bimonthly-info-note">
                  💡 Each paycheck = ½ of monthly salary. Budget resets at each
                  pay date.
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
                      {c.code} – {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group" style={{ flex: 2 }}>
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
                {isBi && monthly > 0 && (
                  <div className="salary-per-paycheck-note">
                    Each paycheck:{" "}
                    <strong>
                      {hideSalary ? "••••" : fmt(paycheck, cur.symbol)}
                    </strong>
                  </div>
                )}
              </div>
            </div>

            {monthly > 0 && (
              <div className="salary-analysis">
                <div className="salary-analysis-title">
                  📊{" "}
                  {isBi
                    ? "Per-Paycheck 50/30/20 Plan"
                    : "Monthly 50/30/20 Budget Plan"}
                  {isBi && (
                    <span className="salary-analysis-sub">
                      {" "}
                      — ~{periodDays} days per period
                    </span>
                  )}
                </div>
                <div className="salary-analysis-grid">
                  <div className="salary-bucket needs">
                    <div className="salary-bucket-top">
                      <span className="salary-bucket-emoji">💳</span>
                      <span className="salary-bucket-label">Needs (50%)</span>
                    </div>
                    <div className="salary-bucket-amount">
                      {fmt(needs, cur.symbol)}
                    </div>
                    <div className="salary-bucket-daily">
                      <span className="daily-tag">Daily limit</span>
                      <span className="daily-value needs-color">
                        {fmt(dailyNeeds, cur.symbol)}
                      </span>
                    </div>
                  </div>
                  <div className="salary-bucket wants">
                    <div className="salary-bucket-top">
                      <span className="salary-bucket-emoji">
                        <img
                          src="/image/dog.png"
                          alt=""
                          className="salary-bucket-icon-img"
                          draggable={false}
                        />
                      </span>
                      <span className="salary-bucket-label">Wants (30%)</span>
                    </div>
                    <div className="salary-bucket-amount">
                      {fmt(wants, cur.symbol)}
                    </div>
                    <div className="salary-bucket-daily">
                      <span className="daily-tag">Daily limit</span>
                      <span className="daily-value wants-color">
                        {fmt(dailyWants, cur.symbol)}
                      </span>
                    </div>
                  </div>
                  <div className="salary-bucket savings">
                    <div className="salary-bucket-top">
                      <span className="salary-bucket-emoji">
                        <img
                          src="/image/piggy-bank.png"
                          alt=""
                          className="salary-bucket-icon-img"
                          draggable={false}
                        />
                      </span>
                      <span className="salary-bucket-label">Savings (20%)</span>
                    </div>
                    <div className="salary-bucket-amount">
                      {fmt(savings, cur.symbol)}
                    </div>
                    <div className="salary-bucket-daily">
                      <span className="daily-tag">Daily limit</span>
                      <span className="daily-value savings-color">
                        {fmt(dailySavings, cur.symbol)}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="salary-daily-total">
                  <span>💡 {isBi ? "Period" : "Monthly"} daily budget:</span>
                  <strong>{fmt(dailyTotal, cur.symbol)} / day</strong>
                  <span className="salary-daily-note">
                    (
                    {isBi
                      ? `~${periodDays} days per period`
                      : `${daysInMonth} days this month`}
                    )
                  </span>
                </div>
              </div>
            )}

            {/* KHR Display Toggle */}
            {localCurrency !== "KHR" && (
              <div className="khr-toggle-section">
                <div className="khr-toggle-header">
                  <div>
                    <div className="khr-toggle-title">
                      🇰🇭 Show Khmer Riel (KHR) on dashboard
                    </div>
                    <div className="khr-toggle-sub">
                      Display ៛ equivalent alongside your primary currency
                    </div>
                  </div>
                  <button
                    type="button"
                    id="btn-toggle-khr"
                    className={`toggle-switch ${showKHR ? "on" : ""}`}
                    onClick={() => setShowKHR((v) => !v)}
                    aria-label="Toggle KHR display"
                  >
                    <span className="toggle-knob" />
                  </button>
                </div>
                {showKHR && (
                  <div className="khr-rate-row">
                    <label
                      className="form-label"
                      style={{ whiteSpace: "nowrap" }}
                    >
                      1 {localCurrency} =
                    </label>
                    <div className="salary-input-wrap" style={{ flex: 1 }}>
                      <input
                        id="khr-rate-input"
                        type="number"
                        className="form-input salary-input"
                        placeholder={KHR_RATES[localCurrency] || "4000"}
                        value={khrRate}
                        onChange={(e) => setKhrRate(e.target.value)}
                        min="0"
                        step="1"
                      />
                      <span className="salary-input-suffix">៛</span>
                    </div>
                    <span className="khr-rate-hint">KHR</span>
                    {monthly > 0 && (
                      <span
                        className="khr-rate-preview"
                        title="Your monthly salary in KHR"
                      >
                        Monthly Salary: ≈{" "}
                        {Math.round(monthly * effectiveRate).toLocaleString()} ៛
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            <div
              style={{
                display: "flex",
                gap: 10,
                justifyContent: "flex-end",
                marginTop: 20,
              }}
            >
              <button className="btn-cancel" onClick={() => setShow(false)}>
                Cancel
              </button>
              <button
                className="btn-add-expense"
                style={{ width: "auto", padding: "10px 24px" }}
                onClick={handleSave}
                id="btn-save-salary"
                disabled={!monthly || monthly <= 0}
              >
                Save &amp; Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
