const THEME_CATALOG = {
    classic: {
        id: 'classic',
        name: 'Classic',
        emoji: '🐷',
        unlock: { type: 'free' },
    },
    santa: {
        id: 'santa',
        name: 'Santa',
        emoji: '🎅',
        unlock: { type: 'streak', days: 7 },
        season: 'dec',
    },
    globe: {
        id: 'globe',
        name: 'Snow Globe',
        emoji: '❄️',
        unlock: { type: 'points', cost: 500 },
    },
    deer: {
        id: 'deer',
        name: 'Reindeer',
        emoji: '🦌',
        unlock: { type: 'progress', pct: 50 },
    },
};

const GOAL_COMPLETION_BONUS_POINTS = 200;

function isValidThemeId(themeId) {
    return typeof themeId === 'string' && Object.prototype.hasOwnProperty.call(THEME_CATALOG, themeId);
}

function isThemeInSeason(theme, now = new Date()) {
    if (!theme || !theme.season) return true;
    if (theme.season === 'dec') return now.getMonth() === 11;
    return true;
}

function getEffectiveUnlockedSet(userUnlockedThemes = []) {
    const set = new Set(['classic']);
    if (Array.isArray(userUnlockedThemes)) {
        for (const id of userUnlockedThemes) {
            if (isValidThemeId(id)) set.add(id);
        }
    }
    return set;
}

/**
 * Evaluates automatic theme unlocks when a coin is placed into a goal.
 * - streak >= 7 OR goal reaches 100% completion -> unlocks "santa"
 * - progressPct >= 50 -> unlocks "deer"
 */
function evaluateAutoUnlocks({ currentUnlocked = [], streakDays = 0, progressPct = 0, goalCompleted = false }) {
    const owned = getEffectiveUnlockedSet(currentUnlocked);
    const newlyUnlocked = [];

    for (const theme of Object.values(THEME_CATALOG)) {
        if (owned.has(theme.id)) continue;
        const u = theme.unlock;
        if (u.type === 'streak' && (streakDays >= u.days || goalCompleted)) {
            newlyUnlocked.push(theme.id);
            owned.add(theme.id);
        } else if (u.type === 'progress' && progressPct >= u.pct) {
            newlyUnlocked.push(theme.id);
            owned.add(theme.id);
        }
    }

    return newlyUnlocked;
}

/**
 * Validates whether a user can unlock a theme by spending points.
 */
function evaluatePointsUnlock({ themeId, currentUnlocked = [], userPoints = 0 }) {
    if (!isValidThemeId(themeId)) {
        return { ok: false, status: 404, message: 'Theme not found' };
    }
    const theme = THEME_CATALOG[themeId];
    const owned = getEffectiveUnlockedSet(currentUnlocked);

    if (owned.has(themeId)) {
        return { ok: true, alreadyUnlocked: true, cost: 0, remainingPoints: userPoints };
    }

    if (theme.unlock.type !== 'points') {
        return {
            ok: false,
            status: 400,
            message: `${theme.name} cannot be unlocked with points`,
        };
    }

    const cost = Number(theme.unlock.cost || 0);
    if (userPoints < cost) {
        return {
            ok: false,
            status: 400,
            message: `Need ${cost} points to unlock ${theme.name} (you have ${userPoints})`,
        };
    }

    return {
        ok: true,
        alreadyUnlocked: false,
        cost,
        remainingPoints: userPoints - cost,
    };
}

/**
 * Validates whether a user can assign a themeId to a goal.
 */
function validateGoalThemeSelection({ themeId, currentUnlocked = [] }) {
    if (!isValidThemeId(themeId)) {
        return { ok: false, status: 400, message: 'Invalid themeId' };
    }
    const owned = getEffectiveUnlockedSet(currentUnlocked);
    if (!owned.has(themeId)) {
        return { ok: false, status: 403, message: 'Theme is locked' };
    }
    return { ok: true };
}

function buildThemesCatalogResponse({ userUnlocked = [], userPoints = 0, userStreak = 0, now = new Date() }) {
    const owned = getEffectiveUnlockedSet(userUnlocked);
    const themes = Object.values(THEME_CATALOG).map((theme) => ({
        id: theme.id,
        name: theme.name,
        emoji: theme.emoji,
        unlock: theme.unlock,
        season: theme.season || null,
        inSeason: isThemeInSeason(theme, now),
        unlocked: owned.has(theme.id),
    }));

    return {
        themes,
        unlockedThemes: Array.from(owned),
        points: Math.max(0, Number(userPoints || 0)),
        streak: Math.max(0, Number(userStreak || 0)),
    };
}

module.exports = {
    THEME_CATALOG,
    GOAL_COMPLETION_BONUS_POINTS,
    isValidThemeId,
    isThemeInSeason,
    getEffectiveUnlockedSet,
    evaluateAutoUnlocks,
    evaluatePointsUnlock,
    validateGoalThemeSelection,
    buildThemesCatalogResponse,
};
