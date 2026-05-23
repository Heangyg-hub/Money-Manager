/** Build periodKey matching ExpenseController / PeriodSnapshot (month is 0-based). */
function buildPeriodKey(year, month, payrollType, bimonthlyPeriod = 'A') {
    if (payrollType === 'bimonthly') {
        return `${year}-${month}-${bimonthlyPeriod}`;
    }
    return `${year}-${month}-monthly`;
}

function startOfDay(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Parse YYYY-MM-DD from the client (same calendar day as the dashboard). */
function parseCalendarDateKey(key) {
    if (!key || typeof key !== 'string') return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
    if (!m) return null;
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const day = Number(m[3]);
    if (mo < 0 || mo > 11 || day < 1 || day > 31) return null;
    const date = new Date(y, mo, day);
    if (date.getFullYear() !== y || date.getMonth() !== mo || date.getDate() !== day) {
        return null;
    }
    return date;
}

/** Prefer browser "today"; fall back to server clock (UTC on Vercel). */
function resolveTodayDate(todayKey) {
    return parseCalendarDateKey(todayKey) || new Date();
}

/** Date range + pay day for a period (matches HomePage). */
function getPeriodBounds(payrollType, year, month, bimonthlyPeriod = 'A') {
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

/** Bi-monthly period from calendar date (10th–24th / 25th–9th). */
function getBimonthlyPeriod(date = new Date()) {
    const d = date.getDate();
    const m = date.getMonth();
    const y = date.getFullYear();

    if (d >= 10 && d <= 24) {
        return {
            period: 'A',
            start: new Date(y, m, 10),
            end: new Date(y, m, 24),
            payDate: new Date(y, m, 10),
            days: 15,
        };
    }
    if (d >= 25) {
        const start = new Date(y, m, 25);
        const end = new Date(y, m + 1, 9);
        return {
            period: 'B',
            start,
            end,
            payDate: new Date(y, m, 25),
            days: Math.round((end - start) / 86400000) + 1,
        };
    }
    const start = new Date(y, m - 1, 25);
    const end = new Date(y, m, 9);
    return {
        period: 'B',
        start,
        end,
        payDate: new Date(y, m - 1, 25),
        days: Math.round((end - start) / 86400000) + 1,
    };
}

/** Active pay period for today (calendar-accurate for bi-monthly). */
function getActivePayPeriod(payrollType, date = new Date()) {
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

/** Next pay date after `date` (for reminders on last period day). */
function getNextPayPeriod(payrollType, date = new Date()) {
    const today = startOfDay(date);
    const y = today.getFullYear();
    const m = today.getMonth();
    const d = today.getDate();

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
                    ...bounds,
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
    const bounds = getPeriodBounds('monthly', ny, nm);
    return {
        payDate,
        year: ny,
        month: nm,
        periodKey: buildPeriodKey(ny, nm, 'monthly'),
        periodLabel: payDate.toLocaleString('en-US', { month: 'long', year: 'numeric' }),
        ...bounds,
    };
}

function formatPayDate(d) {
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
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

function periodMetaForDate(payrollType, lastClaimedPeriodKey, date, viewedPeriodKey) {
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
    if (viewedPeriodKey) {
        const parsed = parsePeriodKey(viewedPeriodKey);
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

    /** Match dashboard summary: days left in the period the user is viewing. */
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
        !!viewedPeriodKey && viewedPeriodKey !== active.periodKey;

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
        noticeMessage = `Last day of this period — finish spending today. Claim opens tomorrow on ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}).`;
    } else if (!viewingStale && unclaimed && activeDaysLeft > 1) {
        noticeType = 'period_active';
        noticeMessage = `Claim opens on pay day or after the period ends.`;
    } else if (!viewingStale && unclaimed && !payDayReached) {
        noticeType = 'awaiting_payday';
        noticeMessage = `Paycheck available on ${formatPayDate(payDate)}.`;
    } else if (!viewingStale && periodEndingSoon && nextPay) {
        noticeType = 'period_ending';
        noticeMessage = `Period ends after today. Next paycheck on ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}).`;
    } else if (viewingStale && unclaimed && activeDaysLeft > 0) {
        noticeType = 'period_active';
        noticeMessage = `Current pay period (${active.periodLabel}) has ${activeDaysLeft} day${activeDaysLeft === 1 ? '' : 's'} left. You are viewing a different period on the dashboard.`;
    }

    return {
        activePeriod: {
            year: active.year,
            month: active.month,
            bimonthlyPeriod: active.bimonthlyPeriod,
            periodKey: active.periodKey,
            periodLabel: active.periodLabel,
            payDate: payDate.toISOString(),
            periodStart: periodStart.toISOString(),
            periodEnd: periodEnd.toISOString(),
        },
        nextPayPeriod: nextPay
            ? {
                  periodKey: nextPay.periodKey,
                  periodLabel: nextPay.periodLabel,
                  payDate: nextPay.payDate.toISOString(),
                  payDateLabel: formatPayDate(nextPay.payDate),
              }
            : null,
        canClaim,
        showBadge: canClaim,
        noticeType,
        noticeMessage,
        isPayDay,
        payDayReached,
        periodEndingSoon,
        periodEnded,
        daysLeftInPeriod,
        activeDaysLeftInPeriod: activeDaysLeft,
        dayNumber: Math.min(
            (viewedBounds || active).totalDays,
            Math.max(
                1,
                (viewedBounds || active).totalDays - daysLeftInPeriod + 1,
            ),
        ),
        totalPeriodDays: viewedBounds ? viewedBounds.totalDays : active.totalDays,
        viewingStalePeriod: viewingStale,
        unclaimedCurrentPeriod: unclaimed,
    };
}

function periodLabelFor(payrollType, year, month, bimonthlyPeriod) {
    if (payrollType === 'bimonthly') {
        return bimonthlyPeriod === 'A' ? 'Period A (10th–24th)' : 'Period B (25th–9th)';
    }
    const monthName = new Date(year, month, 1).toLocaleString('en-US', { month: 'long' });
    return `${monthName} ${year}`;
}

module.exports = {
    buildPeriodKey,
    getActivePayPeriod,
    getPeriodBounds,
    getNextPayPeriod,
    periodMetaForDate,
    periodLabelFor,
    parseCalendarDateKey,
    resolveTodayDate,
};
