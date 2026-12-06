import React from "react";
import { useLanguage } from "@shared/context/LanguageContext";
import CATEGORIES from "./categories";

export default function AddExpenseView({ form, setForm, adding, onSubmit }) {
  const { t } = useLanguage();
  return (
    <div className="expenses-view">
      <div className="expenses-view-body">
        <div className="expense-form-card expense-form-card--centered">
          <div className="expense-form-title">
            <img
              src="/image/wallet.png"
              alt=""
              className="expense-form-title-icon"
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
    </div>
  );
}
