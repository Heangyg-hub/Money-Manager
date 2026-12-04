import { getBimonthlyPeriod } from '../components/SalarySetup';

export function buildPeriodKey(year, month, payrollType, bimonthlyPeriod = 'A') {
  if (payrollType === 'bimonthly') {
    return `${year}-${month}-${bimonthlyPeriod}`;
  }
  return `${year}-${month}-monthly`;
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function getPeriodBounds(payrollType, year, month, bimonthlyPeriod = 'A') {
  if (payrollType === 'bimonthly') {
    if (bimonthlyPeriod === 'A') {
      return {
        start: new Date(year, month, 10),
        end: new Date(year, month, 24),
        payDate: new Date(year, month, 10),
        totalDays: 15,
      };
    }
    const prevMonth = month === 0 ? 11 : month - 1;
    const prevYear = month === 0 ? year - 1 : year;
    const start = new Date(prevYear, prevMonth, 25);
    const end = new Date(year, month, 9);
    const ms = end - start;
    return {
      start,
      end,
      payDate: new Date(prevYear, prevMonth, 25),
      totalDays: Math.round(ms / 86400000) + 1,
    };
  }
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return {
    start: new Date(year, month, 1),
    end: new Date(year, month, daysInMonth),
    payDate: new Date(year, month, 1),
    totalDays: daysInMonth,
  };
}

/** Period B keys use the month of the 9th (end); Period A uses the calendar month. */
function anchorMonthForBimonthly(bp) {
  return { year: bp.end.getFullYear(), month: bp.end.getMonth() };
}

export function getActivePayPeriod(payrollType, date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();

  if (payrollType === 'bimonthly') {
    const bp = getBimonthlyPeriod(date);
    const anchor = anchorMonthForBimonthly(bp);
    return {
      year: anchor.year,
      month: anchor.month,
      bimonthlyPeriod: bp.period,
      periodKey: buildPeriodKey(anchor.year, anchor.month, 'bimonthly', bp.period),
      periodLabel: bp.period === 'A' ? 'Period A (10th–24th)' : 'Period B (25th–9th)',
      periodStart: bp.start,
      periodEnd: bp.end,
      payDate: bp.payDate,
      totalDays: bp.days,
    };
  }

  const monthName = date.toLocaleString('en-US', { month: 'long' });
  const bounds = getPeriodBounds('monthly', y, m);
  return {
    year: y,
    month: m,
    bimonthlyPeriod: null,
    periodKey: buildPeriodKey(y, m, 'monthly'),
    periodLabel: `${monthName} ${y}`,
    periodStart: bounds.start,
    periodEnd: bounds.end,
    payDate: bounds.payDate,
    totalDays: bounds.totalDays,
  };
}

export function viewedPeriodKey(payrollType, year, month, bimonthlyPeriod) {
  if (payrollType === 'bimonthly') {
    return buildPeriodKey(year, month, payrollType, bimonthlyPeriod);
  }
  return buildPeriodKey(year, month, payrollType);
}

export function getNextPayPeriod(payrollType, date = new Date()) {
  const today = startOfDay(date);
  const y = today.getFullYear();
  const m = today.getMonth();

  if (payrollType === 'bimonthly') {
    const candidates = [];
    const add = (payDate, period, pYear, pMonth) => {
      const pd = startOfDay(payDate);
      if (pd > today) {
        const bounds = getPeriodBounds('bimonthly', pYear, pMonth, period);
        candidates.push({
          payDate: pd,
          period,
          year: pYear,
          month: pMonth,
          periodKey: buildPeriodKey(pYear, pMonth, 'bimonthly', period),
          periodLabel: period === 'A' ? 'Period A (10th–24th)' : 'Period B (25th–9th)',
          payDateLabel: pd.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        });
      }
    };

    add(new Date(y, m, 10), 'A', y, m);
    const bEndM = m === 11 ? 0 : m + 1;
    const bEndY = m === 11 ? y + 1 : y;
    add(new Date(y, m, 25), 'B', bEndY, bEndM);
    const nm = m === 11 ? 0 : m + 1;
    const ny = m === 11 ? y + 1 : y;
    add(new Date(ny, nm, 10), 'A', ny, nm);

    candidates.sort((a, b) => a.payDate - b.payDate);
    return candidates[0] || null;
  }

  const nm = m === 11 ? 0 : m + 1;
  const ny = m === 11 ? y + 1 : y;
  const payDate = new Date(ny, nm, 1);
  return {
    payDate,
    year: ny,
    month: nm,
    periodKey: buildPeriodKey(ny, nm, 'monthly'),
    periodLabel: payDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
    payDateLabel: payDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  };
}

export function parsePeriodKey(periodKey) {
  if (!periodKey) return null;
  const parts = periodKey.split('-');
  if (parts.length >= 3 && parts[2] === 'monthly') {
    return { year: Number(parts[0]), month: Number(parts[1]), isMonthly: true };
  }
  if (parts.length >= 3) {
    return {
      year: Number(parts[0]),
      month: Number(parts[1]),
      bimonthlyPeriod: parts[2],
    };
  }
  if (parts.length >= 2) {
    return { year: Number(parts[0]), month: Number(parts[1]), isMonthly: true };
  }
  return null;
}

export function nextPeriodKey(payrollType, periodKey) {
  const p = parsePeriodKey(periodKey);
  if (!p) return null;
  if (payrollType === 'monthly' || p.isMonthly) {
    const nm = p.month === 11 ? 0 : p.month + 1;
    const ny = p.month === 11 ? p.year + 1 : p.year;
    return buildPeriodKey(ny, nm, 'monthly');
  }
  if (p.bimonthlyPeriod === 'A') {
    const nm = p.month === 11 ? 0 : p.month + 1;
    const ny = p.month === 11 ? p.year + 1 : p.year;
    return buildPeriodKey(ny, nm, 'bimonthly', 'B');
  }
  return buildPeriodKey(p.year, p.month, 'bimonthly', 'A');
}

export function listUnclaimedPeriodKeys(payrollType, lastClaimedPeriodKey, activePeriodKey) {
  if (!activePeriodKey) return [];
  if (!lastClaimedPeriodKey) return [activePeriodKey];
  if (lastClaimedPeriodKey === activePeriodKey) return [];

  const keys = [];
  let cursor = nextPeriodKey(payrollType, lastClaimedPeriodKey);
  let guard = 0;
  while (cursor && guard < 60) {
    keys.push(cursor);
    if (cursor === activePeriodKey) break;
    cursor = nextPeriodKey(payrollType, cursor);
    guard += 1;
  }
  return keys;
}

function daysLeftInBounds(today, start, end, totalDays) {
  const periodStart = startOfDay(start);
  const periodEnd = startOfDay(end);
  if (today > periodEnd) return 0;
  if (today < periodStart) return totalDays;
  return Math.round((periodEnd - today) / 86400000) + 1;
}

export function periodMetaForDate(payrollType, lastClaimedPeriodKey, date, viewedPeriodKeyVal) {
  const today = startOfDay(date);
  const active = getActivePayPeriod(payrollType, date);
  const payDate = startOfDay(active.payDate);
  const periodEnd = startOfDay(active.periodEnd);
  const periodStart = startOfDay(active.periodStart);

  const unclaimed = lastClaimedPeriodKey !== active.periodKey;
  const payDayReached = today >= payDate;
  const isPayDay =
    today.getTime() === payDate.getTime() ||
    (payrollType === 'bimonthly' &&
      ((active.bimonthlyPeriod === 'A' && today.getDate() === 10) ||
        (active.bimonthlyPeriod === 'B' && today.getDate() === 25))) ||
    (payrollType === 'monthly' && today.getDate() === 1);

  const activeDaysLeft = daysLeftInBounds(
    today,
    active.periodStart,
    active.periodEnd,
    active.totalDays,
  );

  let viewedBounds = null;
  if (viewedPeriodKeyVal) {
    const parsed = parsePeriodKey(viewedPeriodKeyVal);
    if (parsed) {
      viewedBounds =
        payrollType === 'bimonthly' && !parsed.isMonthly
          ? getPeriodBounds(
              payrollType,
              parsed.year,
              parsed.month,
              parsed.bimonthlyPeriod || 'A',
            )
          : getPeriodBounds('monthly', parsed.year, parsed.month);
    }
  }

  const daysLeftInPeriod = viewedBounds
    ? daysLeftInBounds(
        today,
        viewedBounds.start,
        viewedBounds.end,
        viewedBounds.totalDays,
      )
    : activeDaysLeft;

  const periodEndingSoon = activeDaysLeft <= 1 && activeDaysLeft > 0;
  const periodEnded = today > periodEnd;
  const viewingStale =
    !!viewedPeriodKeyVal && viewedPeriodKeyVal !== active.periodKey;
  const viewingLastClaimed =
    !!viewedPeriodKeyVal &&
    !!lastClaimedPeriodKey &&
    viewedPeriodKeyVal === lastClaimedPeriodKey;

  /** Claim only on pay day (period start) or after the period has fully ended — not mid-period. */
  const canClaim = unclaimed && (isPayDay || periodEnded);
  const unclaimedPeriodKeys = listUnclaimedPeriodKeys(
    payrollType,
    lastClaimedPeriodKey,
    active.periodKey,
  );
  const skippedPeriodsCount = unclaimedPeriodKeys.length;
  const nextPay = getNextPayPeriod(payrollType, date);

  let noticeType = 'caught_up';
  let noticeMessage = '';

  if (canClaim) {
    noticeType = 'claim_ready';
    if (skippedPeriodsCount > 1) {
      noticeMessage = `You missed ${skippedPeriodsCount} paychecks while away. Claim now to start ${active.periodLabel} fresh — skipped periods close without a new budget. Your dashboard stays on your last claimed period until then.`;
    } else if (viewingStale && !viewingLastClaimed) {
      noticeMessage =
        'You are viewing a past period. Claim to jump to the current pay period with a fresh budget.';
    } else if (isPayDay) {
      noticeMessage =
        'Pay day today — claim your paycheck to start this period at 0 spent. Until you claim, the dashboard keeps your last claimed period.';
    } else if (periodEnded) {
      noticeMessage =
        'This pay period has ended. Claim now to close it and start the current period fresh.';
    }
  } else if (!viewingStale && unclaimed && periodEndingSoon && nextPay) {
    noticeType = 'period_ending';
    noticeMessage = `Last day of this period — finish spending today. Claim opens tomorrow on ${nextPay.payDateLabel} (${nextPay.periodLabel}).`;
  } else if (!viewingStale && unclaimed && activeDaysLeft > 1) {
    noticeType = 'period_active';
    noticeMessage = `Claim opens on pay day or after the period ends.`;
  } else if (!viewingStale && unclaimed && !payDayReached) {
    noticeType = 'awaiting_payday';
    noticeMessage = `Paycheck available on ${payDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}.`;
  } else if (!viewingStale && periodEndingSoon && nextPay) {
    noticeType = 'period_ending';
    noticeMessage = `Period ends after today. Next paycheck on ${nextPay.payDateLabel} (${nextPay.periodLabel}).`;
  } else if (viewingStale && unclaimed && activeDaysLeft > 0) {
    noticeType = 'period_active';
    noticeMessage = `Current pay period (${active.periodLabel}) has ${activeDaysLeft} day${activeDaysLeft === 1 ? '' : 's'} left. You are viewing a different period on the dashboard.`;
  }

  const claimDayNumber = Math.min(
    active.totalDays,
    Math.max(1, active.totalDays - activeDaysLeft + 1),
  );

  return {
    canClaim,
    showBadge: canClaim,
    noticeType,
    noticeMessage,
    isPayDay,
    periodEndingSoon,
    daysLeftInPeriod,
    activeDaysLeftInPeriod: activeDaysLeft,
    dayNumber: Math.min(
      (viewedBounds || active).totalDays,
      Math.max(1, (viewedBounds || active).totalDays - daysLeftInPeriod + 1),
    ),
    totalPeriodDays: viewedBounds ? viewedBounds.totalDays : active.totalDays,
    viewingStalePeriod: viewingStale,
    unclaimedCurrentPeriod: unclaimed,
    skippedPeriodsCount,
    unclaimedPeriodKeys,
    claimPeriodDayNumber: claimDayNumber,
    claimPeriodTotalDays: active.totalDays,
    claimPeriodDaysLeft: activeDaysLeft,
    activePeriod: active,
    nextPayPeriod: nextPay,
  };
}

export function viewFromPeriodKey(periodKey) {
  const parsed = parsePeriodKey(periodKey);
  if (!parsed) return null;
  if (parsed.isMonthly) {
    return { year: parsed.year, month: parsed.month, bimonthlyPeriod: null };
  }
  return {
    year: parsed.year,
    month: parsed.month,
    bimonthlyPeriod: parsed.bimonthlyPeriod || 'A',
  };
}

export function periodLabelFor(payrollType, year, month, bimonthlyPeriod) {
  if (payrollType === 'bimonthly') {
    return bimonthlyPeriod === 'A' ? 'Period A (10th–24th)' : 'Period B (25th–9th)';
  }
  const monthName = new Date(year, month, 1).toLocaleString('en-US', { month: 'long' });
  return `${monthName} ${year}`;
}

/** Latest pay period (before active) that has at least one expense. */
export function inferLastSpendingPeriod(expenses, payrollType, activePeriodStart) {
  if (!expenses?.length) return null;
  const cutoff = activePeriodStart ? startOfDay(new Date(activePeriodStart)) : new Date();
  let best = null;
  for (const e of expenses) {
    const d = new Date(e.date + 'T00:00:00');
    if (d >= cutoff) continue;
    if (!best || e.date > best.date) best = e;
  }
  if (!best) return null;
  const d = new Date(best.date + 'T00:00:00');
  if (payrollType === 'bimonthly') {
    const bp = getBimonthlyPeriod(d);
    const anchor = anchorMonthForBimonthly(bp);
    return {
      year: anchor.year,
      month: anchor.month,
      bimonthlyPeriod: bp.period,
    };
  }
  return { year: d.getFullYear(), month: d.getMonth(), bimonthlyPeriod: 'A' };
}

function periodHasExpenses(expenses, payrollType, year, month, bimonthlyPeriod) {
  const label = periodLabelFor(payrollType, year, month, bimonthlyPeriod);
  return filterExpensesForPeriod(expenses, payrollType, year, month, bimonthlyPeriod, label).length > 0;
}

/** Match expenses to a pay period by date range, stamped label, or month/year. */
export function filterExpensesForPeriod(
  expenses,
  payrollType,
  year,
  month,
  bimonthlyPeriod = 'A',
  periodLabel = '',
) {
  const bounds = getPeriodBounds(payrollType, year, month, bimonthlyPeriod);
  const label = periodLabel || periodLabelFor(payrollType, year, month, bimonthlyPeriod);

  return expenses.filter((e) => {
    const d = new Date(e.date + 'T00:00:00');
    if (d >= bounds.start && d <= bounds.end) return true;
    if (label && e.periodLabel === label) return true;
    if (e.year != null && e.month != null && e.year === year && e.month === month) {
      if (payrollType !== 'bimonthly') return true;
      const bp = getBimonthlyPeriod(d);
      return bp.period === bimonthlyPeriod;
    }
    return false;
  });
}

/**
 * Budget/dashboard period: locked to last claimed until the new paycheck is claimed.
 * Falls back to the last period that has spending so charts are not empty.
 */
export function resolveBudgetPeriodView(
  pickerYear,
  pickerMonth,
  pickerBimonthly,
  claimGate,
  options = {},
) {
  const payrollType = options.payrollType || 'monthly';
  const expenses = options.expenses || [];
  const activeStart = claimGate?.activePeriod?.periodStart
    ? new Date(claimGate.activePeriod.periodStart)
    : null;

  if (claimGate?.unclaimedCurrentPeriod) {
    let candidate = null;

    if (claimGate.lastClaimedPeriodKey) {
      const locked = viewFromPeriodKey(claimGate.lastClaimedPeriodKey);
      if (locked) {
        candidate = {
          year: locked.year,
          month: locked.month,
          bimonthlyPeriod: locked.bimonthlyPeriod || 'A',
          periodKey: claimGate.lastClaimedPeriodKey,
        };
      }
    }

    if (
      candidate &&
      !periodHasExpenses(
        expenses,
        payrollType,
        candidate.year,
        candidate.month,
        candidate.bimonthlyPeriod,
      )
    ) {
      const inferred = inferLastSpendingPeriod(expenses, payrollType, activeStart);
      if (inferred) candidate = inferred;
    }

    if (!candidate) {
      candidate = inferLastSpendingPeriod(expenses, payrollType, activeStart);
    }

    if (candidate) {
      return {
        year: candidate.year,
        month: candidate.month,
        bimonthlyPeriod: candidate.bimonthlyPeriod || 'A',
        lockedToLastClaimed: true,
        periodKey: candidate.periodKey,
      };
    }
  }

  return {
    year: pickerYear,
    month: pickerMonth,
    bimonthlyPeriod: pickerBimonthly,
    lockedToLastClaimed: false,
  };
}
