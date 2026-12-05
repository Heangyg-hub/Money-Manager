import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";

export default function QrCodeModal({
  open,
  onClose,
  displayName = "USER",
  username = "user",
  defaultCurrency = "USD",
}) {
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency || "USD");
  const [editingAmount, setEditingAmount] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (defaultCurrency) setCurrency(defaultCurrency);
  }, [defaultCurrency]);

  const numericAmount = useMemo(() => {
    const n = parseFloat(amountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  // Build deterministic KHQR-style payload string for the QR matrix
  const qrPayload = useMemo(() => {
    const cleanUser = (username || "user").toLowerCase();
    const cleanName = (displayName || username || "USER").toUpperCase();
    const curCode = currency === "KHR" ? "116" : "840";
    return `MMKHQR|ACC:${cleanUser}|NAME:${cleanName}|CCY:${curCode}|AMT:${numericAmount > 0 ? numericAmount : 0}`;
  }, [username, displayName, currency, numericAmount]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 440,
      margin: 2,
      errorCorrectionLevel: "H",
      color: {
        dark: "#0b111a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [open, qrPayload]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const formattedAmount =
    numericAmount > 0
      ? currency === "KHR"
        ? `${Math.round(numericAmount).toLocaleString("en-US")} ៛`
        : `$${numericAmount.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`
      : "0";

  return (
    <div
      className="khqr-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="My QR Code"
    >
      <button
        type="button"
        className="khqr-close-btn"
        onClick={onClose}
        aria-label="Close QR Code"
      >
        ✕
      </button>

      <div className="khqr-modal-stack">
        <div className="khqr-header">
          <h2 className="khqr-title">My QR</h2>
          <p className="khqr-subtitle">
            Use this QR code to receive money from others
          </p>
        </div>

        {/* KHQR Card */}
        <div className="khqr-card">
          <div className="khqr-banner">
            <span className="khqr-logo-text">KHQR</span>
          </div>

          <div className="khqr-card-info">
            <div className="khqr-account-name">
              {(displayName || username || "USER").toUpperCase()}
            </div>
            <div className="khqr-amount-row">
              <span className="khqr-amount-val">{formattedAmount}</span>
              {numericAmount > 0 && (
                <button
                  type="button"
                  className="khqr-clear-amt"
                  onClick={() => setAmountInput("")}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="khqr-dashed-divider" />

          <div className="khqr-qr-wrap">
            <div className="khqr-qr-box">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Receive QR Code"
                  className="khqr-qr-img"
                  draggable={false}
                />
              ) : (
                <div className="khqr-qr-loading">Generating…</div>
              )}
              <div className="khqr-center-emblem" aria-hidden="true">
                <span>៛</span>
              </div>
            </div>
          </div>
        </div>

        {/* Enter Amount Form or Trigger Button */}
        {editingAmount ? (
          <form
            className="khqr-amount-editor"
            onSubmit={(e) => {
              e.preventDefault();
              setEditingAmount(false);
            }}
          >
            <select
              className="khqr-ccy-select"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="USD">USD</option>
              <option value="KHR">KHR</option>
            </select>
            <input
              type="number"
              min="0"
              step="any"
              inputMode="decimal"
              className="khqr-amt-input"
              placeholder={currency === "KHR" ? "e.g. 40000" : "e.g. 10.00"}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              autoFocus
            />
            <button type="submit" className="khqr-amt-done">
              Done
            </button>
          </form>
        ) : (
          <button
            type="button"
            className="khqr-enter-amt-btn"
            onClick={() => setEditingAmount(true)}
          >
            <span className="khqr-plus-circle">+</span>
            <span>{numericAmount > 0 ? "CHANGE AMOUNT" : "ENTER AMOUNT"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
