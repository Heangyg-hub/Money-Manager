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

export function getActivePayPeriod(payrollType, date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();

  if (payrollType === 'bimonthly') {
    const bp = getBimonthlyPeriod(date);
    return {
      year: y,
      month: m,
      bimonthlyPeriod: bp.period,
      periodKey: buildPeriodKey(y, m, 'bimonthly', bp.period),
      periodLabel: bp.period === 'A' ? 'Period A (10th–24th)' : 'Period B (25th–9th)',
      periodStart: bp.start,
      periodEnd: bp.end,
      payDate:
        bp.period === 'A'
          ? new Date(y, m, 10)
          : date.getDate() <= 9
            ? new Date(y, m - 1, 25)
            : new Date(y, m, 25),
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
    add(new Date(y, m, 25), 'B', y, m);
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

function parsePeriodKey(periodKey) {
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

  /** Claim only on pay day (period start) or after the period has fully ended — not mid-period. */
  const canClaim = unclaimed && (isPayDay || periodEnded);
  const nextPay = getNextPayPeriod(payrollType, date);

  let noticeType = 'caught_up';
  let noticeMessage = '';

  if (canClaim) {
    noticeType = 'claim_ready';
    if (viewingStale) {
      noticeMessage =
        'You are viewing a past period. Claim to jump to the current pay period with a fresh budget.';
    } else if (isPayDay) {
      noticeMessage = 'Pay day today — claim your paycheck to start this period at 0 spent.';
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
    activePeriod: active,
    nextPayPeriod: nextPay,
  };
}
