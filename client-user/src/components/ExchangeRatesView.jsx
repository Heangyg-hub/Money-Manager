import { useMemo, useState } from "react";
import { EXCHANGE_CURRENCIES } from "../utils/exchangeRateCache";

function CurrencyFlag({ code, size = 36 }) {
  if (code === "KHR") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        style={{ display: "block", borderRadius: "50%", flexShrink: 0 }}
        aria-hidden="true"
      >
        <defs>
          <clipPath id={`khr-clip-${size}`}>
            <circle cx="18" cy="18" r="18" />
          </clipPath>
        </defs>
        <g clipPath={`url(#khr-clip-${size})`}>
          <rect width="36" height="9" y="0" fill="#032EA1" />
          <rect width="36" height="18" y="9" fill="#E00025" />
          <rect width="36" height="9" y="27" fill="#032EA1" />
          {/* Angkor Wat silhouette */}
          <path
            d="M9 23.5h18v-1.6h-1.2v-2.4h-1.6v-2.2l-1.1-1.7-1.1 1.7v2.2h-1.1v-3.5l-1.4-2.1-1.5-2.4-1.5 2.4-1.4 2.1v3.5h-1.1v-2.2l-1.1-1.7-1.1 1.7v2.2h-1.6v2.4H9v1.6z"
            fill="#FFFFFF"
          />
        </g>
        <circle cx="18" cy="18" r="17.5" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
      </svg>
    );
  }

  // Default: USD circular flag
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      style={{ display: "block", borderRadius: "50%", flexShrink: 0 }}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`usd-clip-${size}`}>
          <circle cx="18" cy="18" r="18" />
        </clipPath>
      </defs>
      <g clipPath={`url(#usd-clip-${size})`}>
        <rect width="36" height="36" fill="#FFFFFF" />
        {[0, 5.54, 11.08, 16.62, 22.16, 27.7, 33.24].map((y) => (
          <rect key={y} width="36" height="2.77" y={y} fill="#B22234" />
        ))}
        <rect width="18" height="19.4" x="0" y="0" fill="#3C3B6E" />
        {[
          [3.5, 3.2], [7.5, 3.2], [11.5, 3.2], [15.2, 3.2],
          [5.5, 6.2], [9.5, 6.2], [13.5, 6.2],
          [3.5, 9.2], [7.5, 9.2], [11.5, 9.2], [15.2, 9.2],
          [5.5, 12.2], [9.5, 12.2], [13.5, 12.2],
          [3.5, 15.2], [7.5, 15.2], [11.5, 15.2], [15.2, 15.2],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="0.95" fill="#FFFFFF" />
        ))}
      </g>
      <circle cx="18" cy="18" r="17.5" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
    </svg>
  );
}

function formatUpdatedTimestamp(ts) {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  const day = String(d.getDate()).padStart(2, "0");
  const mon = d.toLocaleString("en-US", { month: "short" }).toUpperCase();
  const yr = d.getFullYear();
  const time = d.toLocaleString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${day} ${mon} ${yr} at ${time}`;
}

function formatConvertedValue(value) {
  if (!Number.isFinite(value)) return "0.00";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ExchangeRatesView({
  salaryCurrency = "USD",
  effectiveBuyRate,
  effectiveSellRate,
  isCustomRateActive,
  useCustomRate = false,
  banks = [],
  liveRateFetchedAt,
  globalUpdatedAt,
  rateRefreshing,
  onRefreshLiveRate,
  showKHR,
  onToggleKHR,
  onUpdateExchangeRate,
  pushNotification,
}) {
  const [baseCurrency, setBaseCurrency] = useState(
    salaryCurrency === "KHR" ? "KHR" : "USD",
  );
  const [amountInput, setAmountInput] = useState("1.00");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingCurrency, setPendingCurrency] = useState(baseCurrency);
  const activeBanks = useMemo(
    () => (Array.isArray(banks) ? banks.filter((b) => b && b.isActive !== false) : []),
    [banks],
  );
  const defaultBank = useMemo(
    () => activeBanks.find((b) => b.isDefault) || activeBanks[0] || null,
    [activeBanks],
  );
  const [selectedBankKey, setSelectedBankKey] = useState("");
  const [savingRates, setSavingRates] = useState(false);
  const [addingBank, setAddingBank] = useState(false);
  const [newBankName, setNewBankName] = useState("");
  const [newBankBuy, setNewBankBuy] = useState("");
  const [newBankSell, setNewBankSell] = useState("");
  const [editingBankKey, setEditingBankKey] = useState(null);
  const [editBankName, setEditBankName] = useState("");
  const [editBankBuy, setEditBankBuy] = useState("");
  const [editBankSell, setEditBankSell] = useState("");

  const persistRateSettings = async (payload, successMsg) => {
    setSavingRates(true);
    try {
      const res = await fetch("/api/exchange-rate", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to save rates");
      if (onUpdateExchangeRate) onUpdateExchangeRate(data);
      if (pushNotification && successMsg) pushNotification(successMsg, "success");
    } catch (err) {
      if (pushNotification) pushNotification(err.message || "Failed to save rates", "error");
    } finally {
      setSavingRates(false);
    }
  };

  const handleToggleCustomMode = async () => {
    const next = !useCustomRate;
    await persistRateSettings(
      { useCustomRate: next },
      `Now using ${next ? "Custom Bank" : "Live MEF"} rates`,
    );
  };

  const handleAddBank = async (e) => {
    e.preventDefault();
    const name = newBankName.trim();
    const buy = parseFloat(newBankBuy);
    const sell = parseFloat(newBankSell);
    if (!name) {
      if (pushNotification) pushNotification("Please enter a bank name.", "error");
      return;
    }
    if ((!buy || buy <= 0) && (!sell || sell <= 0)) {
      if (pushNotification) pushNotification("Enter a valid Buy or Sell rate.", "error");
      return;
    }
    const nextBanks = [
      ...banks,
      {
        name,
        buyRate: Number.isFinite(buy) && buy > 0 ? buy : sell,
        sellRate: Number.isFinite(sell) && sell > 0 ? sell : buy,
        isActive: true,
        isDefault: banks.length === 0,
      },
    ];
    await persistRateSettings(
      { banks: nextBanks, useCustomRate: true },
      `Added ${name} rate`,
    );
    setNewBankName("");
    setNewBankBuy("");
    setNewBankSell("");
    setAddingBank(false);
  };

  const handleSetDefaultBank = async (targetBank) => {
    const targetKey = String(targetBank._id || targetBank.name);
    const nextBanks = banks.map((b) => ({
      ...b,
      isDefault: String(b._id || b.name) === targetKey,
    }));
    setSelectedBankKey(targetKey);
    await persistRateSettings(
      { banks: nextBanks, useCustomRate: true },
      `${targetBank.name} set as default`,
    );
  };

  const handleDeleteBank = async (targetBank) => {
    const targetKey = String(targetBank._id || targetBank.name);
    const nextBanks = banks.filter((b) => String(b._id || b.name) !== targetKey);
    if (selectedBankKey === targetKey) setSelectedBankKey("");
    await persistRateSettings(
      { banks: nextBanks },
      `Removed ${targetBank.name}`,
    );
  };

  const startEditBank = (b) => {
    setEditingBankKey(String(b._id || b.name));
    setEditBankName(b.name || "");
    setEditBankBuy(b.buyRate > 0 ? String(b.buyRate) : "");
    setEditBankSell(b.sellRate > 0 ? String(b.sellRate) : "");
  };

  const handleSaveEditBank = async (e) => {
    e.preventDefault();
    const name = editBankName.trim();
    const buy = parseFloat(editBankBuy);
    const sell = parseFloat(editBankSell);
    if (!name || ((!buy || buy <= 0) && (!sell || sell <= 0))) {
      if (pushNotification) pushNotification("Enter a valid bank name and rate.", "error");
      return;
    }
    const nextBanks = banks.map((b) => {
      if (String(b._id || b.name) !== editingBankKey) return b;
      return {
        ...b,
        name,
        buyRate: Number.isFinite(buy) && buy > 0 ? buy : sell,
        sellRate: Number.isFinite(sell) && sell > 0 ? sell : buy,
      };
    });
    await persistRateSettings({ banks: nextBanks }, `Updated ${name}`);
    setEditingBankKey(null);
  };

  const activeBank = useMemo(() => {
    if (!activeBanks.length) return null;
    if (selectedBankKey) {
      const found = activeBanks.find((b) => String(b._id || b.name) === selectedBankKey);
      if (found) return found;
    }
    return defaultBank;
  }, [activeBanks, defaultBank, selectedBankKey]);

  const displayBuyRate =
    activeBank && activeBank.buyRate > 0 ? Number(activeBank.buyRate) : effectiveBuyRate;
  const displaySellRate =
    activeBank && activeBank.sellRate > 0 ? Number(activeBank.sellRate) : effectiveSellRate;

  const numericAmount = useMemo(() => {
    const parsed = parseFloat(String(amountInput).replace(/,/g, ""));
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  }, [amountInput]);

  const getUnitRate = (from, to) => {
    if (from === to) return 1;
    if (from === "USD" && to === "KHR") return displayBuyRate || 4000;
    return 1 / (displaySellRate || 4000);
  };

  const baseMeta =
    EXCHANGE_CURRENCIES.find((c) => c.code === baseCurrency) ||
    EXCHANGE_CURRENCIES[0];

  const targetCurrencies = useMemo(
    () => EXCHANGE_CURRENCIES.filter((c) => c.code !== baseCurrency),
    [baseCurrency],
  );

  const updatedLabel = formatUpdatedTimestamp(
    isCustomRateActive ? globalUpdatedAt || liveRateFetchedAt : liveRateFetchedAt,
  );

  const openPicker = () => {
    setPendingCurrency(baseCurrency);
    setPickerOpen(true);
  };

  const confirmPicker = () => {
    setBaseCurrency(pendingCurrency);
    setPickerOpen(false);
  };

  return (
    <div className="exr-shell">
      {/* Header */}
      <div className="exr-top">
        <div className="exr-title-row">
          <div>
            <h2 className="exr-title">Exchange Rates</h2>
            <div className="exr-updated">
              <span className="exr-updated-icon" aria-hidden="true">↻</span>
              <span>
                {updatedLabel ? `Updated on: ${updatedLabel}` : "Cambodia MEF · Live rates"}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="exr-refresh-btn"
            onClick={onRefreshLiveRate}
            disabled={rateRefreshing}
            title="Refresh live MEF rate"
            aria-label="Refresh live MEF rate"
          >
            <span className={rateRefreshing ? "exr-spin" : ""}>↻</span>
          </button>
        </div>

        {/* Active Buy / Sell summary strip */}
        <div className="exr-spread-bar">
          <span
            className={`exr-source-pill ${isCustomRateActive || activeBank ? "custom" : "live"}`}
          >
            <span className="exr-dot" />
            {activeBank ? activeBank.name : isCustomRateActive ? "Custom Bank" : "Live MEF"}
          </span>
          <div className="exr-buysell-inline">
            <span>
              Buy <strong>{displayBuyRate.toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛</strong>
            </span>
            <span className="exr-divider">·</span>
            <span>
              Sell <strong>{displaySellRate.toLocaleString(undefined, { maximumFractionDigits: 2 })} ៛</strong>
            </span>
          </div>
        </div>

        {activeBanks.length >= 1 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 6,
              marginTop: 10,
            }}
          >
            {activeBanks.map((b) => {
              const key = String(b._id || b.name);
              const isSelected = activeBank && String(activeBank._id || activeBank.name) === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedBankKey(key)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    border: isSelected
                      ? "1px solid rgba(245, 158, 11, 0.55)"
                      : "1px solid rgba(255, 255, 255, 0.12)",
                    background: isSelected
                      ? "rgba(245, 158, 11, 0.16)"
                      : "rgba(255, 255, 255, 0.04)",
                    color: isSelected ? "#fde68a" : "#cbd5e1",
                  }}
                >
                  🏦 {b.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ABA-style Blue Base Currency Converter Pill */}
      <div className="exr-base-pill">
        <button
          type="button"
          className="exr-base-selector"
          onClick={openPicker}
          aria-label="Choose base currency"
        >
          <CurrencyFlag code={baseMeta.code} size={38} />
          <span className="exr-base-text">
            <span className="exr-base-code">
              {baseMeta.code} <span className="exr-chevron">▾</span>
            </span>
            <span className="exr-base-name">{baseMeta.name}</span>
          </span>
        </button>

        <div className="exr-amount-wrap">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            className="exr-amount-input"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            aria-label={`Amount in ${baseMeta.code}`}
          />
          <span className="exr-amount-code">{baseMeta.code}</span>
        </div>
      </div>

      {/* ABA-style Currency Rates List Card (USD <-> KHR only) */}
      <div className="exr-list-card">
        {targetCurrencies.map((curr) => {
          const unitRate = getUnitRate(baseCurrency, curr.code);
          const converted = numericAmount * unitRate;
          const isUsdToKhr = baseCurrency === "USD" && curr.code === "KHR";

          return (
            <button
              key={curr.code}
              type="button"
              className="exr-row"
              onClick={() => setBaseCurrency(curr.code)}
              title={`Switch base currency to ${curr.code}`}
            >
              <div className="exr-row-left">
                <CurrencyFlag code={curr.code} size={38} />
                <div className="exr-row-names">
                  <span className="exr-row-code">{curr.code}</span>
                  <span className="exr-row-sub">{curr.name}</span>
                </div>
              </div>

              <div className="exr-row-right">
                <div className="exr-row-val">
                  {formatConvertedValue(converted)}{" "}
                  <span className="exr-row-val-code">{curr.code}</span>
                </div>
                <div className="exr-row-unit">
                  {isUsdToKhr
                    ? `1 USD = ${effectiveBuyRate.toLocaleString("en-US", { maximumFractionDigits: 2 })} KHR (Buy)`
                    : `${effectiveSellRate.toLocaleString("en-US", { maximumFractionDigits: 2 })} KHR = 1 USD (Sell)`}
                </div>
              </div>

              <span className="exr-row-handle" aria-hidden="true">=</span>
            </button>
          );
        })}
      </div>

      {/* Self-Service Custom Bank Rates Toggle */}
      <div className="exr-pref-card">
        <div className="exr-pref-row">
          <div>
            <div className="exr-pref-title">Use Custom Bank Rates</div>
            <div className="exr-pref-sub">
              Use your own bank Buy &amp; Sell rates instead of Live MEF API
            </div>
          </div>
          <button
            type="button"
            className={`toggle-switch ${useCustomRate ? "on" : ""}`}
            onClick={handleToggleCustomMode}
            disabled={savingRates}
            aria-label="Toggle Custom Bank Rates"
          >
            <span className="toggle-knob" />
          </button>
        </div>
      </div>

      {/* My Banks (User-Controlled Buy & Sell Rates) */}
      <div className="exr-pref-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="exr-pref-row">
          <div>
            <div className="exr-pref-title">🏦 My Bank Rates</div>
            <div className="exr-pref-sub">
              Manage your own Buy &amp; Sell rates for fast expense conversion
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAddingBank((v) => !v)}
            style={{
              padding: "7px 12px",
              borderRadius: 10,
              border: "1px solid rgba(245, 158, 11, 0.45)",
              background: "rgba(245, 158, 11, 0.14)",
              color: "#fde68a",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {addingBank ? "Close" : "+ Add Bank"}
          </button>
        </div>

        {addingBank && (
          <form
            onSubmit={handleAddBank}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              padding: 12,
              borderRadius: 12,
              background: "rgba(255, 255, 255, 0.03)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <input
              className="form-input"
              type="text"
              placeholder="Bank name (e.g. ABA Bank, AC Bank)"
              value={newBankName}
              onChange={(e) => setNewBankName(e.target.value)}
              required
            />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
              <div>
                <label className="form-label" style={{ fontSize: 11, color: "#10b981" }}>
                  BUY (USD → KHR)
                </label>
                <input
                  className="form-input"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="4060"
                  value={newBankBuy}
                  onChange={(e) => setNewBankBuy(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="form-label" style={{ fontSize: 11, color: "#60a5fa" }}>
                  SELL (KHR → USD)
                </label>
                <input
                  className="form-input"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="4088"
                  value={newBankSell}
                  onChange={(e) => setNewBankSell(e.target.value)}
                  required
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingRates}
              style={{
                padding: "10px 14px",
                borderRadius: 10,
                border: "none",
                background: "linear-gradient(135deg, #f59e0b, #d97706)",
                color: "#0f172a",
                fontWeight: 800,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {savingRates ? "Saving…" : "Save Bank"}
            </button>
          </form>
        )}

        {banks.length === 0 ? (
          <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "6px 0" }}>
            No custom banks added yet. Tap <strong>+ Add Bank</strong> to set your own Buy &amp; Sell rates.
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {banks.map((b) => {
              const key = String(b._id || b.name);
              const isEditingThis = editingBankKey === key;
              return (
                <div
                  key={key}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: b.isDefault
                      ? "rgba(245, 158, 11, 0.08)"
                      : "rgba(255, 255, 255, 0.025)",
                    border: b.isDefault
                      ? "1px solid rgba(245, 158, 11, 0.4)"
                      : "1px solid rgba(255, 255, 255, 0.08)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {isEditingThis ? (
                    <form onSubmit={handleSaveEditBank} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <input
                        className="form-input"
                        type="text"
                        value={editBankName}
                        onChange={(e) => setEditBankName(e.target.value)}
                        required
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <input
                          className="form-input"
                          type="number"
                          min="1"
                          step="1"
                          placeholder="Buy"
                          value={editBankBuy}
                          onChange={(e) => setEditBankBuy(e.target.value)}
                          required
                        />
                        <input
                          className="form-input"
                          type="number"
                          min="1"
                          step="1"
                          placeholder="Sell"
                          value={editBankSell}
                          onChange={(e) => setEditBankSell(e.target.value)}
                          required
                        />
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn-cancel"
                          onClick={() => setEditingBankKey(null)}
                          disabled={savingRates}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingRates}
                          style={{
                            flex: 1,
                            padding: "8px 12px",
                            borderRadius: 9,
                            border: "none",
                            background: "#f59e0b",
                            color: "#0f172a",
                            fontWeight: 800,
                            fontSize: 12,
                            cursor: "pointer",
                          }}
                        >
                          {savingRates ? "Saving…" : "Update"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, fontSize: 14, color: "#f8fafc" }}>
                          <span>🏦</span>
                          <span>{b.name}</span>
                          {b.isDefault && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 800,
                                padding: "2px 7px",
                                borderRadius: 999,
                                background: "rgba(245, 158, 11, 0.2)",
                                color: "#fbbf24",
                              }}
                            >
                              DEFAULT
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                          Buy <strong style={{ color: "#34d399" }}>{Number(b.buyRate).toLocaleString()} ៛</strong>
                          {" · "}
                          Sell <strong style={{ color: "#60a5fa" }}>{Number(b.sellRate).toLocaleString()} ៛</strong>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                        {!b.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultBank(b)}
                            disabled={savingRates}
                            style={{
                              padding: "5px 10px",
                              borderRadius: 8,
                              border: "1px solid rgba(245, 158, 11, 0.35)",
                              background: "rgba(245, 158, 11, 0.1)",
                              color: "#fde68a",
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: "pointer",
                            }}
                          >
                            ★ Set Default
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditBank(b)}
                          disabled={savingRates}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: "1px solid rgba(255, 255, 255, 0.14)",
                            background: "rgba(255, 255, 255, 0.05)",
                            color: "#e2e8f0",
                            fontSize: 11,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBank(b)}
                          disabled={savingRates}
                          style={{
                            padding: "5px 10px",
                            borderRadius: 8,
                            border: "1px solid rgba(239, 68, 68, 0.3)",
                            background: "rgba(239, 68, 68, 0.1)",
                            color: "#fca5a5",
                            fontSize: 11,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ABA-style Currency Picker Bottom Sheet */}
      {pickerOpen && (
        <div
          className="exr-sheet-overlay"
          onClick={(e) => e.target === e.currentTarget && setPickerOpen(false)}
        >
          <div className="exr-sheet" role="dialog" aria-modal="true" aria-label="Select Currency">
            <div className="exr-sheet-handle" aria-hidden="true" />
            <div className="exr-sheet-title">Select Base Currency</div>

            <div className="exr-sheet-list">
              {EXCHANGE_CURRENCIES.map((curr) => {
                const selected = pendingCurrency === curr.code;
                return (
                  <button
                    key={curr.code}
                    type="button"
                    className={`exr-sheet-row ${selected ? "selected" : ""}`}
                    onClick={() => setPendingCurrency(curr.code)}
                  >
                    <CurrencyFlag code={curr.code} size={36} />
                    <span className="exr-sheet-names">
                      <span className="exr-sheet-pair">
                        {curr.code === "KHR" ? "KHR/USD" : "USD/KHR"}
                      </span>
                      <span className="exr-sheet-sub">{curr.name}</span>
                    </span>
                    {selected && <span className="exr-sheet-check">✓</span>}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="exr-sheet-done"
              onClick={confirmPicker}
            >
              DONE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
