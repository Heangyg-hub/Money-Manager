import { useState, useEffect, useCallback, useRef } from 'react';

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
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const dateKeyRef = useRef('');

  const fetchStatus = useCallback(async () => {
    try {
      const res = await fetch(claimStatusUrl(viewYear, viewMonth, viewBimonthlyPeriod));
      if (res.ok) setStatus(await res.json());
    } catch (err) {
      console.error('Claim status:', err);
    } finally {
      setLoading(false);
    }
  }, [viewYear, viewMonth, viewBimonthlyPeriod]);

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

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function handleClaim() {
    setClaiming(true);
    try {
      const res = await fetch('/api/payroll/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          viewYear,
          viewMonth,
          viewBimonthlyPeriod,
          today: todayLocalKey(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Claim failed');

      setStatus((s) => ({
        ...s,
        canClaim: false,
        showBadge: false,
        noticeType: 'caught_up',
        lastClaimedPeriodKey: data.lastClaimedPeriodKey,
      }));
      setOpen(false);
      onClaimed?.(data);
      push?.(
        `Salary claimed! Fresh ${data.periodLabel} budget (${fmtAmount(data.paycheck, data.symbol)})`,
        'success',
      );
      fetchStatus();
    } catch (err) {
      push?.(err.message, 'error');
    } finally {
      setClaiming(false);
    }
  }

  if (loading || !status?.paycheck) return null;

  const symbol = status.symbol || '$';
  const canClaim = status.canClaim;
  const showBadge = status.showBadge;
  const periodLabel = status.activePeriod?.periodLabel || 'this period';
  const noticeType = status.noticeType || 'caught_up';
  const hasPanelContent =
    canClaim || noticeType === 'period_ending' || noticeType === 'period_active';

  return (
    <div className="payroll-notif" ref={wrapRef}>
      <button
        type="button"
        className={`payroll-notif-trigger${open ? ' is-open' : ''}${showBadge ? ' has-alert' : ''}`}
        onClick={() => setOpen((v) => !v)}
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
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="payroll-notif-panel" role="dialog" aria-label="Notifications">
          <div className="payroll-notif-panel-head">
            <span className="payroll-notif-panel-title">Notifications</span>
            {showBadge && <span className="payroll-notif-panel-count">1 new</span>}
            <button
              type="button"
              className="payroll-notif-panel-close"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>

          <div className="payroll-notif-panel-body">
            {canClaim && (
              <article className="payroll-notif-card">
                <div className="payroll-notif-card-coin" aria-hidden>
                  <span className="payroll-notif-card-coin-symbol">
                    {symbol.replace(/[^$€£¥₩฿៛]/g, '') || '$'}
                  </span>
                </div>
                <div className="payroll-notif-card-content">
                  <p className="payroll-notif-card-tag">
                    {status.isPayDay ? 'Pay day' : 'New paycheck'}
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
                      disabled={claiming}
                      onClick={handleClaim}
                      id="btn-confirm-claim-salary"
                    >
                      {claiming
                        ? 'Claiming…'
                        : `Claim ${fmtAmount(status.paycheck, symbol)}`}
                    </button>
                    <button
                      type="button"
                      className="payroll-notif-later-btn"
                      disabled={claiming}
                      onClick={() => setOpen(false)}
                    >
                      Later
                    </button>
                  </div>
                </div>
              </article>
            )}

            {(noticeType === 'period_ending' || noticeType === 'period_active') && !canClaim && (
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
          </div>
        </div>
        </>
      )}
    </div>
  );
}
