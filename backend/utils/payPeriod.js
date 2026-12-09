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

function normalizePayDays(payDays = {}) {
    const raw1 = Number(payDays?.payDay1);
    const raw2 = Number(payDays?.payDay2);
    let p1 = Number.isInteger(raw1) && raw1 >= 1 && raw1 <= 28 ? raw1 : 10;
    let p2 = Number.isInteger(raw2) && raw2 >= 2 && raw2 <= 31 ? raw2 : 25;
    if (p1 >= p2) {
        p1 = Math.min(p1, 28);
        p2 = Math.min(31, p1 + 1);
    }
    return { payDay1: p1, payDay2: p2 };
}

function clampDay(year, month, day) {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Math.min(Math.max(1, day), daysInMonth);
}

function ordinal(n) {
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    switch (n % 10) {
        case 1: return `${n}st`;
        case 2: return `${n}nd`;
        case 3: return `${n}rd`;
        default: return `${n}th`;
    }
}

function bimonthlyRangeLabels(payDays = {}) {
    const { payDay1, payDay2 } = normalizePayDays(payDays);
    const aEnd = payDay2 - 1;
    const bEnd = payDay1 === 1 ? 'End' : ordinal(payDay1 - 1);
    return {
        aRange: `${ordinal(payDay1)}–${ordinal(aEnd)}`,
        bRange: `${ordinal(payDay2)}–${bEnd}`,
        aLabel: `Period A (${ordinal(payDay1)}–${ordinal(aEnd)})`,
        bLabel: `Period B (${ordinal(payDay2)}–${bEnd})`,
    };
}

/** Date range + pay day for a period (matches HomePage). */
function getPeriodBounds(payrollType, year, month, bimonthlyPeriod = 'A', payDays = {}) {
    if (payrollType === 'bimonthly') {
        const { payDay1, payDay2 } = normalizePayDays(payDays);
        if (bimonthlyPeriod === 'A') {
            const start = new Date(year, month, clampDay(year, month, payDay1));
            const end = new Date(year, month, clampDay(year, month, payDay2) - 1);
            return {
                start,
                end,
                payDate: start,
                totalDays: Math.round((end - start) / 86400000) + 1,
            };
        }
        if (payDay1 === 1) {
            const start = new Date(year, month, clampDay(year, month, payDay2));
            const end = new Date(year, month + 1, 0);
            return {
                start,
                end,
                payDate: start,
                totalDays: Math.round((end - start) / 86400000) + 1,
            };
        }
        const prevMonth = month === 0 ? 11 : month - 1;
        const prevYear = month === 0 ? year - 1 : year;
        const start = new Date(prevYear, prevMonth, clampDay(prevYear, prevMonth, payDay2));
        const end = new Date(year, month, clampDay(year, month, payDay1) - 1);
        const ms = end - start;
        return {
            start,
            end,
            payDate: start,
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

/** Bi-monthly period from calendar date using user's configured payDay1 & payDay2. */
function getBimonthlyPeriod(date = new Date(), payDays = {}) {
    const { payDay1, payDay2 } = normalizePayDays(payDays);
    const d = date.getDate();
    const m = date.getMonth();
    const y = date.getFullYear();

    const p1This = clampDay(y, m, payDay1);
    const p2This = clampDay(y, m, payDay2);

    if (d >= p1This && d < p2This) {
        const start = new Date(y, m, p1This);
        const end = new Date(y, m, p2This - 1);
        return {
            period: 'A',
            start,
            end,
            payDate: start,
            days: Math.round((end - start) / 86400000) + 1,
        };
    }
    if (d >= p2This) {
        const start = new Date(y, m, p2This);
        const end =
            payDay1 === 1
                ? new Date(y, m + 1, 0)
                : new Date(y, m + 1, clampDay(y, m + 1, payDay1) - 1);
        return {
            period: 'B',
            start,
            end,
            payDate: start,
            days: Math.round((end - start) / 86400000) + 1,
        };
    }
    const prevM = m === 0 ? 11 : m - 1;
    const prevY = m === 0 ? y - 1 : y;
    const start = new Date(prevY, prevM, clampDay(prevY, prevM, payDay2));
    const end = new Date(y, m, p1This - 1);
    return {
        period: 'B',
        start,
        end,
        payDate: start,
        days: Math.round((end - start) / 86400000) + 1,
    };
}

/** Dashboard period key month: Period A = calendar month; Period B = month of end date. */
function anchorMonthForBimonthly(bp) {
    return { year: bp.end.getFullYear(), month: bp.end.getMonth() };
}

/** Active pay period for today (calendar-accurate for bi-monthly). */
function getActivePayPeriod(payrollType, date = new Date(), payDays = {}) {
    const y = date.getFullYear();
    const m = date.getMonth();

    if (payrollType === 'bimonthly') {
        const bp = getBimonthlyPeriod(date, payDays);
        const anchor = anchorMonthForBimonthly(bp);
        const labels = bimonthlyRangeLabels(payDays);
        return {
            year: anchor.year,
            month: anchor.month,
            bimonthlyPeriod: bp.period,
            periodKey: buildPeriodKey(anchor.year, anchor.month, 'bimonthly', bp.period),
            periodLabel: bp.period === 'A' ? labels.aLabel : labels.bLabel,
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
function getNextPayPeriod(payrollType, date = new Date(), payDays = {}) {
    const today = startOfDay(date);
    const y = today.getFullYear();
    const m = today.getMonth();

    if (payrollType === 'bimonthly') {
        const { payDay1, payDay2 } = normalizePayDays(payDays);
        const labels = bimonthlyRangeLabels(payDays);
        const candidates = [];
        const add = (payDate, period, pYear, pMonth) => {
            const pd = startOfDay(payDate);
            if (pd > today) {
                const bounds = getPeriodBounds('bimonthly', pYear, pMonth, period, payDays);
                candidates.push({
                    payDate: pd,
                    period,
                    year: pYear,
                    month: pMonth,
                    periodKey: buildPeriodKey(pYear, pMonth, 'bimonthly', period),
                    periodLabel: period === 'A' ? labels.aLabel : labels.bLabel,
                    ...bounds,
                });
            }
        };

        add(new Date(y, m, clampDay(y, m, payDay1)), 'A', y, m);
        const bEndM = payDay1 === 1 ? m : (m === 11 ? 0 : m + 1);
        const bEndY = payDay1 === 1 ? y : (m === 11 ? y + 1 : y);
        add(new Date(y, m, clampDay(y, m, payDay2)), 'B', bEndY, bEndM);
        const nm = m === 11 ? 0 : m + 1;
        const ny = m === 11 ? y + 1 : y;
        add(new Date(ny, nm, clampDay(ny, nm, payDay1)), 'A', ny, nm);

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

/** Next pay period key after `periodKey` (bi-monthly alternates A→B→A). */
function nextPeriodKey(payrollType, periodKey) {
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

/**
 * Pay periods from (last claimed + 1) through calendar-active, inclusive.
 * Used when user returns after skipping one or more paychecks.
 */
function listUnclaimedPeriodKeys(payrollType, lastClaimedPeriodKey, activePeriodKey) {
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

function toCalendarDateKey(d) {
    const dt = startOfDay(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function periodMetaForDate(payrollType, lastClaimedPeriodKey, date, viewedPeriodKey, payDays = {}, options = {}) {
    const { payDay1, payDay2 } = normalizePayDays(payDays);
    const earlyClaimWindowDays = Number.isInteger(options.earlyClaimWindowDays)
        ? options.earlyClaimWindowDays
        : 3;
    const earlyClaimedForPeriodKey = options.earlyClaimedForPeriodKey || '';
    const delayedPeriodKey = options.delayedPeriodKey || '';
    const actualPayDate = options.actualPayDate || '';

    const today = startOfDay(date);
    const calendarActive = getActivePayPeriod(payrollType, date, payDays);
    const calendarNextPay = getNextPayPeriod(payrollType, date, payDays);

    const isEarlyClaimedActive = Boolean(
        calendarNextPay &&
        (lastClaimedPeriodKey === calendarNextPay.periodKey ||
            earlyClaimedForPeriodKey === calendarNextPay.periodKey)
    );

    const active = isEarlyClaimedActive
        ? {
              year: calendarNextPay.year,
              month: calendarNextPay.month,
              bimonthlyPeriod: payrollType === 'bimonthly' ? calendarNextPay.period : null,
              periodKey: calendarNextPay.periodKey,
              periodLabel: calendarNextPay.periodLabel,
              periodStart: calendarNextPay.start,
              periodEnd: calendarNextPay.end,
              payDate: calendarNextPay.payDate,
              totalDays: calendarNextPay.totalDays,
          }
        : calendarActive;

    const payDate = startOfDay(active.payDate);
    const periodEnd = startOfDay(active.periodEnd);
    const periodStart = startOfDay(active.periodStart);

    const unclaimed = !isEarlyClaimedActive && lastClaimedPeriodKey !== active.periodKey;
    const payDayReached = isEarlyClaimedActive ? true : today >= payDate;
    const isPayDay =
        !isEarlyClaimedActive &&
        (today.getTime() === payDate.getTime() ||
            (payrollType === 'bimonthly' &&
                ((active.bimonthlyPeriod === 'A' && today.getDate() === clampDay(today.getFullYear(), today.getMonth(), payDay1)) ||
                    (active.bimonthlyPeriod === 'B' && today.getDate() === clampDay(today.getFullYear(), today.getMonth(), payDay2)))) ||
            (payrollType === 'monthly' && today.getDate() === 1));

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
                          payDays,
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

    const periodEndingSoon = !isEarlyClaimedActive && activeDaysLeft <= 1 && activeDaysLeft > 0;
    const periodEnded = !isEarlyClaimedActive && today > periodEnd;
    const viewingStale =
        !!viewedPeriodKey && viewedPeriodKey !== active.periodKey;
    const viewingLastClaimed =
        !!viewedPeriodKey &&
        !!lastClaimedPeriodKey &&
        viewedPeriodKey === lastClaimedPeriodKey;

    const isDelayed = unclaimed && delayedPeriodKey === active.periodKey;
    const overdueAfterPayDay = unclaimed && payDayReached && (isDelayed || Boolean(lastClaimedPeriodKey));

    /** Claim on pay day, after period ends, or while waiting for a delayed/overdue paycheck. */
    const canClaim = unclaimed && (isPayDay || periodEnded || overdueAfterPayDay);
    const canMarkDelayed = canClaim && !isDelayed;

    const unclaimedPeriodKeys = isEarlyClaimedActive
        ? []
        : listUnclaimedPeriodKeys(
              payrollType,
              lastClaimedPeriodKey,
              active.periodKey,
          );
    const skippedPeriodsCount = unclaimedPeriodKeys.length;

    const nextPay = isEarlyClaimedActive
        ? getNextPayPeriod(payrollType, calendarNextPay.payDate, payDays)
        : calendarNextPay;

    const daysUntilNextPay = calendarNextPay
        ? Math.round((startOfDay(calendarNextPay.payDate) - today) / 86400000)
        : null;
    const canEarlyClaim = Boolean(
        !isEarlyClaimedActive &&
        !canClaim &&
        calendarNextPay &&
        daysUntilNextPay !== null &&
        daysUntilNextPay >= 1 &&
        daysUntilNextPay <= earlyClaimWindowDays
    );
    const earlyClaimTarget = canEarlyClaim
        ? {
              year: calendarNextPay.year,
              month: calendarNextPay.month,
              bimonthlyPeriod: payrollType === 'bimonthly' ? calendarNextPay.period : null,
              periodKey: calendarNextPay.periodKey,
              periodLabel: calendarNextPay.periodLabel,
              payDate: startOfDay(calendarNextPay.payDate).toISOString(),
              payDateLabel: formatPayDate(calendarNextPay.payDate),
              periodStart: startOfDay(calendarNextPay.start).toISOString(),
              periodEnd: startOfDay(calendarNextPay.end).toISOString(),
              totalDays: calendarNextPay.totalDays,
              daysEarly: daysUntilNextPay,
          }
        : null;

    let noticeType = 'caught_up';
    let noticeMessage = '';

    if (isDelayed && canClaim) {
        noticeType = 'salary_delayed';
        noticeMessage = `Salary delayed for ${active.periodLabel}. Keep recording expenses in your previous period — tap Claim as soon as your paycheck arrives.`;
    } else if (canClaim) {
        noticeType = 'claim_ready';
        if (skippedPeriodsCount > 1) {
            noticeMessage = `You missed ${skippedPeriodsCount} paychecks while away. Claim now to start ${active.periodLabel} fresh — skipped periods close without a new budget. Your dashboard stays on your last claimed period until then.`;
        } else if (viewingStale && !viewingLastClaimed) {
            noticeMessage =
                'You are viewing a past period. Claim to jump to the current pay period with a fresh budget.';
        } else if (isPayDay) {
            noticeMessage =
                'Pay day today — claim your paycheck to start this period at 0 spent. Until you claim, the dashboard keeps your last claimed period.';
        } else if (overdueAfterPayDay) {
            noticeMessage = `Pay day (${formatPayDate(payDate)}) has passed — claim when your salary arrives, or mark it as delayed.`;
        } else if (periodEnded) {
            noticeMessage =
                'This pay period has ended. Claim now to close it and start the current period fresh.';
        }
    } else if (isEarlyClaimedActive) {
        noticeType = 'caught_up';
        noticeMessage = `Claimed ${active.periodLabel} early${actualPayDate ? ` (${actualPayDate})` : ''}. Next paycheck stays on ${nextPay ? formatPayDate(nextPay.payDate) : 'schedule'}.`;
    } else if (!viewingStale && unclaimed && periodEndingSoon && nextPay) {
        noticeType = 'period_ending';
        noticeMessage = `Last day of this period — finish spending today. Claim opens tomorrow on ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}).`;
    } else if (!viewingStale && unclaimed && activeDaysLeft > 1) {
        noticeType = 'period_active';
        noticeMessage = canEarlyClaim && nextPay
            ? `Next paycheck is scheduled for ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}). Got paid early? You can claim it now.`
            : 'Claim opens on pay day or after the period ends.';
    } else if (!viewingStale && unclaimed && !payDayReached) {
        noticeType = 'awaiting_payday';
        noticeMessage = `Paycheck available on ${formatPayDate(payDate)}.`;
    } else if (!viewingStale && periodEndingSoon && nextPay) {
        noticeType = 'period_ending';
        noticeMessage = `Period ends after today. Next paycheck on ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}).`;
    } else if (!viewingStale && canEarlyClaim && nextPay) {
        noticeType = 'period_active';
        noticeMessage = `${daysUntilNextPay} days until ${formatPayDate(nextPay.payDate)} (${nextPay.periodLabel}). Already received your salary early?`;
    } else if (viewingStale && unclaimed && activeDaysLeft > 0) {
        noticeType = 'period_active';
        noticeMessage = `Current pay period (${active.periodLabel}) has ${activeDaysLeft} day${activeDaysLeft === 1 ? '' : 's'} left. You are viewing a different period on the dashboard.`;
    }

    const claimDayNumber = Math.min(
        active.totalDays,
        Math.max(1, active.totalDays - activeDaysLeft + 1),
    );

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
        /** Period the user will start after claim (always calendar-active, not viewed). */
        claimPeriodDayNumber: claimDayNumber,
        claimPeriodTotalDays: active.totalDays,
        claimPeriodDaysLeft: activeDaysLeft,
        nextPayPeriod: nextPay
            ? {
                  periodKey: nextPay.periodKey,
                  periodLabel: nextPay.periodLabel,
                  payDate: nextPay.payDate.toISOString(),
                  payDateLabel: formatPayDate(nextPay.payDate),
              }
            : null,
        canClaim,
        canEarlyClaim,
        earlyClaimTarget,
        isEarlyClaimedActive,
        isDelayed,
        canMarkDelayed,
        actualPayDate,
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
        skippedPeriodsCount,
        unclaimedPeriodKeys,
    };
}

function periodLabelFor(payrollType, year, month, bimonthlyPeriod, payDays = {}) {
    if (payrollType === 'bimonthly') {
        const labels = bimonthlyRangeLabels(payDays);
        return bimonthlyPeriod === 'A' ? labels.aLabel : labels.bLabel;
    }
    const monthName = new Date(year, month, 1).toLocaleString('en-US', { month: 'long' });
    return `${monthName} ${year}`;
}

function viewFromPeriodKey(periodKey) {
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

module.exports = {
    buildPeriodKey,
    getActivePayPeriod,
    getPeriodBounds,
    getNextPayPeriod,
    nextPeriodKey,
    listUnclaimedPeriodKeys,
    periodMetaForDate,
    periodLabelFor,
    bimonthlyRangeLabels,
    normalizePayDays,
    parsePeriodKey,
    viewFromPeriodKey,
    parseCalendarDateKey,
    resolveTodayDate,
    toCalendarDateKey,
};
