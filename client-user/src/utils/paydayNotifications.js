const PREF_KEY = 'mm_payday_alerts_enabled';
const SENT_PREFIX = 'mm_payday_notif_sent:';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isBrowserNotificationSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission() {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export function isPaydayAlertsEnabled() {
  if (!isBrowserNotificationSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;
  try {
    return localStorage.getItem(PREF_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setPaydayAlertsEnabled(enabled) {
  try {
    localStorage.setItem(PREF_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export async function showSystemNotification({ title, body, tag = 'mm-payday', url = '/?openPayroll=1' }) {
  if (!isBrowserNotificationSupported() || window.Notification.permission !== 'granted') {
    return false;
  }

  const options = {
    body,
    icon: '/Logo_system/accounting-192.png',
    badge: '/Logo_system/accounting-192.png',
    tag,
    renotify: true,
    vibrate: [120, 60, 120],
    data: { url },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // Fall back to direct Notification API below
  }

  try {
    const n = new window.Notification(title, options);
    n.onclick = () => {
      window.focus();
      window.dispatchEvent(new CustomEvent('mm:open-payroll-notif'));
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestPaydayAlertPermission() {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  let perm = window.Notification.permission;
  if (perm === 'default') {
    perm = await window.Notification.requestPermission();
  }
  if (perm === 'granted') {
    setPaydayAlertsEnabled(true);
    await showSystemNotification({
      title: 'Money Manager · Alerts Enabled',
      body: 'You will receive payday reminders when your salary is ready or opening soon.',
      tag: 'mm-payday-enabled',
    });
  }
  return perm;
}

function fmtPaycheck(amount, symbol = '$') {
  return `${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${symbol}`;
}

/**
 * Fires a deduplicated real browser/PWA notification (at most once per day per status type)
 * when salary is ready to claim, opening within the early-claim window, or delayed.
 */
export async function maybeNotifyPaydayStatus(status) {
  if (!status || !isPaydayAlertsEnabled()) return;

  const day = todayKey();
  const symbol = status.symbol || '$';
  const amountStr = fmtPaycheck(status.paycheck, symbol);

  let eventType = null;
  let periodKey = status.activePeriod?.periodKey || 'current';
  let title = '';
  let body = '';

  if (status.canClaim && status.isDelayed) {
    eventType = 'delayed';
    title = '⏳ Delayed Salary Check';
    body = `Did your ${status.activePeriod?.periodLabel || 'salary'} (${amountStr}) arrive today? Tap to claim.`;
  } else if (status.canClaim) {
    eventType = 'claim_ready';
    title = '💰 Salary Ready to Claim';
    body = `Your ${status.activePeriod?.periodLabel || 'paycheck'} (${amountStr}) is ready. Tap to claim or mark delayed.`;
  } else if (status.canEarlyClaim && status.earlyClaimTarget) {
    eventType = 'early_window';
    periodKey = status.earlyClaimTarget.periodKey || periodKey;
    const days = status.earlyClaimTarget.daysEarly;
    const when = days === 1 ? 'Tomorrow' : `in ${days} days`;
    title = `📅 Payday ${when}`;
    body = `${status.earlyClaimTarget.periodLabel} opens ${status.earlyClaimTarget.payDateLabel}. Paid early? Tap to claim now.`;
  }

  if (!eventType) return;

  const dedupeKey = `${SENT_PREFIX}${day}:${eventType}:${periodKey}`;
  try {
    if (localStorage.getItem(dedupeKey) === '1') return;
    localStorage.setItem(dedupeKey, '1');
  } catch {
    // Continue even if storage is unavailable
  }

  await showSystemNotification({
    title,
    body,
    tag: `mm-payday-${eventType}-${periodKey}`,
    url: '/?openPayroll=1',
  });
}
