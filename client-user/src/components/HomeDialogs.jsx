import React, { useRef, useState } from "react";
import { useLanguage } from "@shared/context/LanguageContext";
import { fmtAmount, fmtDate, formatEnteredAmount } from "../utils/formatters";
import { BUDGET_BUCKET_META } from "../utils/expenseAffordability";

/* ── ConfirmDialog ── */
export function ConfirmDialog({ message, onConfirm, onCancel }) {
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

/* ── Bank-style expense confirmation ── */
export function ExpenseConfirmDialog({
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
    appliedRate,
    appliedRateType,
    budgetBucket,
    budgetBucketLabel,
  } = preview;
  const shownRate = appliedRate || exchangeRate;
  const rateTypeTag =
    appliedRateType === "buy"
      ? "Buy (USD → KHR)"
      : appliedRateType === "sell"
        ? "Sell (KHR → USD)"
        : null;

  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartYRef = useRef(null);

  const handlePointerDown = (e) => {
    if (confirming) return;
    dragStartYRef.current = e.clientY;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (dragStartYRef.current === null) return;
    const dy = Math.max(0, e.clientY - dragStartYRef.current);
    setDragY(dy);
  };

  const handlePointerEnd = () => {
    if (dragStartYRef.current === null) return;
    dragStartYRef.current = null;
    setDragging(false);
    if (dragY >= 85 && !confirming) {
      setDragY(0);
      onCancel();
      return;
    }
    setDragY(0);
  };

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
        style={{
          transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
          transition: dragging ? "none" : "transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <div
          className="expense-confirm-handle-zone"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          title="Drag down to close"
        >
          <div className="expense-confirm-sheet-handle" aria-hidden="true" />
        </div>

        <div className="expense-confirm-header">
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
              <span className="expense-confirm-row-label">
                {rateTypeTag ? `Exchange rate · ${rateTypeTag}` : "Exchange rate"}
              </span>
              <span className="expense-confirm-row-value">
                1 {salaryCurrency === "KHR" ? "USD" : salaryCurrency} ={" "}
                {shownRate.toLocaleString("en-US", {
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
              ) : fundingCheck.hasVaultHint ? (
                <p className="expense-funding-warning-hint">
                  🔒 Your Life Vault has{" "}
                  <strong>{fmtAmount(fundingCheck.vaultBalance, symbol)}</strong>. Move
                  money to <strong>{fundingCheck.expenseTypeLabel}</strong> first.
                </p>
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
                  onClick={() => onGoToBank(fundingCheck.hasVaultHint ? fundingCheck.expenseType : null)}
                  disabled={confirming}
                >
                  {fundingCheck.hasVaultHint
                    ? `Move from Life Vault → ${fundingCheck.expenseTypeLabel}`
                    : `Open ${fundingCheck.expenseTypeLabel} in Currency Bank`}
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

export function ReceivedMoneyDialog({ item, symbol, onAccept, onReject, processing = false }) {
  const { isKhmer } = useLanguage();
  if (!item) return null;

  const senderName =
    String(item.label || "")
      .replace(/^QR Received\s*[←<-]*\s*/i, "")
      .trim() || (isKhmer ? "អ្នកផ្ញើ" : "Sender");

  const timeLabel = item.createdAt
    ? new Date(item.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : fmtDate(item.date);

  return (
    <div className="confirm-overlay recv-modal-overlay" role="dialog" aria-modal="true" aria-label="Money Received">
      <div className="confirm-dialog recv-modal-card">
        <div className="recv-modal-icon" aria-hidden="true">💸</div>
        <h3 className="recv-modal-title">
          {isKhmer ? "ទទួលបានប្រាក់!" : "Money Received!"}
        </h3>
        <div className="recv-modal-amount">
          +{fmtAmount(item.amount, symbol)}
        </div>
        {item.originalCurrency &&
          item.originalCurrency !== "USD" &&
          item.originalAmount > 0 && (
            <div className="recv-modal-orig">
              ({formatEnteredAmount(item.originalAmount, item.originalCurrency)})
            </div>
          )}

        <div className="recv-modal-details">
          <div className="recv-modal-row">
            <span>{isKhmer ? "ពី" : "From"}</span>
            <strong>{senderName}</strong>
          </div>
          <div className="recv-modal-row">
            <span>{isKhmer ? "ចូលទៅក្នុង" : "Added to"}</span>
            <strong>🔒 Life Vault</strong>
          </div>
          {timeLabel && (
            <div className="recv-modal-row">
              <span>{isKhmer ? "ម៉ោង" : "Time"}</span>
              <strong>{timeLabel}</strong>
            </div>
          )}
          {item.note && (
            <div className="recv-modal-row">
              <span>{isKhmer ? "ចំណាំ" : "Note"}</span>
              <strong>{item.note}</strong>
            </div>
          )}
        </div>

        <div className="recv-modal-actions">
          <button
            type="button"
            className="recv-modal-btn recv-modal-reject"
            onClick={onReject}
            disabled={processing}
          >
            {processing
              ? (isKhmer ? "កំពុងដំណើរការ..." : "Processing...")
              : (isKhmer ? "បដិសេធ (Reject)" : "Reject")}
          </button>
          <button
            type="button"
            className="btn-add-expense recv-modal-btn recv-modal-ok"
            onClick={onAccept}
            disabled={processing}
          >
            {processing
              ? (isKhmer ? "កំពុងដំណើរការ..." : "Processing...")
              : (isKhmer ? "យល់ព្រម (OK)" : "OK")}
          </button>
        </div>
      </div>
    </div>
  );
}
