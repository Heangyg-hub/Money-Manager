import { useState, useEffect, useCallback, useRef } from "react";
import { useSecurity } from "@shared/context/SecurityContext";
import {
  BankHistoryTableSkeleton,
  BankTotalCardSkeleton,
  BankWalletGridSkeleton,
} from "../components/DataSkeletons";
import { netPeriodDepositedByCategory } from "../utils/bankEnvelopePeriod";
import { computeWalletBalances, VAULT_META } from "../utils/expenseAffordability";
import { convertExpenseAmount } from "../utils/exchangeRateCache";

/* ── helpers ── */
function fmtAmount(v, symbol = "$") {
  return `${Number(v).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
}
function fmtKHR(v, rate) {
  if (!rate || rate <= 0) return null;
  return `${Math.round(Number(v) * rate).toLocaleString("en-US")} ៛`;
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

/* ── Notification hook ── */
let _nid = 0;
function useNotifications() {
  const [notifs, setNotifs] = useState([]);
  const push = useCallback((msg, kind = "success") => {
    const id = ++_nid;
    setNotifs((n) => [...n, { id, msg, kind }]);
    setTimeout(() => setNotifs((n) => n.filter((x) => x.id !== id)), 3200);
  }, []);
  return { notifs, push };
}

/* ── Confirm Dialog ── */
function ConfirmDialog({ message, onConfirm, onCancel }) {
  return (
    <div
      className="confirm-overlay"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="confirm-dialog">
        <div className="confirm-dialog-icon">🏦</div>
        <div className="confirm-dialog-title">Withdraw from Bank?</div>
        <div className="confirm-dialog-message">{message}</div>
        <div className="confirm-dialog-actions">
          <button className="btn-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn-confirm-delete" onClick={onConfirm}>
            Yes, Withdraw
          </button>
        </div>
      </div>
    </div>
  );
}


/* ── Leftover Summary Panel ── */
function LeftoverPanel({
  allocated,
  spent,
  remaining,
  salary,
  symbol,
  showKHR,
  khrRate,
  periodInfo,
  isBimonthly,
  availableByCategory = {},
  periodDepositedTotal = 0,
  periodDepositedByCategory = {},
  onQuickDeposit,
  onDepositAll,
  depositAllBusy = false,
}) {
  if (!salary || salary <= 0) return null;

  const categories = [
    {
      id: "needs",
      label: "Needs",
      iconSrc: "/image/wallet.png",
      color: "var(--color-needs)",
      bg: "var(--color-needs-bg)",
      allocated: allocated?.needs || 0,
      spent: spent?.needs || 0,
    },
    {
      id: "wants",
      label: "Wants",
      iconSrc: "/image/dog.png",
      color: "var(--color-wants)",
      bg: "var(--color-wants-bg)",
      allocated: allocated?.wants || 0,
      spent: spent?.wants || 0,
    },
    {
      id: "savings",
      label: "Savings & Debt",
      iconSrc: "/image/piggy-bank.png",
      color: "var(--color-savings)",
      bg: "var(--color-savings-bg)",
      allocated: allocated?.savings || 0,
      spent: spent?.savings || 0,
    },
  ];

  const totalLeftover = ["needs", "wants", "savings"].reduce(
    (sum, key) => sum + Math.max(0, Number(availableByCategory?.[key] || 0)),
    0,
  );
  const hasOverBudget = categories.some((cat) => cat.spent > cat.allocated);
  // Show categories that have leftover OR are over budget — hide only if leftover=0 and on-budget
  const visibleCategories = categories.filter((cat) => {
    const avail = Number(availableByCategory?.[cat.id] || 0);
    const isOver = cat.spent > cat.allocated;
    return avail > 0 || isOver;
  });

  return (
    <div className="bank-leftover-panel">
      <div className="bank-leftover-header">
        <div className="bank-leftover-title">
          💡 Current Period Leftover
          {isBimonthly && periodInfo && (
            <span className="bank-leftover-period-tag">{periodInfo.label}</span>
          )}
        </div>
        <div className="bank-leftover-sub">
          Only categories under budget have unspent money you can deposit.
          {hasOverBudget && totalLeftover > 0
            ? " Over-budget amounts do not count toward the total below."
            : hasOverBudget
              ? " Over-budget categories have nothing to deposit."
              : " Deposit leftover into your bank wallets."}
        </div>
      </div>

      {/* Per-category breakdown */}
      <div className="bank-leftover-grid">
        {visibleCategories.map((cat) => {
          const leftoverRaw = Number(
            availableByCategory?.[cat.id] ??
              Math.max(0, cat.allocated - cat.spent),
          );
          const depositedForCategory = Number(
            periodDepositedByCategory?.[cat.id] || 0,
          );
          const leftover = Math.max(0, leftoverRaw);
          const usedPct =
            cat.allocated > 0
              ? Math.min(100, (cat.spent / cat.allocated) * 100)
              : 0;
          const isOver = cat.spent > cat.allocated;
          const overBy = isOver ? cat.spent - cat.allocated : 0;

          return (
            <div
              key={cat.id}
              className={`bank-leftover-card${isOver ? " bank-leftover-card--over" : ""}`}
            >
              <div className="bank-leftover-card-top">
                <div className="bank-leftover-card-head-text">
                  <span
                    className="bank-leftover-card-title"
                    style={{ color: cat.color }}
                  >
                    {cat.label}
                  </span>
                  <span className="bank-leftover-card-target">Wallet</span>
                </div>
                <span className="bank-leftover-card-icon">
                  {cat.iconSrc ? (
                    <img
                      src={cat.iconSrc}
                      alt=""
                      className="paycheck-bucket-icon-img"
                      draggable={false}
                    />
                  ) : null}
                </span>
              </div>

              {/* mini progress bar */}
              <div className="bank-leftover-progress-track">
                <div
                  className="bank-leftover-progress-fill"
                  style={{
                    width: `${usedPct}%`,
                    background: isOver ? "var(--color-danger)" : cat.color,
                  }}
                />
              </div>

              <div className="bank-leftover-row">
                <div>
                  <div className="bank-leftover-card-sublabel">Allocated</div>
                  <div className="bank-leftover-card-val">
                    {fmtAmount(cat.allocated, symbol)}
                  </div>
                </div>
                <div>
                  <div className="bank-leftover-card-sublabel">Spent</div>
                  <div
                    className="bank-leftover-card-val"
                    style={{ color: cat.color }}
                  >
                    {fmtAmount(cat.spent, symbol)}
                  </div>
                </div>
                <div>
                  <div className="bank-leftover-card-sublabel">
                    {isOver ? "Over budget" : "Unspent"}
                  </div>
                  <div
                    className={`bank-leftover-card-val bank-leftover-highlight${isOver ? " bank-leftover-over" : ""}`}
                  >
                    {isOver
                      ? fmtAmount(overBy, symbol)
                      : fmtAmount(leftover, symbol)}
                  </div>
                  {isOver ? (
                    <div className="bank-leftover-unspent-zero">
                      Unspent to deposit: {fmtAmount(0, symbol)}
                    </div>
                  ) : (
                    showKHR &&
                    khrRate > 0 && (
                      <div style={{ fontSize: 11, color: "#d4a843" }}>
                        {fmtKHR(leftover, khrRate)}
                      </div>
                    )
                  )}
                  {depositedForCategory > 0 && (
                    <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      Deposited this period:{" "}
                      {fmtAmount(depositedForCategory, symbol)}
                    </div>
                  )}
                </div>
              </div>

              {leftover > 0 && (
                <button
                  className="bank-quick-deposit-btn"
                  onClick={() => onQuickDeposit(cat, leftover)}
                  id={`btn-quick-deposit-${cat.id}`}
                >
                  ➕ Deposit {fmtAmount(leftover, symbol)} leftover
                </button>
              )}
              {isOver && (
                <div className="bank-over-badge">
                  ⚠ Spent {fmtAmount(overBy, symbol)} more than allocated — not
                  available to deposit
                </div>
              )}
            </div>
          );
        })}
      </div>

      {visibleCategories.length === 0 && (
        <div className="empty-state" style={{ padding: "18px 16px" }}>
          <div className="empty-state-title">
            All leftover already deposited for this period
          </div>
          <div className="empty-state-sub">
            It will show again automatically in the next period/month.
          </div>
        </div>
      )}

      {/* Total leftover footer */}
      <div className="bank-leftover-total">
        <div className="bank-leftover-total-left">
          <span className="bank-leftover-total-label">
            Total Unspent Budget
            {hasOverBudget && (
              <span
                className="bank-leftover-total-khr"
                style={{ display: "block", marginTop: 4 }}
              >
                Excludes over-budget categories
              </span>
            )}
          </span>
          {periodDepositedTotal > 0 && (
            <span
              className="bank-leftover-total-khr"
              style={{ color: "var(--text-muted)" }}
            >
              Deposited this period: {fmtAmount(periodDepositedTotal, symbol)}
            </span>
          )}
          {showKHR && khrRate > 0 && (
            <span className="bank-leftover-total-khr">
              {fmtKHR(totalLeftover, khrRate)}
            </span>
          )}
        </div>
        <div className="bank-leftover-total-right">
          <span className="bank-leftover-total-amount">
            {fmtAmount(totalLeftover, symbol)}
          </span>
          {totalLeftover > 0 && (
            <button
              type="button"
              className="bank-deposit-all-btn"
              id="btn-deposit-all-leftover"
              disabled={depositAllBusy}
              onClick={() => onDepositAll?.()}
            >
              🏦 Deposit All
            </button>
          )}
        </div>
      </div>
    </div>
  );
}


/* ── Return bank savings → current period spending ── */
function EnvelopeReturnDialog({
  categoryLabel,
  symbol,
  maxBalance,
  periodLabel,
  busy,
  onClose,
  onConfirm,
}) {
  const [amount, setAmount] = useState("");

  return (
    <div
      className="confirm-overlay"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div className="envelope-return-dialog">
        <div className="envelope-return-dialog-icon">💡</div>
        <div className="envelope-return-dialog-title">
          Add to Current Period Leftover
        </div>
        <p className="envelope-return-dialog-desc">
          Move up to {fmtAmount(maxBalance, symbol)} from your{" "}
          <strong>{categoryLabel}</strong> bank wallet back into this period&apos;s
          spending pool ({periodLabel || "this period"}). Your saved balance goes
          down by the same amount.
        </p>
        <label className="form-label" htmlFor="envelope-return-amount">
          Amount
        </label>
        <input
          id="envelope-return-amount"
          className="form-input"
          type="number"
          min="0.01"
          step="0.01"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={busy}
          autoFocus
        />
        <div className="envelope-return-dialog-actions">
          <button
            type="button"
            className="btn-cancel"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn-confirm-delete"
            onClick={() => onConfirm(amount)}
            disabled={busy}
          >
            {busy ? "…" : "Add to period"}
          </button>
        </div>
      </div>
    </div>
  );
}


const VAULT_LABEL_PRESETS = ["Opening balance", "Bonus", "Gift", "Life reserve"];

function VaultAddSheet({
  currency = "USD",
  symbol = "$",
  buyRate = 4000,
  sellRate = 4000,
  busy = false,
  onClose,
  onSubmit,
}) {
  const [label, setLabel] = useState("Opening balance");
  const [amount, setAmount] = useState("");
  const [inputCurrency, setInputCurrency] = useState(currency);
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState("");

  const { convertedAmount, appliedRate, appliedRateType } = convertExpenseAmount({
    amount,
    fromCurrency: inputCurrency,
    toCurrency: currency,
    buyRate,
    sellRate,
  });

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({
      label: label.trim() || "Life Vault deposit",
      rawAmount: Number(amount),
      convertedAmount,
      inputCurrency,
      date,
      note: note.trim(),
    });
  }

  return (
    <div
      className="vault-sheet-overlay"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form className="vault-sheet" onSubmit={handleSubmit} role="dialog" aria-modal="true">
        <div className="vault-sheet-handle" aria-hidden="true" />
        <div className="vault-sheet-head">
          <div>
            <h3 className="vault-sheet-title">🔒 Add to Life Vault</h3>
            <p className="vault-sheet-sub">
              Locked overall money — cannot be spent until transferred to a wallet.
            </p>
          </div>
          <button type="button" className="vault-sheet-close" onClick={onClose} disabled={busy}>
            ✕
          </button>
        </div>

        <div>
          <label className="form-label">Source / Label</label>
          <div className="vault-chip-row" style={{ marginBottom: 8 }}>
            {VAULT_LABEL_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className={`vault-chip ${label === preset ? "active" : ""}`}
                onClick={() => setLabel(preset)}
              >
                {preset}
              </button>
            ))}
          </div>
          <input
            className="form-input"
            type="text"
            placeholder="e.g. Opening balance, Year-end bonus"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            required
          />
        </div>

        <div>
          <label className="form-label">Amount</label>
          <div style={{ display: "flex", gap: 8 }}>
            <select
              className="form-select"
              style={{ width: 84, padding: "10px 8px", backgroundImage: "none" }}
              value={inputCurrency}
              onChange={(e) => setInputCurrency(e.target.value)}
            >
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
            <input
              className="form-input"
              type="number"
              min="0.01"
              step="any"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
              required
            />
          </div>
          {Number(amount) > 0 && inputCurrency !== currency && (
            <div className="bank-calc-hint" style={{ marginTop: 6 }}>
              Adds <strong>{fmtAmount(convertedAmount, symbol)}</strong> to Life Vault (
              {appliedRateType === "buy" ? "Buy" : "Sell"} rate:{" "}
              {appliedRate.toLocaleString("en-US", { maximumFractionDigits: 2 })} ៛)
            </div>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label className="form-label">Date</label>
            <input
              className="form-input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="form-label">Note (optional)</label>
            <input
              className="form-input"
              type="text"
              placeholder="Optional note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          <button type="button" className="btn-cancel" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            className="life-vault-btn life-vault-btn--add"
            style={{ flex: 1 }}
            disabled={busy || !(Number(amount) > 0)}
          >
            {busy ? "Saving…" : "🔒 Lock in Life Vault"}
          </button>
        </div>
      </form>
    </div>
  );
}

function VaultMoveSheet({
  vaultBalance = 0,
  wallets = [],
  walletBalances = {},
  initialTarget = "needs",
  symbol = "$",
  busy = false,
  security,
  onClose,
  onSubmit,
}) {
  const [toCategory, setToCategory] = useState(
    ["needs", "wants", "savings"].includes(initialTarget) ? initialTarget : "needs",
  );
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [pin, setPin] = useState("");
  const [authError, setAuthError] = useState("");
  const [verified, setVerified] = useState(() => !security?.enabled);

  const setShare = (ratio) => {
    const val = Math.max(0, Math.floor(vaultBalance * ratio * 100) / 100);
    setAmount(val > 0 ? String(val) : "");
  };

  async function handleBiometricUnlock() {
    setAuthError("");
    try {
      const ok = await security.unlockWithBiometrics();
      if (ok) setVerified(true);
      else setAuthError("Biometric verification failed.");
    } catch {
      setAuthError("Biometric verification cancelled.");
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const numeric = Number(amount);
    if (!numeric || numeric <= 0) return;

    if (security?.enabled && !verified) {
      if (!pin.trim()) {
        setAuthError("Enter your passcode to move money out of Life Vault.");
        return;
      }
      const ok = await security.unlockWithPasscode(pin.trim());
      if (!ok) {
        setAuthError("Incorrect passcode.");
        return;
      }
      setVerified(true);
    }

    onSubmit({
      toCategory,
      amount: numeric,
      note: note.trim(),
    });
  }

  return (
    <div
      className="vault-sheet-overlay"
      onClick={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form className="vault-sheet" onSubmit={handleSubmit} role="dialog" aria-modal="true">
        <div className="vault-sheet-handle" aria-hidden="true" />
        <div className="vault-sheet-head">
          <div>
            <h3 className="vault-sheet-title">⇄ Move from Life Vault</h3>
            <p className="vault-sheet-sub">
              Vault available: <strong style={{ color: "#fde68a" }}>{fmtAmount(vaultBalance, symbol)}</strong>
            </p>
          </div>
          <button type="button" className="vault-sheet-close" onClick={onClose} disabled={busy}>
            ✕
          </button>
        </div>

        <div>
          <label className="form-label">Move Into Wallet</label>
          <div className="vault-wallet-targets">
            {wallets.map((w) => (
              <button
                key={w.id}
                type="button"
                className={`vault-wallet-target ${toCategory === w.id ? "selected" : ""}`}
                onClick={() => setToCategory(w.id)}
              >
                <img src={w.iconSrc} alt="" draggable={false} />
                <span className="vault-wallet-target-name">{w.label}</span>
                <span className="vault-wallet-target-bal">
                  {fmtAmount(walletBalances[w.id] || 0, symbol)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
            <label className="form-label" style={{ margin: 0 }}>Amount ({symbol})</label>
            <div className="vault-chip-row">
              <button type="button" className="vault-chip" onClick={() => setShare(0.25)}>25%</button>
              <button type="button" className="vault-chip" onClick={() => setShare(0.5)}>50%</button>
              <button type="button" className="vault-chip" onClick={() => setAmount(String(vaultBalance))}>All</button>
            </div>
          </div>
          <input
            className="form-input"
            type="number"
            min="0.01"
            max={vaultBalance}
            step="any"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div>
          <label className="form-label">Reason (optional)</label>
          <input
            className="form-input"
            type="text"
            placeholder="e.g. Cover extra medical / family expense"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {security?.enabled && !verified && (
          <div style={{
            padding: "12px 14px",
            borderRadius: 12,
            background: "rgba(245, 158, 11, 0.08)",
            border: "1px solid rgba(245, 158, 11, 0.28)",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <label className="form-label" style={{ margin: 0, color: "#fde68a" }}>
                🔐 Confirm Passcode to Unlock Vault
              </label>
              {security.biometricsEnabled && security.biometricsSupported && (
                <button
                  type="button"
                  className="vault-chip"
                  onClick={handleBiometricUnlock}
                >
                  Use Biometrics
                </button>
              )}
            </div>
            <input
              className="form-input"
              type="password"
              inputMode="numeric"
              placeholder="Enter passcode"
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                setAuthError("");
              }}
            />
            {authError && (
              <div style={{ color: "#f87171", fontSize: 12, marginTop: 5 }}>{authError}</div>
            )}
          </div>
        )}

        <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
          <button type="button" className="btn-cancel" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            className="life-vault-btn life-vault-btn--add"
            style={{ flex: 1 }}
            disabled={busy || !(Number(amount) > 0) || Number(amount) > vaultBalance + 0.0001}
          >
            {busy ? "Moving…" : `Move to ${wallets.find((w) => w.id === toCategory)?.label || "Wallet"}`}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ══════════════════════════════════════
   CURRENCY BANK PAGE
══════════════════════════════════════ */
export default function CurrencyBankPage({
  salaryInfo,
  salary = 0,
  allocated = {},
  spent = {},
  remaining = 0,
  periodInfo = null,
  isBimonthly = false,
  activePeriodLabel = "",
  totalPeriodDays = 0,
  daysLeft = 0,
  buyRate = 0,
  sellRate = 0,
  onEntriesChange = null,
  initialVaultMoveTarget = null,
  onConsumedVaultTarget = null,
}) {
  const WALLET_CATEGORIES = [
    { id: "needs", label: "Needs", iconSrc: "/image/wallet.png" },
    { id: "wants", label: "Wants", iconSrc: "/image/dog.png" },
    { id: "savings", label: "Savings & Debt", iconSrc: "/image/piggy-bank.png" },
  ];
  const ALL_WALLETS = [
    { id: VAULT_META.id, label: `🔒 ${VAULT_META.label}` },
    ...WALLET_CATEGORIES,
  ];
  const security = useSecurity();

  const symbol = salaryInfo?.symbol || "$";
  const khrRate = buyRate || salaryInfo?.khrRate || 0;
  const effectiveBuy = buyRate > 0 ? buyRate : khrRate > 0 ? khrRate : 4000;
  const effectiveSell = sellRate > 0 ? sellRate : khrRate > 0 ? khrRate : 4000;
  const showKHR = salaryInfo?.showKHR || false;
  const currency = salaryInfo?.currency || "USD";

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");
  const [saving, setSaving] = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [envelopeReturnCat, setEnvelopeReturnCat] = useState(null);
  const [vaultAddOpen, setVaultAddOpen] = useState(false);
  const [vaultMoveTarget, setVaultMoveTarget] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editVals, setEditVals] = useState({});
  const [bankPage, setBankPage] = useState(1);
  const [bankPageSize, setBankPageSize] = useState(5);
  const { notifs, push } = useNotifications();

  const blankForm = {
    label: "",
    amount: "",
    inputCurrency: currency,
    note: "",
    date: todayISO(),
    periodLabel: "",
    walletCategory: "general",
  };
  const [form, setForm] = useState(blankForm);
  const [transferForm, setTransferForm] = useState({
    fromCategory: "general",
    toCategory: "savings",
    amount: "",
    date: todayISO(),
    note: "",
  });

  /* fetch entries */
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/bank");
        if (res.ok) {
          const loaded = await res.json();
          setEntries(loaded);
          if (onEntriesChange) onEntriesChange(loaded);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [onEntriesChange]);

  // Open Move sheet automatically when arriving from Expense Confirm Vault shortcut
  useEffect(() => {
    if (initialVaultMoveTarget) {
      setVaultMoveTarget(initialVaultMoveTarget);
      if (onConsumedVaultTarget) onConsumedVaultTarget();
    }
  }, [initialVaultMoveTarget, onConsumedVaultTarget]);

  const updateEntries = useCallback(
    (updater) => {
      setEntries((prev) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        if (onEntriesChange) onEntriesChange(next);
        return next;
      });
    },
    [onEntriesChange],
  );

  const detectDepositCategory = useCallback((entry) => {
    if (entry?.walletCategory && entry.walletCategory !== "general")
      return entry.walletCategory;
    const text = `${entry?.label || ""} ${entry?.note || ""}`.toLowerCase();
    if (text.includes("needs")) return "needs";
    if (text.includes("wants")) return "wants";
    if (text.includes("savings") || text.includes("debt")) return "savings";
    return "general";
  }, []);

  const normalizedEntries = entries.map((e) => ({
    ...e,
    transactionType: e.transactionType || "deposit",
    walletCategory: e.walletCategory || detectDepositCategory(e),
  }));

  const safeWalletBalances = computeWalletBalances(normalizedEntries);
  const vaultBalance = Math.max(0, safeWalletBalances.general || 0);
  const spendableTotal =
    Math.max(0, safeWalletBalances.needs || 0) +
    Math.max(0, safeWalletBalances.wants || 0) +
    Math.max(0, safeWalletBalances.savings || 0);
  const totalDeposited = vaultBalance + spendableTotal;
  const monthlyNeedsBudget = isBimonthly
    ? (allocated?.needs || 0) * 2
    : allocated?.needs || 0;
  const vaultMonthsCovered =
    monthlyNeedsBudget > 0 && vaultBalance > 0
      ? vaultBalance / monthlyNeedsBudget
      : 0;
  const currentPeriodLabel = (activePeriodLabel || "").trim();

  const periodEntries = currentPeriodLabel
    ? normalizedEntries.filter(
        (e) =>
          (e?.periodLabel || "").trim() === currentPeriodLabel &&
          e.transactionType === "deposit",
      )
    : [];
  const periodDepositedTotal = periodEntries.reduce(
    (sum, e) => sum + (Number(e.amount) || 0),
    0,
  );
  const periodDepositedByCategory = netPeriodDepositedByCategory(
    normalizedEntries,
    currentPeriodLabel,
    detectDepositCategory,
  );

  const leftoverByCategoryRaw = {
    needs: Math.max(0, (allocated?.needs || 0) - (spent?.needs || 0)),
    wants: Math.max(0, (allocated?.wants || 0) - (spent?.wants || 0)),
    savings: Math.max(0, (allocated?.savings || 0) - (spent?.savings || 0)),
  };

  const currentPeriodAvailableByCategory = {
    needs: Math.max(
      0,
      leftoverByCategoryRaw.needs - Math.max(0, periodDepositedByCategory.needs || 0),
    ),
    wants: Math.max(
      0,
      leftoverByCategoryRaw.wants - Math.max(0, periodDepositedByCategory.wants || 0),
    ),
    savings: Math.max(
      0,
      leftoverByCategoryRaw.savings - Math.max(0, periodDepositedByCategory.savings || 0),
    ),
  };

  const totalBankPages = Math.max(
    1,
    Math.ceil(normalizedEntries.length / bankPageSize),
  );
  const currentBankPage = Math.min(bankPage, totalBankPages);
  const bankOffset = (currentBankPage - 1) * bankPageSize;
  const bankPageItems = normalizedEntries.slice(
    bankOffset,
    bankOffset + bankPageSize,
  );

  useEffect(() => {
    setBankPage(1);
  }, [bankPageSize, normalizedEntries.length]);

  useEffect(() => {
    if (bankPage > totalBankPages) setBankPage(1);
  }, [totalBankPages, bankPage]);

  const bankHistoryPagination =
    normalizedEntries.length > 0 ? (
      <div className="expense-pagination">
        <div className="expense-pagination-info">
          Showing {bankOffset + 1} - {bankOffset + bankPageItems.length} of{" "}
          {normalizedEntries.length}
        </div>
        {totalBankPages > 1 && (
          <div className="expense-pagination-controls">
            <button
              type="button"
              className="pagination-btn"
              disabled={currentBankPage === 1}
              onClick={() => setBankPage(1)}
            >
              «
            </button>
            <button
              type="button"
              className="pagination-btn"
              disabled={currentBankPage === 1}
              onClick={() => setBankPage((p) => Math.max(1, p - 1))}
            >
              Prev
            </button>
            <span className="expense-pagination-page">
              Page {currentBankPage} of {totalBankPages}
            </span>
            <button
              type="button"
              className="pagination-btn"
              disabled={currentBankPage === totalBankPages}
              onClick={() => setBankPage((p) => Math.min(totalBankPages, p + 1))}
            >
              Next
            </button>
            <button
              type="button"
              className="pagination-btn"
              disabled={currentBankPage === totalBankPages}
              onClick={() => setBankPage(totalBankPages)}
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
              value={bankPageSize}
              onChange={(e) => setBankPageSize(Number(e.target.value))}
            >
              <option value={5}>5</option>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
        </div>
      </div>
    ) : null;

  /* deposit every category's available leftover into its wallet */
  async function handleDepositAllLeftover() {
    const periodTag = currentPeriodLabel;
    const toDeposit = WALLET_CATEGORIES.map((cat) => ({
      ...cat,
      amount: Number(currentPeriodAvailableByCategory[cat.id] || 0),
    })).filter((c) => c.amount > 0.0001);

    if (toDeposit.length === 0) {
      push("No leftover available to deposit for this period.", "error");
      return;
    }

    setSaving(true);
    try {
      const savedEntries = [];
      const baseId = Date.now();
      for (let i = 0; i < toDeposit.length; i++) {
        const { id, label, amount } = toDeposit[i];
        const payload = {
          id: baseId + i,
          label: `${label} leftover${periodTag ? ` — ${periodTag}` : ""}`,
          amount,
          transactionType: "deposit",
          walletCategory: id,
          originalAmount: amount,
          originalCurrency: currency,
          note: `Unspent ${label} budget`,
          date: todayISO(),
          periodLabel: periodTag,
        };
        const res = await fetch("/api/bank", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`Failed to deposit ${label} leftover`);
        savedEntries.push(await res.json());
      }
      updateEntries((prev) => [...savedEntries, ...prev]);
      setTab("overview");
      const total = savedEntries.reduce(
        (sum, e) => sum + (Number(e.amount) || 0),
        0,
      );
      push(
        `✅ Deposited ${fmtAmount(total, symbol)} into your Currency Bank (${toDeposit.map((c) => c.label).join(" · ")})!`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  /* quick-deposit pre-fill from leftover panel */
  function handleQuickDeposit(cat, leftover) {
    const periodTag = currentPeriodLabel;
    const detectedCategory = cat?.id || "general";
    setForm({
      label: `${cat.label} leftover${periodTag ? " — " + periodTag : ""}`,
      amount: String(Number(leftover).toFixed(2)),
      inputCurrency: currency,
      note: `Unspent ${cat.label} budget`,
      date: todayISO(),
      periodLabel: periodTag,
      walletCategory: detectedCategory,
    });
    setTab("deposit");
  }

  /* deposit */
  async function handleDeposit(ev) {
    ev.preventDefault();
    if (!form.label.trim() || !form.amount || Number(form.amount) <= 0) {
      push("Please fill all required fields.", "error");
      return;
    }
    setSaving(true);
    const { convertedAmount: finalAmount } = convertExpenseAmount({
      amount: form.amount,
      fromCurrency: form.inputCurrency,
      toCurrency: currency,
      buyRate: effectiveBuy,
      sellRate: effectiveSell,
    });

    try {
      const normalizedCategory = form.walletCategory || "general";
      const isCurrentPeriodDeposit = Boolean(
        isBimonthly &&
        currentPeriodLabel &&
        form.periodLabel?.trim() === currentPeriodLabel &&
        ["needs", "wants", "savings"].includes(normalizedCategory),
      );
      if (isCurrentPeriodDeposit) {
        const available = Number(
          currentPeriodAvailableByCategory[normalizedCategory] || 0,
        );
        if (finalAmount > available + 0.0001) {
          push(
            `Only ${fmtAmount(available, symbol)} is available to deposit for ${normalizedCategory} this period.`,
            "error",
          );
          setSaving(false);
          return;
        }
      }

      const payload = {
        id: Date.now(),
        label: form.label.trim(),
        amount: finalAmount,
        transactionType: "deposit",
        walletCategory: normalizedCategory,
        originalAmount: Number(form.amount),
        originalCurrency: form.inputCurrency,
        note: form.note.trim(),
        date: form.date,
        periodLabel: form.periodLabel.trim(),
      };

      const res = await fetch("/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to deposit");
      const saved = await res.json();
      updateEntries((prev) => [saved, ...prev]);
      setForm({ ...blankForm, inputCurrency: currency });
      setTab("overview");
      push(
        `✅ Deposited ${fmtAmount(saved.amount, symbol)} into your Currency Bank!`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleVaultAdd({ label, rawAmount, convertedAmount, inputCurrency, date, note }) {
    if (!rawAmount || rawAmount <= 0) return;
    setSaving(true);
    try {
      const payload = {
        id: Date.now(),
        label,
        amount: convertedAmount,
        transactionType: "deposit",
        walletCategory: "general",
        originalAmount: rawAmount,
        originalCurrency: inputCurrency,
        note,
        date,
        periodLabel: "",
      };
      const res = await fetch("/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add to Life Vault");
      updateEntries((prev) => [data, ...prev]);
      setVaultAddOpen(false);
      push(`🔒 Locked ${fmtAmount(data.amount, symbol)} in your Life Vault!`, "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleVaultMove({ toCategory, amount, note }) {
    if (!amount || amount <= 0) return;
    if (amount > vaultBalance + 0.0001) {
      push("Amount exceeds your Life Vault balance.", "error");
      return;
    }
    const targetLabel =
      WALLET_CATEGORIES.find((w) => w.id === toCategory)?.label || toCategory;
    setSaving(true);
    try {
      const payload = {
        id: Date.now(),
        label: `Transfer Life Vault → ${targetLabel}`,
        amount,
        transactionType: "transfer",
        walletCategory: "general",
        fromCategory: "general",
        toCategory,
        originalAmount: amount,
        originalCurrency: currency,
        note: note || `Unlocked from Life Vault to ${targetLabel}`,
        date: todayISO(),
        periodLabel: currentPeriodLabel,
      };
      const res = await fetch("/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to move funds");
      updateEntries((prev) => [data, ...prev]);
      setVaultMoveTarget(null);
      push(
        `Moved ${fmtAmount(amount, symbol)} to ${targetLabel} wallet. Tap + on ${targetLabel} to spend it this period.`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleTransfer(ev) {
    ev.preventDefault();
    const amount = Number(transferForm.amount);
    if (!amount || amount <= 0) {
      push("Transfer amount must be greater than 0.", "error");
      return;
    }
    if (transferForm.fromCategory === transferForm.toCategory) {
      push("Choose different source and destination wallets.", "error");
      return;
    }
    const fromBalance = Number(
      safeWalletBalances[transferForm.fromCategory] || 0,
    );
    if (amount > fromBalance + 0.0001) {
      push(
        `Not enough balance in ${transferForm.fromCategory} wallet.`,
        "error",
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        id: Date.now(),
        label: `Transfer ${transferForm.fromCategory} → ${transferForm.toCategory}`,
        amount,
        transactionType: "transfer",
        walletCategory: "general",
        fromCategory: transferForm.fromCategory,
        toCategory: transferForm.toCategory,
        originalAmount: amount,
        originalCurrency: currency,
        note: transferForm.note.trim(),
        date: transferForm.date,
        periodLabel: currentPeriodLabel,
      };
      const res = await fetch("/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to transfer funds");
      const saved = await res.json();
      updateEntries((prev) => [saved, ...prev]);
      setTransferForm({
        fromCategory: "general",
        toCategory: "savings",
        amount: "",
        date: todayISO(),
        note: "",
      });
      setTab("overview");
      push("Wallet transfer completed.", "success");
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  async function submitEnvelopeReturn(amountRaw) {
    if (!envelopeReturnCat) return;
    const amount = Number(amountRaw);
    if (!amount || amount <= 0) {
      push("Enter a valid amount.", "error");
      return;
    }
    const bal = Number(safeWalletBalances[envelopeReturnCat.id] || 0);
    if (amount > bal + 0.0001) {
      push(`This wallet only has ${fmtAmount(bal, symbol)}.`, "error");
      return;
    }
    const pl = currentPeriodLabel;
    if (!pl) {
      push("Open Currency Bank from the dashboard so the period is set.", "error");
      return;
    }
    const catLabel = envelopeReturnCat.label;
    setSaving(true);
    try {
      const payload = {
        id: Date.now(),
        label: `Return to period — ${catLabel} — ${pl}`,
        amount,
        transactionType: "withdraw",
        walletCategory: envelopeReturnCat.id,
        envelopeReturn: true,
        originalAmount: amount,
        originalCurrency: currency,
        note: "Moved from Currency Bank into Current Period Leftover for spending",
        date: todayISO(),
        periodLabel: pl,
      };
      const res = await fetch("/api/bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to record return");
      const saved = await res.json();
      updateEntries((prev) => [saved, ...prev]);
      setEnvelopeReturnCat(null);
      push(
        `Added ${fmtAmount(saved.amount, symbol)} back to your ${catLabel} period pool.`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setSaving(false);
    }
  }

  /* withdraw */
  async function doWithdraw() {
    try {
      const res = await fetch(`/api/bank/${confirmDel.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to withdraw");
      updateEntries((prev) => prev.filter((e) => e.id !== confirmDel.id));
      push(`Withdrew "${confirmDel.label}" from your bank.`, "info");
      setConfirmDel(null);
    } catch (err) {
      push(err.message, "error");
    }
  }

  /* edit */
  function startEdit(entry) {
    setEditingId(entry.id);
    setEditVals({
      label: entry.label,
      amount: entry.originalAmount || entry.amount,
      inputCurrency: entry.originalCurrency || currency,
      note: entry.note || "",
      date: entry.date,
      periodLabel: entry.periodLabel || "",
      walletCategory: entry.walletCategory || "general",
      transactionType: entry.transactionType || "deposit",
      fromCategory: entry.fromCategory || "",
      toCategory: entry.toCategory || "",
    });
  }
  async function saveEdit(id) {
    let finalAmount = Number(editVals.amount);
    const rate = khrRate > 0 ? khrRate : 4000;
    if (editVals.inputCurrency === "KHR" && currency === "USD")
      finalAmount /= rate;
    else if (editVals.inputCurrency === "USD" && currency === "KHR")
      finalAmount *= rate;
    const payload = {
      label: editVals.label,
      amount: finalAmount,
      originalAmount: Number(editVals.amount),
      originalCurrency: editVals.inputCurrency,
      note: editVals.note,
      date: editVals.date,
      periodLabel: editVals.periodLabel,
      walletCategory: editVals.walletCategory || "general",
      transactionType: editVals.transactionType || "deposit",
      fromCategory: editVals.fromCategory || "",
      toCategory: editVals.toCategory || "",
    };
    try {
      const res = await fetch(`/api/bank/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update");
      const updated = await res.json();
      updateEntries((prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...updated } : e)),
      );
      setEditingId(null);
      push("Bank entry updated!", "success");
    } catch (err) {
      push(err.message, "error");
    }
  }

  /* mobile segmented view state */
  const [mobileSection, setMobileSection] = useState("balance");
  const [walletScope, setWalletScope] = useState("monthly"); // 'monthly' | 'vault'
  const [activeBalanceCard, setActiveBalanceCard] = useState("needs");
  const balanceCardOrder = ["needs", "wants", "savings"];
  const touchStartX = useRef(null);

  const handleCardTouchStart = (e) => {
    touchStartX.current = e.touches?.[0]?.clientX ?? null;
  };

  const handleCardTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== "number") return;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 42) return;
    const idx = balanceCardOrder.indexOf(activeBalanceCard);
    if (delta < 0 && idx < balanceCardOrder.length - 1) {
      setActiveBalanceCard(balanceCardOrder[idx + 1]);
    } else if (delta > 0 && idx > 0) {
      setActiveBalanceCard(balanceCardOrder[idx - 1]);
    }
  };

  /* sparkline */
  const last6 = [...normalizedEntries]
    .filter((e) => (e.transactionType || "deposit") === "deposit")
    .slice(0, 6)
    .reverse();
  const maxAmt = Math.max(...last6.map((e) => e.amount), 1);

  /* mobile hero donut segments (separated by scope: Monthly vs Life Vault) */
  const effectiveKhrRate = khrRate > 0 ? khrRate : 4000;
  const donutSegments =
    walletScope === "vault"
      ? [{ id: "general", value: vaultBalance, color: VAULT_META.color }]
      : [
          { id: "needs", value: Math.max(0, safeWalletBalances.needs || 0), color: "var(--color-needs)" },
          { id: "wants", value: Math.max(0, safeWalletBalances.wants || 0), color: "var(--color-wants)" },
          { id: "savings", value: Math.max(0, safeWalletBalances.savings || 0), color: "var(--color-savings)" },
        ];
  const scopeHeroTotal = walletScope === "vault" ? vaultBalance : spendableTotal;
  const donutTotal = donutSegments.reduce((s, seg) => s + seg.value, 0);
  const donutCircumference = 2 * Math.PI * 38;
  let donutOffset = 0;

  return (
    <div className="bank-page">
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
      {confirmDel && (
        <ConfirmDialog
          message={`"${confirmDel.label}" — ${fmtAmount(confirmDel.amount, symbol)}`}
          onConfirm={doWithdraw}
          onCancel={() => setConfirmDel(null)}
        />
      )}
      {envelopeReturnCat && (
        <EnvelopeReturnDialog
          categoryLabel={envelopeReturnCat.label}
          symbol={symbol}
          maxBalance={safeWalletBalances[envelopeReturnCat.id] || 0}
          periodLabel={currentPeriodLabel}
          busy={saving}
          onClose={() => !saving && setEnvelopeReturnCat(null)}
          onConfirm={submitEnvelopeReturn}
        />
      )}
      {vaultAddOpen && (
        <VaultAddSheet
          currency={currency}
          symbol={symbol}
          buyRate={effectiveBuy}
          sellRate={effectiveSell}
          busy={saving}
          onClose={() => !saving && setVaultAddOpen(false)}
          onSubmit={handleVaultAdd}
        />
      )}
      {vaultMoveTarget && (
        <VaultMoveSheet
          vaultBalance={vaultBalance}
          wallets={WALLET_CATEGORIES}
          walletBalances={safeWalletBalances}
          initialTarget={vaultMoveTarget}
          symbol={symbol}
          busy={saving}
          security={security}
          onClose={() => !saving && setVaultMoveTarget(null)}
          onSubmit={handleVaultMove}
        />
      )}

      {/* PAGE HEADER */}
      <div className="bank-page-header">
        <div className="bank-page-header-left">
          <div className="bank-page-icon" aria-hidden="true">
            <svg viewBox="0 0 28 28" width="28" height="28">
              <defs>
                <linearGradient id="cbBankRoof" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>
              <path d="M14 3L3 9.5h22L14 3z" fill="url(#cbBankRoof)" />
              <rect x="4" y="11" width="20" height="2.2" rx="1" fill="#bae6fd" />
              <rect x="6" y="14.5" width="3" height="7" rx="1" fill="#e2e8f0" />
              <rect x="12.5" y="14.5" width="3" height="7" rx="1" fill="#e2e8f0" />
              <rect x="19" y="14.5" width="3" height="7" rx="1" fill="#e2e8f0" />
              <rect x="3" y="22.5" width="22" height="2.5" rx="1.2" fill="url(#cbBankRoof)" />
            </svg>
          </div>
          <div>
            <h2 className="bank-page-title">Currency Bank</h2>
            <p className="bank-page-subtitle">
              Save leftover money from each Needs · Wants · Savings period
            </p>
          </div>
        </div>
        <div className="bank-total-card" aria-busy={loading}>
          {loading ? (
            <BankTotalCardSkeleton />
          ) : (
            <>
              <div className="bank-total-label">Total Saved</div>
              <div className="bank-total-amount">
                {fmtAmount(totalDeposited, symbol)}
              </div>
              {showKHR && khrRate > 0 && (
                <div className="bank-total-khr">
                  {fmtKHR(totalDeposited, khrRate)}
                </div>
              )}
              <div className="bank-total-count">
                {entries.length} transaction{entries.length !== 1 ? "s" : ""}
              </div>
            </>
          )}
        </div>
      </div>

      {/* MOBILE SEGMENTED TABS (< 640px) */}
      <div className="bank-mobile-seg-tabs" role="tablist" aria-label="Bank sections">
        <button
          type="button"
          role="tab"
          aria-selected={mobileSection === "balance"}
          className={`bank-mobile-seg-btn ${mobileSection === "balance" ? "active" : ""}`}
          onClick={() => setMobileSection("balance")}
        >
          Balance
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileSection === "leftover"}
          className={`bank-mobile-seg-btn ${mobileSection === "leftover" ? "active" : ""}`}
          onClick={() => setMobileSection("leftover")}
        >
          Leftover
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileSection === "activity"}
          className={`bank-mobile-seg-btn ${mobileSection === "activity" ? "active" : ""}`}
          onClick={() => setMobileSection("activity")}
        >
          Activity
        </button>
      </div>

      {/* MOBILE HERO: DONUT + DUAL-CURRENCY PILLS (< 640px) */}
      <div
        className="bank-mobile-hero"
        data-mobile-active={mobileSection === "balance" ? "true" : "false"}
      >
        <div className="bank-mobile-donut-wrap">
          <svg viewBox="0 0 100 100" className="bank-mobile-donut-svg" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="12"
            />
            {donutTotal > 0 &&
              donutSegments.map((seg) => {
                if (seg.value <= 0) return null;
                const dash = (seg.value / donutTotal) * donutCircumference;
                const currentOffset = donutOffset;
                donutOffset += dash;
                return (
                  <circle
                    key={seg.id}
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={`${dash} ${donutCircumference - dash}`}
                    strokeDashoffset={-currentOffset}
                    strokeLinecap="butt"
                    transform="rotate(-90 50 50)"
                  />
                );
              })}
          </svg>
          <div className="bank-mobile-donut-center">
            <span className="bank-mobile-donut-icon" aria-hidden="true">
              {walletScope === "vault" ? (
                <svg viewBox="0 0 24 24" width="20" height="20">
                  <defs>
                    <linearGradient id="cbVaultRingIcon" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#fde68a" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <path d="M12 2L4 5.5v6c0 5.2 3.4 9.8 8 11 4.6-1.2 8-5.8 8-11v-6L12 2z" fill="url(#cbVaultRingIcon)" opacity="0.22" stroke="url(#cbVaultRingIcon)" strokeWidth="1.8" />
                  <rect x="9" y="11" width="6" height="5" rx="1.2" fill="#fbbf24" />
                  <path d="M10.3 11V9.4a1.7 1.7 0 0 1 3.4 0V11" fill="none" stroke="#fde68a" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 26 20" width="22" height="17">
                  <defs>
                    <linearGradient id="cbCardRingIcon" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="100%" stopColor="#6366f1" />
                    </linearGradient>
                  </defs>
                  <rect x="1" y="1.5" width="24" height="17" rx="3.2" fill="url(#cbCardRingIcon)" />
                  <rect x="1" y="5.5" width="24" height="2.8" fill="#0f172a" opacity="0.45" />
                  <rect x="4" y="11" width="4.5" height="3.2" rx="0.8" fill="#fde68a" />
                </svg>
              )}
            </span>
            <span className="bank-mobile-donut-label">{walletScope === "vault" ? "Vault" : "Monthly"}</span>
          </div>
        </div>

        <div className="bank-mobile-currency-pills">
          <div className="bank-mobile-pill">
            <span className="bank-mobile-pill-val">
              {loading ? "…" : fmtAmount(scopeHeroTotal, symbol)}
            </span>
            <span className="bank-mobile-pill-code">{currency}</span>
          </div>
          <div className="bank-mobile-pill bank-mobile-pill--khr">
            <span className="bank-mobile-pill-val">
              {loading
                ? "…"
                : currency === "KHR"
                  ? `${(scopeHeroTotal / effectiveKhrRate).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
                  : fmtKHR(scopeHeroTotal, effectiveKhrRate)}
            </span>
            <span className="bank-mobile-pill-code bank-mobile-pill-code--khr">
              {currency === "KHR" ? "USD" : "KHR"}
            </span>
          </div>
          <div className="bank-hero-split-pills">
            <span className="bank-hero-mini-tag">
              {walletScope === "vault" ? "Protected Personal Reserve" : "Monthly Spendable"}
            </span>
            {walletScope === "vault" && vaultMonthsCovered >= 0.1 && (
              <span className="bank-hero-mini-tag bank-hero-mini-tag--vault">
                Covers <strong>~{vaultMonthsCovered.toFixed(1)} mo</strong> of Needs
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        className="bank-mobile-section"
        data-mobile-active={mobileSection === "balance" ? "true" : "false"}
      >
        {/* Separate Scope Switcher: Monthly Wallets vs Personal Life Vault */}
        <div className="bank-scope-tabs" role="tablist" aria-label="Wallet scope">
          <button
            type="button"
            role="tab"
            aria-selected={walletScope === "monthly"}
            className={`bank-scope-tab${walletScope === "monthly" ? " is-active" : ""}`}
            onClick={() => setWalletScope("monthly")}
          >
            <span className="bank-scope-tab-lbl">
              <svg viewBox="0 0 24 18" width="15" height="12" aria-hidden="true">
                <rect x="1" y="1" width="22" height="16" rx="3" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.8" />
                <line x1="1" y1="6" x2="23" y2="6" stroke="currentColor" strokeWidth="1.8" />
                <rect x="4" y="10" width="4" height="2.6" rx="0.8" fill="currentColor" />
              </svg>
              <span>Monthly Wallets</span>
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={walletScope === "vault"}
            className={`bank-scope-tab bank-scope-tab--vault${walletScope === "vault" ? " is-active" : ""}`}
            onClick={() => setWalletScope("vault")}
          >
            <span className="bank-scope-tab-lbl">
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                <path d="M12 2.5L4.5 5.8v5.6c0 4.8 3.2 9 7.5 10.1 4.3-1.1 7.5-5.3 7.5-10.1V5.8L12 2.5z" fill="#f59e0b" opacity="0.22" stroke="#fbbf24" strokeWidth="1.9" />
                <rect x="9.2" y="11.2" width="5.6" height="4.4" rx="1" fill="#fbbf24" />
                <path d="M10.5 11.2V9.8a1.5 1.5 0 0 1 3 0v1.4" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              <span>Life Vault</span>
            </span>
          </button>
        </div>

        {loading ? (
          <BankWalletGridSkeleton />
        ) : walletScope === "vault" ? null : (
          <div
            className="bank-balance-deck"
            onTouchStart={handleCardTouchStart}
            onTouchEnd={handleCardTouchEnd}
          >
            {/* MOBILE 3-PILL MONTHLY WALLET SWITCHER (< 640px) */}
            <div className="bank-card-switcher" role="tablist" aria-label="Select monthly wallet">
              {[
                { id: "needs", label: "Needs", bal: Math.max(0, safeWalletBalances.needs || 0), tone: "needs" },
                { id: "wants", label: "Wants", bal: Math.max(0, safeWalletBalances.wants || 0), tone: "wants" },
                { id: "savings", label: "Savings", bal: Math.max(0, safeWalletBalances.savings || 0), tone: "savings" },
              ].map((pill) => {
                const isActive = activeBalanceCard === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`bank-card-pill bank-card-pill--${pill.tone}${isActive ? " is-active" : ""}`}
                    onClick={() => setActiveBalanceCard(pill.id)}
                  >
                    <span className="bank-card-pill-name">{pill.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="paycheck-plan-grid" style={{ marginBottom: 16 }}>
            {WALLET_CATEGORIES.map((cat) => {
              const bal = Math.max(0, safeWalletBalances[cat.id] || 0);
              return (
                <div
                  key={cat.id}
                  data-card-active={activeBalanceCard === cat.id ? "true" : "false"}
                  className={`paycheck-bucket ${cat.id === "needs" ? "needs" : cat.id === "wants" ? "wants" : "savings"}`}
                >
                  <div className="paycheck-bucket-top">
                    <div className="paycheck-bucket-head-text">
                      <span className="paycheck-bucket-title">{cat.label}</span>
                      <span className="paycheck-bucket-target">Wallet</span>
                    </div>
                    <span className="paycheck-bucket-emoji">
                      {cat.iconSrc ? (
                        <img
                          src={cat.iconSrc}
                          alt=""
                          className="paycheck-bucket-icon-img"
                          draggable={false}
                        />
                      ) : null}
                    </span>
                  </div>
                  <div className="paycheck-bucket-bottom">
                    <div className="paycheck-bucket-amount-col">
                      <span className="bank-mobile-avail-tag">Available</span>
                      <div className="paycheck-bucket-amount">
                        {fmtAmount(bal, symbol)}
                      </div>
                      {showKHR && khrRate > 0 && (
                        <div className="paycheck-bucket-khr paycheck-bucket-khr--wallet">
                          {fmtKHR(bal, khrRate)}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      className="paycheck-bucket-add-btn"
                      aria-label={`Add from bank to Current Period Leftover — ${cat.label}`}
                      title="Add from bank to Current Period Leftover"
                      disabled={loading || bal <= 0}
                      onClick={() => setEnvelopeReturnCat(cat)}
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>

      {/* LEFTOVER SUMMARY PANEL */}
      <div
        className="bank-mobile-section"
        data-mobile-active={mobileSection === "leftover" ? "true" : "false"}
      >
        <LeftoverPanel
          allocated={allocated}
          spent={spent}
          remaining={remaining}
          salary={salary}
          symbol={symbol}
          showKHR={showKHR}
          khrRate={khrRate}
          periodInfo={periodInfo}
          isBimonthly={isBimonthly}
          availableByCategory={currentPeriodAvailableByCategory}
          periodDepositedTotal={periodDepositedTotal}
          periodDepositedByCategory={periodDepositedByCategory}
          onQuickDeposit={handleQuickDeposit}
          onDepositAll={handleDepositAllLeftover}
          depositAllBusy={saving}
        />
      </div>

      <div
        className="bank-mobile-section"
        data-mobile-active={mobileSection === "activity" ? "true" : "false"}
      >

     
      {/* TABS */}
      <div className="bank-tab-row">
        <button
          className={`bank-tab-btn ${tab === "overview" ? "active" : ""}`}
          onClick={() => setTab("overview")}
          id="bank-tab-overview"
        >
          📋 Savings History
        </button>
        <button
          className={`bank-tab-btn ${tab === "deposit" ? "active" : ""}`}
          onClick={() => setTab("deposit")}
          id="bank-tab-deposit"
        >
          ➕ New Deposit
        </button>
        <button
          className={`bank-tab-btn ${tab === "transfer" ? "active" : ""}`}
          onClick={() => setTab("transfer")}
          id="bank-tab-transfer"
        >
          🔄 Transfer Wallets
        </button>
      </div>

      {/* DEPOSIT FORM */}
      {tab === "deposit" && (
        <div className="bank-form-card">
          <div className="bank-form-title">💰 Deposit Leftover Money</div>
          <form onSubmit={handleDeposit} id="form-bank-deposit">
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-label">
                Label / Description *
              </label>
              <input
                id="bank-input-label"
                className="form-input"
                type="text"
                placeholder="e.g. Needs leftover — Period A May 2026"
                value={form.label}
                onChange={(e) =>
                  setForm((f) => ({ ...f, label: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-period">
                Period (optional)
              </label>
              <input
                id="bank-input-period"
                className="form-input"
                type="text"
                placeholder="e.g. Period A (10th–24th)"
                value={form.periodLabel}
                onChange={(e) =>
                  setForm((f) => ({ ...f, periodLabel: e.target.value }))
                }
              />
            </div>
            <div className="form-group">
              <label
                className="form-label"
                htmlFor="bank-input-wallet-category"
              >
                Wallet Category *
              </label>
              <select
                id="bank-input-wallet-category"
                className="form-select"
                value={form.walletCategory}
                onChange={(e) =>
                  setForm((f) => ({ ...f, walletCategory: e.target.value }))
                }
              >
                {ALL_WALLETS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              {currentPeriodLabel &&
                currentPeriodLabel === form.periodLabel?.trim() &&
                ["needs", "wants", "savings"].includes(form.walletCategory) && (
                  <div className="bank-calc-hint">
                    Available this period:{" "}
                    <strong>
                      {fmtAmount(
                        currentPeriodAvailableByCategory[form.walletCategory] ||
                          0,
                        symbol,
                      )}
                    </strong>
                  </div>
                )}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-amount">
                Amount *
              </label>
              <div style={{ display: "flex", gap: 8 }}>
                <select
                  className="form-select"
                  style={{
                    width: 80,
                    padding: "10px 8px",
                    backgroundImage: "none",
                  }}
                  value={form.inputCurrency}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, inputCurrency: e.target.value }))
                  }
                >
                  <option value="USD">USD</option>
                  <option value="KHR">KHR</option>
                </select>
                <input
                  id="bank-input-amount"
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
              {form.amount && (
                <div className="bank-calc-hint">
                  Depositing:{" "}
                  <strong>
                    {fmtAmount(
                      form.inputCurrency === "KHR" && currency === "USD"
                        ? Number(form.amount) / (khrRate > 0 ? khrRate : 4000)
                        : Number(form.amount),
                      symbol,
                    )}
                  </strong>
                  {showKHR && khrRate > 0 && (
                    <span
                      style={{
                        marginLeft: 8,
                        color: "var(--text-muted)",
                        fontSize: 12,
                      }}
                    >
                      (
                      {fmtKHR(
                        form.inputCurrency === "KHR" && currency === "USD"
                          ? Number(form.amount) / (khrRate > 0 ? khrRate : 4000)
                          : Number(form.amount),
                        khrRate,
                      )}
                      )
                    </span>
                  )}
                </div>
              )}
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-date">
                Date *
              </label>
              <input
                id="bank-input-date"
                className="form-input"
                type="date"
                value={form.date}
                onChange={(e) =>
                  setForm((f) => ({ ...f, date: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-input-note">
                Note (optional)
              </label>
              <input
                id="bank-input-note"
                className="form-input"
                type="text"
                placeholder="e.g. Cooked at home more often"
                value={form.note}
                onChange={(e) =>
                  setForm((f) => ({ ...f, note: e.target.value }))
                }
              />
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn-cancel"
                style={{ flex: "0 0 auto" }}
                onClick={() => {
                  setForm({ ...blankForm, inputCurrency: currency });
                  setTab("overview");
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                id="btn-bank-deposit"
                className={`btn-add-expense ${saving ? "loading" : ""}`}
                style={{
                  flex: 1,
                  background: "linear-gradient(135deg, #10b981, #059669)",
                }}
              >
                {saving ? "⏳ Saving…" : "🏦 Deposit to Bank"}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === "transfer" && (
        <div className="bank-form-card">
          <div className="bank-form-title">🔄 Transfer Between Wallets</div>
          <form onSubmit={handleTransfer} id="form-bank-transfer">
            <div className="form-group">
              <label className="form-label" htmlFor="bank-transfer-from">
                From Wallet *
              </label>
              <select
                id="bank-transfer-from"
                className="form-select"
                value={transferForm.fromCategory}
                onChange={(e) =>
                  setTransferForm((v) => ({
                    ...v,
                    fromCategory: e.target.value,
                  }))
                }
              >
                {ALL_WALLETS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label} (
                    {fmtAmount(
                      Math.max(0, safeWalletBalances[cat.id] || 0),
                      symbol,
                    )}
                    )
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-transfer-to">
                To Wallet *
              </label>
              <select
                id="bank-transfer-to"
                className="form-select"
                value={transferForm.toCategory}
                onChange={(e) =>
                  setTransferForm((v) => ({ ...v, toCategory: e.target.value }))
                }
              >
                {ALL_WALLETS.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-transfer-amount">
                Amount *
              </label>
              <input
                id="bank-transfer-amount"
                className="form-input"
                type="number"
                placeholder="0.00"
                min="0.01"
                step="0.01"
                value={transferForm.amount}
                onChange={(e) =>
                  setTransferForm((v) => ({ ...v, amount: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-transfer-date">
                Date *
              </label>
              <input
                id="bank-transfer-date"
                className="form-input"
                type="date"
                value={transferForm.date}
                onChange={(e) =>
                  setTransferForm((v) => ({ ...v, date: e.target.value }))
                }
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="bank-transfer-note">
                Note (optional)
              </label>
              <input
                id="bank-transfer-note"
                className="form-input"
                type="text"
                placeholder="e.g. Move spare cash to emergency savings"
                value={transferForm.note}
                onChange={(e) =>
                  setTransferForm((v) => ({ ...v, note: e.target.value }))
                }
              />
            </div>
            <button
              type="submit"
              className={`btn-add-expense ${saving ? "loading" : ""}`}
            >
              {saving ? "⏳ Transferring…" : "🔄 Transfer Funds"}
            </button>
          </form>
        </div>
      )}

      {/* SAVINGS HISTORY */}
      {tab === "overview" && (
        <div className="bank-history-card">
          <div className="bank-history-header">
            <div className="bank-history-title">Savings History</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {entries.length} total transaction
              {entries.length !== 1 ? "s" : ""}
            </div>
          </div>

          {loading ? (
            <BankHistoryTableSkeleton />
          ) : entries.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon">🏦</div>
              <div className="empty-state-title">
                Your Currency Bank is empty
              </div>
              <div className="empty-state-sub">
                Use the leftover amounts above to make your first deposit!
              </div>
              <button
                className="btn-add-expense"
                style={{
                  marginTop: 16,
                  background: "linear-gradient(135deg, #10b981, #059669)",
                  fontSize: 14,
                }}
                onClick={() => setTab("deposit")}
              >
                ➕ Make First Deposit
              </button>
            </div>
          ) : (
            <>
              {bankHistoryPagination}
              <div className="expense-table-wrap">
              <table className="expense-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Label</th>
                    <th>Type</th>
                    <th>Wallet</th>
                    <th>Period</th>
                    <th>Amount</th>
                    <th>Note</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bankPageItems.map((entry) => (
                    <tr key={entry.id}>
                      <td className="expense-date">
                        {editingId === entry.id ? (
                          <input
                            className="edit-input"
                            type="date"
                            value={editVals.date}
                            onChange={(e) =>
                              setEditVals((v) => ({
                                ...v,
                                date: e.target.value,
                              }))
                            }
                          />
                        ) : (
                          fmtDate(entry.date)
                        )}
                      </td>
                      <td className="expense-desc">
                        {editingId === entry.id ? (
                          <input
                            className="edit-input"
                            style={{ maxWidth: 160 }}
                            value={editVals.label}
                            onChange={(e) =>
                              setEditVals((v) => ({
                                ...v,
                                label: e.target.value,
                              }))
                            }
                          />
                        ) : (
                          <>
                            <span style={{ marginRight: 6 }}>💰</span>
                            {entry.label}
                          </>
                        )}
                      </td>
                      <td
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          textTransform: "capitalize",
                        }}
                      >
                        {entry.transactionType || "deposit"}
                      </td>
                      <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {entry.transactionType === "transfer"
                          ? `${ALL_WALLETS.find((c) => c.id === (entry.fromCategory || "general"))?.label || "Life Vault"} → ${ALL_WALLETS.find((c) => c.id === (entry.toCategory || "general"))?.label || "Life Vault"}`
                          : ALL_WALLETS.find(
                              (c) => c.id === (entry.walletCategory || "general"),
                            )?.label || "🔒 Life Vault"}
                      </td>
                      <td style={{ fontSize: 12, color: "var(--text-muted)" }}>
                        {editingId === entry.id ? (
                          <input
                            className="edit-input"
                            style={{ maxWidth: 120 }}
                            value={editVals.periodLabel}
                            onChange={(e) =>
                              setEditVals((v) => ({
                                ...v,
                                periodLabel: e.target.value,
                              }))
                            }
                          />
                        ) : (
                          entry.periodLabel || "—"
                        )}
                      </td>
                      <td
                        className="expense-amount"
                        style={{ color: "var(--color-savings)" }}
                      >
                        {editingId === entry.id ? (
                          <div style={{ display: "flex", gap: 4 }}>
                            <select
                              className="edit-input"
                              style={{ width: 60, padding: "5px" }}
                              value={editVals.inputCurrency}
                              onChange={(e) =>
                                setEditVals((v) => ({
                                  ...v,
                                  inputCurrency: e.target.value,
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
                              value={editVals.amount}
                              onChange={(e) =>
                                setEditVals((v) => ({
                                  ...v,
                                  amount: e.target.value,
                                }))
                              }
                            />
                          </div>
                        ) : (
                          <>
                            {fmtAmount(entry.amount, symbol)}
                            {showKHR && khrRate > 0 && (
                              <div className="khr-sub-table">
                                {fmtKHR(entry.amount, khrRate)}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td
                        style={{
                          fontSize: 12,
                          color: "var(--text-muted)",
                          maxWidth: 140,
                        }}
                      >
                        {editingId === entry.id ? (
                          <input
                            className="edit-input"
                            style={{ maxWidth: 140 }}
                            value={editVals.note}
                            onChange={(e) =>
                              setEditVals((v) => ({
                                ...v,
                                note: e.target.value,
                              }))
                            }
                          />
                        ) : (
                          entry.note || "—"
                        )}
                      </td>
                      <td>
                        <div className="expense-actions">
                          {editingId === entry.id ? (
                            <>
                              <button
                                className="btn-icon edit"
                                title="Save"
                                onClick={() => saveEdit(entry.id)}
                                id={`btn-bank-save-${entry.id}`}
                              >
                                ✓
                              </button>
                              <button
                                className="btn-icon"
                                title="Cancel"
                                onClick={() => setEditingId(null)}
                                id={`btn-bank-cancel-${entry.id}`}
                              >
                                ✕
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                className="btn-icon edit"
                                title="Edit"
                                onClick={() => startEdit(entry)}
                                id={`btn-bank-edit-${entry.id}`}
                              >
                                ✏️
                              </button>
                              <button
                                className="btn-icon delete"
                                title="Withdraw"
                                onClick={() => setConfirmDel(entry)}
                                id={`btn-bank-del-${entry.id}`}
                              >
                                🏧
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
            </>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

