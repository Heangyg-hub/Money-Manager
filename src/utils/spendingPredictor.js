/**
 * Forecast recurring spending from past expenses (by description habit).
 * Horizon follows payroll: ~15 days (bi-monthly) or full month (monthly).
 */

function parseExpenseDate(dateStr) {
  return new Date(dateStr + 'T00:00:00');
}

function daysBetween(a, b) {
  const ms = Math.abs(startOfDay(b) - startOfDay(a));
  return Math.max(1, Math.round(ms / 86400000));
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export function normalizeDescription(desc) {
  return (desc || '').trim().replace(/\s+/g, ' ');
}

/** How many days to analyze habits (at least one full prior period). */
export function defaultLookbackDays(forecastDays, payrollType) {
  if (payrollType === 'bimonthly') {
    return Math.max(forecastDays * 2, 30);
  }
  return Math.max(forecastDays, 45);
}

export function forecastHorizonLabel(forecastDays, isBimonthly, periodLabel) {
  if (isBimonthly && periodLabel) {
    return `next ${forecastDays} days (${periodLabel})`;
  }
  if (isBimonthly) {
    return `next ${forecastDays} days (this paycheck)`;
  }
  return `next ${forecastDays} days (this month)`;
}

/**
 * @param {Array} expenses - all user expenses
 * @param {object} options
 * @param {number} options.forecastDays - 15 for bi-monthly period, ~28-31 for monthly
 * @param {string} options.payrollType - 'bimonthly' | 'monthly'
 * @param {number} [options.lookbackDays]
 * @param {number} [options.minOccurrences=2]
 */
export function buildSpendingPredictions(expenses, options = {}) {
  const {
    forecastDays = 15,
    payrollType = 'monthly',
    lookbackDays = defaultLookbackDays(forecastDays, payrollType),
    minOccurrences = 2,
  } = options;

  const today = new Date();
  const cutoff = new Date(today);
  cutoff.setDate(cutoff.getDate() - lookbackDays);

  const recent = (expenses || []).filter((e) => {
    const d = parseExpenseDate(e.date);
    return d >= cutoff && d <= today && Number(e.amount) > 0;
  });

  const groups = new Map();

  for (const e of recent) {
    const key = normalizeDescription(e.desc);
    if (!key) continue;
    if (!groups.has(key)) {
      groups.set(key, {
        description: key,
        category: e.category,
        categoryLabel: e.categoryLabel || e.category,
        categoryIcon: e.categoryIcon || '💸',
        type: e.type || 'needs',
        amounts: [],
        dates: [],
      });
    }
    const g = groups.get(key);
    g.amounts.push(Number(e.amount));
    g.dates.push(e.date);
  }

  const lookbackSpan = Math.max(
    1,
    Math.min(
      lookbackDays,
      recent.length
        ? daysBetween(
            parseExpenseDate(
              recent.reduce((min, e) => (e.date < min ? e.date : min), recent[0].date),
            ),
            today,
          )
        : lookbackDays,
    ),
  );

  const habits = [];

  for (const g of groups.values()) {
    if (g.amounts.length < minOccurrences) continue;

    const count = g.amounts.length;
    const total = g.amounts.reduce((s, n) => s + n, 0);
    const avgAmount = total / count;
    const timesPerDay = count / lookbackSpan;
    const forecastTimes = timesPerDay * forecastDays;
    const forecastAmount = forecastTimes * avgAmount;

    habits.push({
      description: g.description,
      category: g.category,
      categoryLabel: g.categoryLabel,
      categoryIcon: g.categoryIcon,
      type: g.type,
      occurrences: count,
      lookbackDays: lookbackSpan,
      avgAmount,
      totalSpent: total,
      timesPerDay,
      forecastTimes: Math.round(forecastTimes * 10) / 10,
      forecastAmount,
    });
  }

  habits.sort((a, b) => b.forecastAmount - a.forecastAmount);

  const byType = { needs: 0, wants: 0, savings: 0 };
  for (const h of habits) {
    byType[h.type] = (byType[h.type] || 0) + h.forecastAmount;
  }

  return {
    habits,
    forecastDays,
    lookbackDays: lookbackSpan,
    totalForecast: habits.reduce((s, h) => s + h.forecastAmount, 0),
    byType,
    expenseCountInLookback: recent.length,
  };
}
