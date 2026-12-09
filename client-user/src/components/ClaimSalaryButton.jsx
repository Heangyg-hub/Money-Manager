import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getNotificationPermission,
  isBrowserNotificationSupported,
  isPaydayAlertsEnabled,
  maybeNotifyPaydayStatus,
  requestPaydayAlertPermission,
  setPaydayAlertsEnabled,
  showSystemNotification,
} from '../utils/paydayNotifications';

function fmtAmount(v, symbol) {
  return `${Number(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${symbol}`;
}

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}

/** Local calendar date — must match HomePage summary bar (not Vercel UTC). */
function todayLocalKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function claimStatusUrl(viewYear, viewMonth, viewBimonthlyPeriod) {
  const params = new URLSearchParams({
    viewYear: String(viewYear),
    viewMonth: String(viewMonth),
    viewBimonthlyPeriod: viewBimonthlyPeriod || 'A',
    today: todayLocalKey(),
  });
  return `/api/payroll/claim-status?${params}`;
}

export default function ClaimSalaryButton({
  payrollType,
  viewYear,
  viewMonth,
  viewBimonthlyPeriod,
  onClaimed,
  push,
}) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);
  const [delaying, setDelaying] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirmMode, setConfirmMode] = useState(null); // null | 'normal' | 'early'
  const [customAmount, setCustomAmount] = useState('');
  const [claimNote, setClaimNote] = useState('');
  const [amountError, setAmountError] = useState('');
  const [notifPerm, setNotifPerm] = useState(() => getNotificationPermission());
  const [alertsOn, setAlertsOn] = useState(() => isPaydayAlertsEnabled());
  const wrapRef = useRef(null);
  const dateKeyRef = useRef('');

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(claimStatusUrl(viewYear, viewMonth, viewBimonthlyPeriod));
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
        maybeNotifyPaydayStatus(data);
      }
    } catch (err) {
      console.error('Claim status:', err);
    } finally {
      setLoading(false);
    }
  }, [viewYear, viewMonth, viewBimonthlyPeriod]);

  /* Open notification panel when user taps a real browser/PWA notification. */
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('openPayroll') === '1') {
        setOpen(true);
        params.delete('openPayroll');
        const nextQs = params.toString();
        const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', nextUrl);
      }
    }

    const onCustomOpen = () => setOpen(true);
    const onSwMessage = (event) => {
      if (event.data?.type === 'OPEN_PAYROLL_NOTIF') setOpen(true);
    };
    window.addEventListener('mm:open-payroll-notif', onCustomOpen);
    navigator.serviceWorker?.addEventListener?.('message', onSwMessage);
    return () => {
      window.removeEventListener('mm:open-payroll-notif', onCustomOpen);
      navigator.serviceWorker?.removeEventListener?.('message', onSwMessage);
    };
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchStatus();
  }, [fetchStatus, payrollType, viewYear, viewMonth, viewBimonthlyPeriod]);

  /* Re-check when calendar day changes (new pay date at midnight). */
  useEffect(() => {
    const tick = () => {
      const key = new Date().toDateString();
      if (dateKeyRef.current && dateKeyRef.current !== key) {
        fetchStatus();
      }
      dateKeyRef.current = key;
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [fetchStatus]);

  const closePanel = useCallback(() => {
    setOpen(false);
    setConfirmMode(null);
    setClaimNote('');
    setAmountError('');
  }, []);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        closePanel();
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        if (confirmMode) {
          setConfirmMode(null);
          setAmountError('');
        } else {
          closePanel();
        }
      }
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, confirmMode, closePanel]);

  function openConfirmStep(mode) {
    const defaultVal = Number(status?.paycheck) || 0;
    setConfirmMode(mode);
    setCustomAmount(defaultVal > 0 ? String(defaultVal) : '');
    setClaimNote('');
    setAmountError('');
  }

  function closeConfirmStep() {
    setConfirmMode(null);
    setAmountError('');
  }

  async function handleClaim({ early = false, amount, note = '' } = {}) {
    setClaiming(true);
    try {
      const payload = {
        viewYear,
        viewMonth,
        viewBimonthlyPeriod,
        today: todayLocalKey(),
        ...(early ? { early: true } : {}),
        ...(amount !== undefined ? { amount } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      };
      const res = await fetch('/api/payroll/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Claim failed');

      setStatus((s) => ({
        ...s,
        canClaim: false,
        canEarlyClaim: false,
        isEarlyClaimedActive: Boolean(data.isEarlyClaim),
        isDelayed: false,
        showBadge: false,
        noticeType: 'caught_up',
        lastClaimedPeriodKey: data.lastClaimedPeriodKey,
        activePeriod: data.activePeriod || s?.activePeriod,
      }));
      setConfirmMode(null);
      setClaimNote('');
      setAmountError('');
      setOpen(false);
      onClaimed?.(data);
      push?.(
        early
          ? `Paid early! Started ${data.periodLabel} (${fmtAmount(data.paycheck, data.symbol)})`
          : `Salary claimed! Fresh ${data.periodLabel} budget (${fmtAmount(data.paycheck, data.symbol)})`,
        'success',
      );
      fetchStatus();
    } catch (err) {
      push?.(err.message, 'error');
    } finally {
      setClaiming(false);
    }
  }

  function handleConfirmSubmit(e) {
    e.preventDefault();
    const parsed = Number(customAmount);
    if (!customAmount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setAmountError('Please enter a valid salary amount greater than 0.');
      return;
    }
    setAmountError('');
    handleClaim({
      early: confirmMode === 'early',
      amount: Math.round(parsed * 100) / 100,
      note: claimNote,
    });
  }

  async function handleMarkDelayed() {
    setDelaying(true);
    try {
      const res = await fetch('/api/payroll/delay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ today: todayLocalKey() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not mark salary delayed');

      setStatus((s) => ({
        ...s,
        isDelayed: true,
        canMarkDelayed: false,
        noticeType: 'salary_delayed',
        noticeMessage: data.message,
      }));
      push?.(
        'Salary marked as delayed — you can keep recording expenses until paid.',
        'info',
      );
      fetchStatus();
    } catch (err) {
      push?.(err.message, 'error');
    } finally {
      setDelaying(false);
    }
  }

  async function handleEnableAlerts() {
    const perm = await requestPaydayAlertPermission();
    setNotifPerm(perm);
    const enabled = perm === 'granted';
    setAlertsOn(enabled);
    if (enabled) {
      push?.('Payday phone/browser alerts enabled!', 'success');
    } else if (perm === 'denied') {
      push?.('Notifications are blocked in browser settings.', 'error');
    }
  }

  function handleDisableAlerts() {
    setPaydayAlertsEnabled(false);
    setAlertsOn(false);
    push?.('Payday alerts paused', 'info');
  }

  async function handleTestAlert() {
    const ok = await showSystemNotification({
      title: 'Money Manager · Salary Received?',
      body: status?.earlyClaimTarget
        ? `${status.earlyClaimTarget.periodLabel} opens ${status.earlyClaimTarget.payDateLabel}. Tap to claim early.`
        : `Tap to claim your ${periodLabel} paycheck (${fmtAmount(status?.paycheck || 0, symbol)}).`,
      tag: `mm-payday-test-${Date.now()}`,
    });
    if (!ok) {
      push?.('Could not display system notification. Check browser permissions.', 'error');
    }
  }

  if (loading || !status?.paycheck) return null;

  const symbol = status.symbol || '$';
  const defaultPaycheck = Number(status.paycheck) || 0;
  const parsedCustomAmount = Number(customAmount);
  const isCustomAmountValid =
    customAmount.trim() !== '' && Number.isFinite(parsedCustomAmount) && parsedCustomAmount > 0;
  const amountDiff = isCustomAmountValid
    ? Math.round((parsedCustomAmount - defaultPaycheck) * 100) / 100
    : 0;
  const isAmountCustomized = isCustomAmountValid && Math.abs(amountDiff) > 0.005;
  const canClaim = status.canClaim;
  const canEarlyClaim = Boolean(status.canEarlyClaim && status.earlyClaimTarget);
  const earlyTarget = status.earlyClaimTarget;
  const isDelayed = Boolean(status.isDelayed);
  const canMarkDelayed = Boolean(status.canMarkDelayed);
  const showBadge = status.showBadge;
  const periodLabel = status.activePeriod?.periodLabel || 'this period';
  const confirmPeriodLabel =
    confirmMode === 'early' && earlyTarget ? earlyTarget.periodLabel : periodLabel;
  const noticeType = status.noticeType || 'caught_up';
  const hasPanelContent =
    canClaim ||
    canEarlyClaim ||
    noticeType === 'period_ending' ||
    noticeType === 'period_active' ||
    noticeType === 'salary_delayed';

  return (
    <div className="payroll-notif" ref={wrapRef}>
      <button
        type="button"
        className={`payroll-notif-trigger${open ? ' is-open' : ''}${showBadge ? ' has-alert' : ''}`}
        onClick={() => (open ? closePanel() : setOpen(true))}
        title="Notifications"
        id="btn-payroll-notifications"
        aria-label="Notifications"
        aria-expanded={open}
        aria-haspopup="true"
      >
        <BellIcon />
        {showBadge && <span className="payroll-notif-badge" aria-label="1 new notification" />}
      </button>

      {open && (
        <>
          <div
            className="payroll-notif-mobile-backdrop"
            onClick={closePanel}
            aria-hidden
          />
          <div className="payroll-notif-panel" role="dialog" aria-label="Notifications">
          <div className="payroll-notif-panel-head">
            <span className="payroll-notif-panel-title">Notifications</span>
            {showBadge && <span className="payroll-notif-panel-count">1 new</span>}
            <button
              type="button"
              className="payroll-notif-panel-close"
              onClick={closePanel}
              aria-label="Close"
            >
              ×
            </button>
          </div>

          <div className="payroll-notif-panel-body">
            {confirmMode ? (
              <form className="payroll-notif-confirm" onSubmit={handleConfirmSubmit}>
                <p className="payroll-notif-card-tag">
                  {confirmMode === 'early' ? '⚡ Confirm Early Salary' : '✓ Confirm Salary'}
                </p>
                <p className="payroll-notif-confirm-period">{confirmPeriodLabel}</p>

                <div className="payroll-notif-confirm-default-row">
                  <span>
                    Profile default: <strong>{fmtAmount(defaultPaycheck, symbol)}</strong>
                  </span>
                  {isAmountCustomized && (
                    <button
                      type="button"
                      className="payroll-notif-reset-btn"
                      onClick={() => {
                        setCustomAmount(String(defaultPaycheck));
                        setAmountError('');
                      }}
                    >
                      Reset
                    </button>
                  )}
                </div>

                <label className="payroll-notif-confirm-label" htmlFor="input-claim-salary-amount">
                  Actual salary received
                </label>
                <div className="payroll-notif-confirm-input-wrap">
                  <input
                    id="input-claim-salary-amount"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    className="payroll-notif-confirm-input"
                    value={customAmount}
                    onChange={(e) => {
                      setCustomAmount(e.target.value);
                      if (amountError) setAmountError('');
                    }}
                    placeholder={String(defaultPaycheck)}
                    autoFocus
                  />
                  <span className="payroll-notif-confirm-symbol">{symbol}</span>
                </div>

                {isAmountCustomized && (
                  <p
                    className={`payroll-notif-confirm-diff ${
                      amountDiff > 0 ? 'is-plus' : 'is-minus'
                    }`}
                  >
                    {amountDiff > 0 ? '+' : '-'}
                    {fmtAmount(Math.abs(amountDiff), symbol)} vs profile
                  </p>
                )}

                {amountError && <p className="payroll-notif-confirm-err">{amountError}</p>}

                <input
                  id="input-claim-salary-note"
                  type="text"
                  maxLength={120}
                  className="payroll-notif-confirm-note"
                  value={claimNote}
                  onChange={(e) => setClaimNote(e.target.value)}
                  placeholder="Optional note (e.g. OT, bonus, deduction)"
                />

                <p className="payroll-notif-confirm-hint">
                  Only applies to this paycheck — your profile salary stays unchanged.
                </p>

                <div className="payroll-notif-card-actions">
                  <button
                    type="submit"
                    className="payroll-notif-claim-btn"
                    disabled={claiming || !isCustomAmountValid}
                    id="btn-submit-claim-salary"
                  >
                    {claiming
                      ? 'Claiming…'
                      : `Confirm & Claim${isCustomAmountValid ? ` ${fmtAmount(parsedCustomAmount, symbol)}` : ''}`}
                  </button>
                  <button
                    type="button"
                    className="payroll-notif-later-btn"
                    disabled={claiming}
                    onClick={closeConfirmStep}
                  >
                    Back
                  </button>
                </div>
              </form>
            ) : (
              <>
            {canClaim && (
              <article className="payroll-notif-card">
                <div className="payroll-notif-card-coin" aria-hidden>
                  <span className="payroll-notif-card-coin-symbol">
                    {symbol.replace(/[^$€£¥₩฿៛]/g, '') || '$'}
                  </span>
                </div>
                <div className="payroll-notif-card-content">
                  <p className="payroll-notif-card-tag">
                    {isDelayed ? '⏳ Salary delayed' : status.isPayDay ? 'Pay day' : 'New paycheck'}
                  </p>
                  <h3 className="payroll-notif-card-title">
                    {fmtAmount(status.paycheck, symbol)}
                  </h3>
                  {(status.claimPeriodDaysLeft ?? status.daysLeftInPeriod) > 0 && (
                    <p className="payroll-notif-card-meta">
                      Day {status.claimPeriodDayNumber ?? status.dayNumber} of{' '}
                      {status.claimPeriodTotalDays ?? status.totalPeriodDays}
                      {(status.claimPeriodDaysLeft ?? status.daysLeftInPeriod) === 1
                        ? ' · Last day of period'
                        : ` · ${status.claimPeriodDaysLeft ?? status.daysLeftInPeriod} days left`}
                    </p>
                  )}
                  {status.skippedPeriodsCount > 1 && (
                    <p className="payroll-notif-card-meta payroll-notif-card-meta--warn">
                      {status.skippedPeriodsCount} missed paychecks — one claim
                      catches you up to today
                    </p>
                  )}
                  <p className="payroll-notif-card-desc">
                    {status.noticeMessage || (
                      <>
                        Claim <strong>{periodLabel}</strong> to start at 0 spent.
                      </>
                    )}
                  </p>
                  <div className="payroll-notif-card-actions">
                    <button
                      type="button"
                      className="payroll-notif-claim-btn"
                      disabled={claiming || delaying}
                      onClick={() => openConfirmStep('normal')}
                      id="btn-confirm-claim-salary"
                    >
                      {claiming
                        ? 'Claiming…'
                        : `Claim ${fmtAmount(status.paycheck, symbol)}`}
                    </button>
                    {canMarkDelayed ? (
                      <button
                        type="button"
                        className="payroll-notif-later-btn"
                        disabled={claiming || delaying}
                        onClick={handleMarkDelayed}
                        id="btn-mark-salary-delayed"
                      >
                        {delaying ? 'Saving…' : '⏳ Salary Delayed'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="payroll-notif-later-btn"
                        disabled={claiming || delaying}
                        onClick={closePanel}
                      >
                        Close
                      </button>
                    )}
                  </div>
                </div>
              </article>
            )}

            {(noticeType === 'period_ending' || noticeType === 'period_active' || canEarlyClaim) && !canClaim && (
              <article className="payroll-notif-card payroll-notif-card--info">
                <div className="payroll-notif-card-content">
                  <p className="payroll-notif-card-tag">
                    {noticeType === 'period_active' ? 'Period in progress' : 'Period ending'}
                  </p>
                  <h3 className="payroll-notif-card-title payroll-notif-card-title--sm">
                    {status.daysLeftInPeriod === 1
                      ? 'Last day — claim not open yet'
                      : status.daysLeftInPeriod === 0
                        ? 'Period ended'
                        : `${status.daysLeftInPeriod} days left`}
                  </h3>
                  {status.noticeMessage ? (
                    <p className="payroll-notif-card-desc">{status.noticeMessage}</p>
                  ) : null}
                  {canEarlyClaim && earlyTarget && (
                    <div className="payroll-notif-card-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="payroll-notif-claim-btn"
                        disabled={claiming}
                        onClick={() => openConfirmStep('early')}
                        id="btn-early-claim-salary"
                      >
                        {claiming
                          ? 'Starting…'
                          : `💰 Got Paid Early? Claim ${earlyTarget.bimonthlyPeriod ? `Period ${earlyTarget.bimonthlyPeriod}` : earlyTarget.periodLabel} Now`}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            )}

            {!hasPanelContent && (
              <div className="payroll-notif-empty">
                <span className="payroll-notif-empty-icon" aria-hidden>✓</span>
                <p className="payroll-notif-empty-title">All caught up</p>
                <p className="payroll-notif-empty-desc">
                  {status.nextPayPeriod ? (
                    <>
                      Next paycheck on{' '}
                      <strong>{status.nextPayPeriod.payDateLabel}</strong> (
                      {status.nextPayPeriod.periodLabel}).
                    </>
                  ) : (
                    'You will be notified on your next pay date (10th, 25th, or month start).'
                  )}
                </p>
              </div>
            )}
              </>
            )}

            {isBrowserNotificationSupported() && (
              <div
                style={{
                  marginTop: 12,
                  paddingTop: 10,
                  borderTop: '1px solid rgba(148, 163, 184, 0.16)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  fontSize: 12,
                }}
              >
                {notifPerm === 'denied' ? (
                  <span style={{ color: '#94a3b8' }}>
                    🔕 Phone alerts blocked in browser settings
                  </span>
                ) : alertsOn ? (
                  <>
                    <span style={{ color: '#86efac', fontWeight: 600 }}>
                      🔔 Payday alerts ON
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="payroll-notif-later-btn"
                        style={{ padding: '4px 10px', fontSize: 11 }}
                        onClick={handleTestAlert}
                      >
                        Test
                      </button>
                      <button
                        type="button"
                        className="payroll-notif-later-btn"
                        style={{ padding: '4px 10px', fontSize: 11 }}
                        onClick={handleDisableAlerts}
                      >
                        Off
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span style={{ color: '#cbd5e1' }}>
                      🔔 Payday phone alerts
                    </span>
                    <button
                      type="button"
                      className="payroll-notif-claim-btn"
                      style={{ padding: '5px 11px', fontSize: 11.5 }}
                      onClick={handleEnableAlerts}
                    >
                      Enable Alerts
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
        </>
      )}
    </div>
  );
}
