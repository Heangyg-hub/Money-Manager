import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@shared/context/LanguageContext";
import { useTheme } from "@shared/context/ThemeContext";
import { fmtAmount } from "../utils/formatters";
import CATEGORIES from "./categories";

export default function AddExpenseView({
  form,
  setForm,
  adding,
  onSubmit,
  todayExpenses = [],
  symbol = "$",
  openTodayTick = 0,
  banks = [],
  budgetCurrency = "USD",
  khrRate = 4000,
  onOpenExchangeRates,
}) {
  const { t } = useLanguage();
  const { theme } = useTheme();
  const isNaga = theme === "naga";
  const baseCurrency = budgetCurrency === "KHR" ? "KHR" : "USD";
  const [todayOpen, setTodayOpen] = useState(false);
  const [todayCurrency, setTodayCurrency] = useState(baseCurrency);
  const prevTickRef = useRef(openTodayTick);

  useEffect(() => {
    setTodayCurrency(baseCurrency);
  }, [baseCurrency]);

  useEffect(() => {
    if (openTodayTick > prevTickRef.current) {
      setTodayOpen(true);
    }
    prevTickRef.current = openTodayTick;
  }, [openTodayTick]);

  const todayTotal = useMemo(
    () => todayExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0),
    [todayExpenses],
  );

  const isTodayKHR = todayCurrency === "KHR";
  const effectiveRate = Number(khrRate) > 0 ? Number(khrRate) : 4000;
  const fmtTodayAmount = (val) => {
    const n = Number(val) || 0;
    const converted =
      baseCurrency === todayCurrency
        ? n
        : baseCurrency === "USD" && isTodayKHR
          ? n * effectiveRate
          : n / effectiveRate;
    if (isTodayKHR) {
      return `${Math.round(converted).toLocaleString("en-US")} ៛`;
    }
    return fmtAmount(converted, "$");
  };

  return (
    <div className="expenses-view">
      <div className="expenses-view-body">
        <div className="expense-form-card expense-form-card--centered">
          <div className="expense-form-title">
            <img
              src={isNaga ? "/theme-khmer/kbach-khmer-04.svg" : "/image/wallet.png"}
              alt=""
              className="expense-form-title-icon"
              style={
                isNaga
                  ? { objectFit: "contain" }
                  : undefined
              }
            />
            <span>{t("addExpenseTitle")}</span>{" "}
            <span
              style={{
                fontSize: 12,
                color: "var(--text-muted)",
                fontWeight: 400,
              }}
            >
              {t("addExpenseSub")}
            </span>
          </div>
          <form onSubmit={onSubmit} id="form-add-expense">
            <div className="form-group">
              <label className="form-label" htmlFor="input-desc">
                {t("description")}
              </label>
              <input
                id="input-desc"
                className="form-input"
                type="text"
                placeholder={t("descPlaceholder")}
                value={form.desc}
                onChange={(e) =>
                  setForm((f) => ({ ...f, desc: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="input-amount">
                {t("amount")}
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
            {banks.filter((b) => b && b.isActive !== false).length > 0 ? (
              <div className="form-group">
                <label className="form-label" htmlFor="input-bank-rate">
                  {form.currency !== budgetCurrency
                    ? "Bank Exchange Rate"
                    : "Paid via Bank"}
                </label>
                <select
                  id="input-bank-rate"
                  className="form-select"
                  value={
                    form.bankId ||
                    String(
                      (banks.find((b) => b.isDefault) || banks[0])?._id ||
                        (banks.find((b) => b.isDefault) || banks[0])?.name ||
                        "",
                    )
                  }
                  onChange={(e) =>
                    setForm((f) => ({ ...f, bankId: e.target.value }))
                  }
                >
                  {banks
                    .filter((b) => b && b.isActive !== false)
                    .map((b) => {
                      const val = String(b._id || b.name);
                      const buy = Number(b.buyRate) || 0;
                      const sell = Number(b.sellRate) || 0;
                      const rateSuffix =
                        buy > 0 || sell > 0
                          ? ` (Buy ${buy.toLocaleString()} · Sell ${sell.toLocaleString()} ៛)`
                          : "";
                      return (
                        <option key={val} value={val}>
                          {b.name}
                          {rateSuffix}
                        </option>
                      );
                    })}
                </select>
              </div>
            ) : (
              <div className="form-group">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 10,
                    background: "rgba(245, 158, 11, 0.08)",
                    border: "1px solid rgba(245, 158, 11, 0.25)",
                    fontSize: 12,
                    color: "var(--text-muted)",
                  }}
                >
                  <span>No bank rates set yet (using default {effectiveRate.toLocaleString()} ៛).</span>
                  {onOpenExchangeRates && (
                    <button
                      type="button"
                      onClick={onOpenExchangeRates}
                      style={{
                        background: "none",
                        border: "none",
                        color: "#fbbf24",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                        whiteSpace: "nowrap",
                        padding: 0,
                      }}
                    >
                      + Set Bank
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="form-group">
              <label className="form-label" htmlFor="input-category">
                {t("category")}
              </label>
              <select
                id="input-category"
                className="form-select"
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
              >
                <optgroup label={t("catNeeds")}>
                  {CATEGORIES.filter((c) => c.type === "needs").map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("catWants")}>
                  {CATEGORIES.filter((c) => c.type === "wants").map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label={t("catSavings")}>
                  {CATEGORIES.filter((c) => c.type === "savings").map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.icon} {c.label}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="input-date">
                {t("date")}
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
              {adding ? t("addingBtn") : t("addExpenseBtn")}
            </button>
          </form>
        </div>
      </div>

      {todayOpen &&
        createPortal(
          <div
            className="appearance-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setTodayOpen(false);
            }}
          >
            <div
              className="appearance-sheet shake-sheet"
              role="dialog"
              aria-modal="true"
              aria-label={t("todayHistory")}
            >
              <div className="appearance-handle-zone">
                <div className="appearance-handle" aria-hidden="true" />
              </div>

              <div className="addexp-today-sheet-head">
                <h3 className="shake-sheet-title" style={{ margin: 0 }}>
                  {t("todayHistory")}
                </h3>
                <div className="addexp-today-head-actions">
                  <button
                    type="button"
                    className="addexp-today-currency-btn"
                    onClick={() =>
                      setTodayCurrency((prev) => (prev === "USD" ? "KHR" : "USD"))
                    }
                    title={`Switch to ${isTodayKHR ? "USD ($)" : "KHR (៛)"}`}
                    aria-label={`Switch currency to ${isTodayKHR ? "USD" : "KHR"}`}
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M17 2l4 4-4 4" />
                      <path d="M3 6h18" />
                      <path d="M7 22l-4-4 4-4" />
                      <path d="M21 18H3" />
                    </svg>
                    <span>{isTodayKHR ? "៛" : "$"}</span>
                  </button>
                  <span className="addexp-today-total-pill">
                    {fmtTodayAmount(todayTotal)}
                  </span>
                </div>
              </div>

              {todayExpenses.length === 0 ? (
                <div className="addexp-today-empty">{t("noTodayExpenses")}</div>
              ) : (
                <div className="addexp-today-list">
                  {todayExpenses.map((exp, idx) => {
                    const cat = CATEGORIES.find((c) => c.id === exp.category);
                    return (
                      <div key={exp._id || exp.id || idx} className="addexp-today-row">
                        <div className="addexp-today-row-left">
                          <span className="addexp-today-cat-icon" aria-hidden="true">
                            {cat?.icon || "🧾"}
                          </span>
                          <div className="addexp-today-meta">
                            <span className="addexp-today-desc">{exp.desc}</span>
                            <span className="addexp-today-cat">{cat?.label || exp.category}</span>
                          </div>
                        </div>
                        <span className="addexp-today-amt">
                          -{fmtTodayAmount(exp.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
