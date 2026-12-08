const PHNOM_PENH_TZ = 'Asia/Phnom_Penh';
const MILESTONES = [25, 50, 75, 100];

/**
 * Returns YYYY-MM-DD in Asia/Phnom_Penh timezone.
 */
function getPhnomPenhDateString(date = new Date()) {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: PHNOM_PENH_TZ,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(date);
}

/**
 * Given a YYYY-MM-DD string, returns the previous calendar day YYYY-MM-DD.
 */
function getPreviousDayString(dayStr) {
    const [y, m, d] = String(dayStr).split('-').map(Number);
    const prev = new Date(Date.UTC(y, m - 1, d - 1));
    const py = prev.getUTCFullYear();
    const pm = String(prev.getUTCMonth() + 1).padStart(2, '0');
    const pd = String(prev.getUTCDate()).padStart(2, '0');
    return `${py}-${pm}-${pd}`;
}

/**
 * Parses a YYYY-MM-DD (or ISO) string into UTC midnight ms for calendar-day diff.
 */
function parseDateOnlyUtcMs(dateStr) {
    if (!dateStr) return null;
    const match = String(dateStr).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) {
        const parsed = new Date(dateStr);
        if (Number.isNaN(parsed.getTime())) return null;
        return Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
    }
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/**
 * Computes derived display & savings metrics for a goal.
 */
function computeGoalMetrics(goal, now = new Date()) {
    const rawSaved = goal.savedAmount ?? goal.currentAmount ?? 0;
    const savedAmount = Math.round(Number(rawSaved) * 100) / 100;
    const targetAmount = Number(goal.targetAmount || 0);
    const displaySaved = targetAmount > 0 ? Math.min(savedAmount, targetAmount) : savedAmount;
    const progressPct = targetAmount > 0 ? Math.min(100, (savedAmount / targetAmount) * 100) : 0;
    const remaining = Math.max(0, Math.round((targetAmount - savedAmount) * 100) / 100);

    let daysLeft = null;
    let perDay = null;
    let perWeek = null;

    if (goal.targetDate) {
        const todayStr = getPhnomPenhDateString(now);
        const todayMs = parseDateOnlyUtcMs(todayStr);
        const targetMs = parseDateOnlyUtcMs(goal.targetDate);
        if (todayMs !== null && targetMs !== null) {
            daysLeft = Math.max(1, Math.ceil((targetMs - todayMs) / 86400000));
            perDay = remaining / daysLeft;
            perWeek = perDay * 7;
        }
    }

    return {
        savedAmount,
        displaySaved,
        progressPct,
        remaining,
        daysLeft,
        perDay,
        perWeek
    };
}

/**
 * Computes streak, points, milestones, and status updates when placing a deposit coin.
 */
function computePlacementUpdate(goal, amount, now = new Date()) {
    const prevSaved = Number(goal.savedAmount ?? goal.currentAmount ?? 0);
    const newSaved = Math.round((prevSaved + Number(amount)) * 100) / 100;
    const targetAmount = Number(goal.targetAmount || 0);
    const progressPct = targetAmount > 0 ? Math.min(100, (newSaved / targetAmount) * 100) : 0;

    const today = getPhnomPenhDateString(now);
    const yesterday = getPreviousDayString(today);
    const prevStreak = goal.streak || { current: 0, best: 0, lastPlacedDay: null };

    let nextCurrent;
    if (prevStreak.lastPlacedDay === today) {
        nextCurrent = prevStreak.current > 0 ? prevStreak.current : 1;
    } else if (prevStreak.lastPlacedDay === yesterday) {
        nextCurrent = (prevStreak.current || 0) + 1;
    } else {
        nextCurrent = 1;
    }

    const nextBest = Math.max(prevStreak.best || 0, nextCurrent);
    const nextStreak = {
        current: nextCurrent,
        best: nextBest,
        lastPlacedDay: today
    };

    const basePoints = Math.round(Number(amount) * 10);
    const streakBonus = Math.min(50, 5 * nextStreak.current);
    const pointsAwarded = basePoints + streakBonus;

    const existing = Array.isArray(goal.milestonesReached) ? goal.milestonesReached : [];
    const newlyCrossed = MILESTONES.filter((m) => progressPct >= m && !existing.includes(m));
    const milestoneHit = newlyCrossed.length > 0 ? Math.max(...newlyCrossed) : null;

    const status = progressPct >= 100 ? 'completed' : (goal.status || 'active');

    return {
        newSaved,
        nextStreak,
        basePoints,
        streakBonus,
        pointsAwarded,
        newlyCrossed,
        milestoneHit,
        status,
        progressPct
    };
}

module.exports = {
    PHNOM_PENH_TZ,
    MILESTONES,
    getPhnomPenhDateString,
    getPreviousDayString,
    computeGoalMetrics,
    computePlacementUpdate
};
