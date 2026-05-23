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

    let daysLeftInPeriod = 0;
    if (today > periodEnd) {
        daysLeftInPeriod = 0;
    } else if (today < periodStart) {
        daysLeftInPeriod = active.totalDays;
    } else {
        daysLeftInPeriod =
            Math.round((periodEnd - today) / 86400000) + 1;
    }

    const periodEndingSoon = daysLeftInPeriod <= 1 && daysLeftInPeriod > 0;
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
    } else if (unclaimed && periodEndingSoon && nextPay) {
        noticeType = 'period_ending';
        noticeMessage = `Last day of this period — finish spending today. Claim opens tomorrow on ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}).`;
    } else if (unclaimed && daysLeftInPeriod > 1) {
        noticeType = 'period_active';
        noticeMessage = `${daysLeftInPeriod} days left in this period. Claim opens on pay day or after the period ends.`;
    } else if (unclaimed && !payDayReached) {
        noticeType = 'awaiting_payday';
        noticeMessage = `Paycheck available on ${formatPayDate(payDate)}.`;
    } else if (periodEndingSoon && nextPay) {
        noticeType = 'period_ending';
        noticeMessage = `Period ends after today. Next paycheck on ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}).`;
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
        dayNumber: Math.min(
            active.totalDays,
            Math.max(1, active.totalDays - daysLeftInPeriod + 1),
        ),
        totalPeriodDays: active.totalDays,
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
};
