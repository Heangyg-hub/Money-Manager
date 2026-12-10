import { DonutChart, WeeklyBarChart } from "../Charts";
import {
  BudgetCardSkeleton,
  ChartSkeleton,
  SummaryBarSkeleton,
} from "../DataSkeletons";
import SpendingPredictions from "../SpendingPredictions";
import { BudgetCard, SummaryBar } from "../BudgetWidgets";

export default function DashboardOverview({
  loading,
  dashboardDataReady,
  periodLockedUntilClaim,
  payrollGate,
  salary,
  dashboardRemaining,
  symbol,
  dailyBudget,
  daysLeft,
  totalPeriodDays,
  periodInfo,
  isBimonthly,
  salaryInfo,
  effectiveKhrRate,
  showBudgetCard,
  allocated,
  spent,
  totalSpent,
  periodDeposits,
  activeExpenses,
  expenses,
}) {
  return (
    <>
      {dashboardDataReady &&
        periodLockedUntilClaim &&
        payrollGate?.canClaim &&
        payrollGate?.activePeriod?.periodLabel && (
          <div
            className="payroll-gate-banner"
            role="status"
            style={{
              marginBottom: 12,
              padding: "10px 14px",
              borderRadius: 8,
              background: "rgba(251, 191, 36, 0.12)",
              border: "1px solid rgba(251, 191, 36, 0.35)",
              color: "var(--text-primary, #e8eaed)",
              fontSize: "0.9rem",
            }}
          >
            {payrollGate.isDelayed ? (
              <>
                ⏳ <strong>Salary Delayed</strong> — waiting for{" "}
                <strong>{payrollGate.activePeriod.periodLabel}</strong>. You can
                keep recording expenses in your previous period, then tap the
                bell to <strong>Claim</strong> once paid.
              </>
            ) : payrollGate.skippedPeriodsCount > 1 ? (
              <>
                You missed <strong>{payrollGate.skippedPeriodsCount}</strong>{" "}
                paychecks — tap the bell and <strong>Claim</strong> once to
                start <strong>{payrollGate.activePeriod.periodLabel}</strong>{" "}
                fresh. Until then, everything stays on your last claimed period
                (no new budget).
              </>
            ) : (
              <>
                New pay period is ready — use the bell icon and tap{" "}
                <strong>Claim</strong> to start{" "}
                <strong>{payrollGate.activePeriod.periodLabel}</strong> (or mark{" "}
                <strong>Salary Delayed</strong> if not paid yet).
              </>
            )}
          </div>
        )}

      {/* SUMMARY BAR */}
      {loading || !dashboardDataReady ? (
        <SummaryBarSkeleton />
      ) : (
        salary > 0 && (
          <SummaryBar
            totalBudget={salary}
            remaining={dashboardRemaining}
            symbol={symbol}
            dailyBudget={dailyBudget}
            daysLeft={daysLeft}
            totalPeriodDays={totalPeriodDays}
            periodLabel={periodInfo?.label}
            isBimonthly={isBimonthly}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveKhrRate}
          />
        )
      )}

      <div className="dashboard-overview-desktop">
        {/* BUDGET CARDS */}
        {(loading || !dashboardDataReady || salary > 0) && (
          <div>
            <div className="section-header-row">
              <p className="section-title" style={{ marginBottom: 0 }}>
                Budget Overview
                {!loading && isBimonthly && periodInfo && (
                  <span className="section-period-tag">{periodInfo.label}</span>
                )}
              </p>
            </div>
            <div className="budget-cards-grid">
              {loading || !dashboardDataReady ? (
                <>
                  <BudgetCardSkeleton />
                  <BudgetCardSkeleton />
                  <BudgetCardSkeleton />
                </>
              ) : (
                <>
                  {showBudgetCard("needs") && (
                    <BudgetCard
                      type="needs"
                      label="Needs"
                      icon="/image/wallet.png"
                      targetPct={50}
                      allocated={allocated.needs}
                      spent={spent.needs}
                      depositedThisPeriod={periodDeposits.needs || 0}
                      symbol={symbol}
                      showKHR={salaryInfo.showKHR}
                      khrRate={effectiveKhrRate}
                    />
                  )}
                  {showBudgetCard("wants") && (
                    <BudgetCard
                      type="wants"
                      label="Wants"
                      icon="/image/dog.png"
                      targetPct={30}
                      allocated={allocated.wants}
                      spent={spent.wants}
                      depositedThisPeriod={periodDeposits.wants || 0}
                      symbol={symbol}
                      showKHR={salaryInfo.showKHR}
                      khrRate={effectiveKhrRate}
                    />
                  )}
                  {showBudgetCard("savings") && (
                    <BudgetCard
                      type="savings"
                      label="Savings & Debt"
                      icon="/image/piggy-bank.png"
                      targetPct={20}
                      allocated={allocated.savings}
                      spent={spent.savings}
                      depositedThisPeriod={periodDeposits.savings || 0}
                      symbol={symbol}
                      showKHR={salaryInfo.showKHR}
                      khrRate={effectiveKhrRate}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* CHARTS */}
        <div>
          <p className="section-title">
            Analytics
            {!loading && periodInfo && (
              <span className="section-period-tag">{periodInfo.label}</span>
            )}
          </p>
          {dashboardDataReady && periodLockedUntilClaim && (
            <p
              style={{
                margin: "0 0 12px",
                fontSize: "0.85rem",
                color: "var(--text-muted, #94a3b8)",
              }}
            >
              Showing your previous period
              {periodInfo ? ` (${periodInfo.label})` : ""} — including spending
              you already recorded. Claim your paycheck to start the new period.
              {activeExpenses.length === 0 && (
                <> No expenses found for this period in your records.</>
              )}
            </p>
          )}
          <div className="charts-grid">
            {loading || !dashboardDataReady ? (
              <>
                <ChartSkeleton />
                <ChartSkeleton />
              </>
            ) : (
              <>
                <div className="chart-card">
                  <div className="chart-card-title">Budget Breakdown</div>
                  <div className="chart-card-sub">
                    50/30/20 Rule Distribution
                  </div>
                  <DonutChart
                    needs={spent.needs}
                    wants={spent.wants}
                    savings={spent.savings}
                    total={totalSpent}
                    symbol={symbol}
                    allocated={allocated}
                  />
                </div>
                <div className="chart-card">
                  <div className="chart-card-title">Weekly Spending</div>
                  <div className="chart-card-sub">Breakdown by category</div>
                  <WeeklyBarChart
                    expenses={activeExpenses}
                    periodStart={
                      isBimonthly && periodInfo ? periodInfo.start : null
                    }
                    symbol={symbol}
                  />
                </div>
              </>
            )}
          </div>
          {dashboardDataReady && expenses.length > 0 && salary > 0 && (
            <div style={{ marginTop: 24 }}>
              <SpendingPredictions
                expenses={expenses}
                symbol={symbol}
                forecastDays={totalPeriodDays}
                isBimonthly={isBimonthly}
                payrollType={salaryInfo.payrollType}
                periodLabel={periodInfo?.label}
                periodBudget={salary}
                showKHR={salaryInfo.showKHR}
                khrRate={effectiveKhrRate}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
