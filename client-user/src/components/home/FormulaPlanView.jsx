import { FormulaPlanSkeleton } from "../DataSkeletons";
import { PaycheckPlanPanel } from "../BudgetWidgets";

export default function FormulaPlanView({
  loading,
  salary,
  symbol,
  totalPeriodDays,
  isBimonthly,
  periodInfo,
  showKHR,
  khrRate,
}) {
  return (
    <div className="dashboard-view">
      <div className="header">
        <div className="header-inner">
          <div className="header-brand">
            <h1 className="header-title">🧮 Formula Plan</h1>
            <p className="header-subtitle">
              50/30/20 budget plus habit forecasts for your pay period (
              {isBimonthly ? "~15 days per paycheck" : "full month"})
            </p>
          </div>
        </div>
      </div>

      <div style={{ padding: "0 24px" }}>
        {loading ? (
          <FormulaPlanSkeleton />
        ) : salary > 0 ? (
          <PaycheckPlanPanel
            salary={salary}
            symbol={symbol}
            totalPeriodDays={totalPeriodDays}
            isBimonthly={isBimonthly}
            periodInfo={periodInfo}
            showKHR={showKHR}
            khrRate={khrRate}
          />
        ) : (
          <div className="empty-state" style={{ marginTop: "40px" }}>
            <div className="empty-state-icon">💼</div>
            <div className="empty-state-title">No Salary Configured</div>
            <div className="empty-state-sub">
              Please set your salary in the Dashboard to view your Formula Plan.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
