import { useMemo } from 'react';
import {
  buildSpendingPredictions,
  forecastHorizonLabel,
} from '../utils/spendingPredictor';

function fmt(v, symbol) {
  return `${Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${symbol}`;
}

export default function SpendingPredictions({
  expenses,
  symbol = '$',
  forecastDays = 15,
  isBimonthly = false,
  payrollType = 'monthly',
  periodLabel = '',
  periodBudget = 0,
  showKHR = false,
  khrRate = 0,
}) {
  const prediction = useMemo(
    () =>
      buildSpendingPredictions(expenses, {
        forecastDays,
        payrollType: isBimonthly ? 'bimonthly' : payrollType,
      }),
    [expenses, forecastDays, isBimonthly, payrollType],
  );

  const horizon = forecastHorizonLabel(forecastDays, isBimonthly, periodLabel);
  const { habits, totalForecast, byType, lookbackDays, expenseCountInLookback } =
    prediction;

  if (!expenses?.length) {
    return (
      <div className="spending-predict-panel">
        <div className="spending-predict-empty">
          Add expenses to see habit predictions (e.g. breakfast, coffee).
        </div>
      </div>
    );
  }

  if (habits.length === 0) {
    return (
      <div className="spending-predict-panel">
        <p className="spending-predict-sub">
          Based on last {lookbackDays} days · {expenseCountInLookback} transactions
        </p>
        <div className="spending-predict-empty">
          No repeating habits yet. Log the same item twice (e.g. breakfast) to get a
          forecast for {horizon}.
        </div>
      </div>
    );
  }

  const pctOfBudget =
    periodBudget > 0 ? Math.min(100, (totalForecast / periodBudget) * 100) : null;

  return (
    <div className="spending-predict-panel">
      <div className="spending-predict-header">
        <div>
          <h3 className="spending-predict-title">🔮 Spending habits forecast</h3>
          <p className="spending-predict-sub">
            From your history (last {lookbackDays} days, {expenseCountInLookback}{' '}
            transactions) · projected for <strong>{horizon}</strong>
          </p>
        </div>
        <div className="spending-predict-total-box">
          <span className="spending-predict-total-label">Estimated recurring</span>
          <span className="spending-predict-total-value">{fmt(totalForecast, symbol)}</span>
          {showKHR && khrRate > 0 && (
            <span className="spending-predict-total-khr">
              ≈ {Math.round(totalForecast * khrRate).toLocaleString()} ៛
            </span>
          )}
          {pctOfBudget != null && (
            <span className="spending-predict-total-pct">
              ~{pctOfBudget.toFixed(0)}% of period budget
            </span>
          )}
        </div>
      </div>

      <div className="spending-predict-buckets">
        <div className="spending-predict-bucket needs">
          <span>Needs</span>
          <strong>{fmt(byType.needs || 0, symbol)}</strong>
        </div>
        <div className="spending-predict-bucket wants">
          <span>Wants</span>
          <strong>{fmt(byType.wants || 0, symbol)}</strong>
        </div>
        <div className="spending-predict-bucket savings">
          <span>Savings & debt</span>
          <strong>{fmt(byType.savings || 0, symbol)}</strong>
        </div>
      </div>

      <div className="spending-predict-table-wrap">
        <table className="spending-predict-table">
          <thead>
            <tr>
              <th>Habit</th>
              <th>Avg / time</th>
              <th>Past pattern</th>
              <th>Forecast ({forecastDays}d)</th>
            </tr>
          </thead>
          <tbody>
            {habits.slice(0, 12).map((h) => (
              <tr key={h.description}>
                <td>
                  <span className="spending-predict-habit-icon">{h.categoryIcon}</span>
                  <span className="spending-predict-habit-name">{h.description}</span>
                  <span className={`spending-predict-type spending-predict-type--${h.type}`}>
                    {h.categoryLabel}
                  </span>
                </td>
                <td>{fmt(h.avgAmount, symbol)}</td>
                <td>
                  {h.occurrences}× in {h.lookbackDays}d
                  <span className="spending-predict-muted">
                    {' '}
                    (~{h.timesPerDay < 0.1 ? '<0.1' : h.timesPerDay.toFixed(1)}/day)
                  </span>
                </td>
                <td className="spending-predict-forecast-cell">
                  <strong>{fmt(h.forecastAmount, symbol)}</strong>
                  <span className="spending-predict-muted">
                    ~{h.forecastTimes}×
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="spending-predict-footnote">
        Formula: (times in lookback ÷ lookback days) × {forecastDays} days × average
        amount. Matches your payroll:{' '}
        {isBimonthly ? '15-day paycheck periods' : 'full calendar month'}.
      </p>
    </div>
  );
}
