import SalarySetup from "../SalarySetup";
import { fmtAmount } from "../../utils/formatters";

export function SidebarBudgetSettings({
  activeCalendarPeriod,
  isBimonthly,
  periodLockedUntilClaim,
  bimonthlyLabels,
  salaryInfo,
  effectiveKhrRate,
  hideSalary,
  setHideSalary,
  setYear,
  setMonth,
  onSaveSalary,
}) {
  return (
    <div className="profile-budget-settings">
      <div className="header-period-row">
        <div className="budget-input-group">
          <label className="budget-input-label">Period Date</label>
          <input
            type="month"
            className="select-input"
            value={`${activeCalendarPeriod.year}-${String(activeCalendarPeriod.month + 1).padStart(2, "0")}`}
            disabled={isBimonthly || periodLockedUntilClaim}
            readOnly={isBimonthly}
            title={
              isBimonthly
                ? "Period date is set automatically from your pay schedule"
                : periodLockedUntilClaim
                  ? "Claim your paycheck to open the new pay period"
                  : undefined
            }
            onChange={(e) => {
              if (isBimonthly || periodLockedUntilClaim) return;
              const [y, m] = e.target.value.split("-");
              if (y && m) {
                setYear(Number(y));
                setMonth(Number(m) - 1);
              }
            }}
            style={{
              paddingRight: 12,
              backgroundImage: "none",
              cursor:
                isBimonthly || periodLockedUntilClaim
                  ? "not-allowed"
                  : undefined,
              opacity: isBimonthly || periodLockedUntilClaim ? 0.8 : 1,
            }}
          />
        </div>
        {isBimonthly && (
          <div className="budget-input-group">
            <label className="budget-input-label">Period (Auto)</label>
            <select
              className="select-input"
              value={activeCalendarPeriod.bimonthlyPeriod}
              disabled
              style={{ cursor: "not-allowed", opacity: 0.8 }}
            >
              <option value="A">{bimonthlyLabels.aRange}</option>
              <option value="B">{bimonthlyLabels.bRange}</option>
            </select>
          </div>
        )}
      </div>
      <div className="budget-input-group">
        <label className="budget-input-label">Salary</label>
        <div className="salary-control-row">
          <SalarySetup
            salary={salaryInfo.salary}
            currency={salaryInfo.currency}
            payrollType={salaryInfo.payrollType}
            payDay1={salaryInfo.payDay1}
            payDay2={salaryInfo.payDay2}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveKhrRate}
            onSave={onSaveSalary}
            hideSalary={hideSalary}
          />
          <button
            type="button"
            className="hide-salary-toggle"
            onClick={() => setHideSalary(!hideSalary)}
            title={hideSalary ? "Show Salary" : "Hide Salary"}
          >
            {hideSalary ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MobileProfileBudgetSettings({
  activeCalendarPeriod,
  isBimonthly,
  periodLockedUntilClaim,
  salary,
  symbol,
  salaryInfo,
  effectiveKhrRate,
  hideSalary,
  setHideSalary,
  setYear,
  setMonth,
  onSaveSalary,
}) {
  return (
    <>
      <div className="profile-list-row profile-list-row--static">
        <span className="profile-list-row-left">Period</span>
        <div className="profile-period-stepper">
          <button
            type="button"
            className="profile-stepper-btn"
            disabled={isBimonthly || periodLockedUntilClaim}
            onClick={() => {
              if (isBimonthly || periodLockedUntilClaim) return;
              const prev = new Date(
                activeCalendarPeriod.year,
                activeCalendarPeriod.month - 1,
                1,
              );
              setYear(prev.getFullYear());
              setMonth(prev.getMonth());
            }}
            aria-label="Previous month"
          >
            ‹
          </button>
          <span className="profile-stepper-val">
            {new Date(
              activeCalendarPeriod.year,
              activeCalendarPeriod.month,
            ).toLocaleString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </span>
          <button
            type="button"
            className="profile-stepper-btn"
            disabled={isBimonthly || periodLockedUntilClaim}
            onClick={() => {
              if (isBimonthly || periodLockedUntilClaim) return;
              const next = new Date(
                activeCalendarPeriod.year,
                activeCalendarPeriod.month + 1,
                1,
              );
              setYear(next.getFullYear());
              setMonth(next.getMonth());
            }}
            aria-label="Next month"
          >
            ›
          </button>
        </div>
      </div>

      <div className="profile-list-row profile-list-row--static">
        <div className="profile-salary-info">
          <span className="profile-salary-sub">Monthly salary</span>
          <span className="profile-salary-val">
            {salary > 0
              ? hideSalary
                ? "••••••"
                : fmtAmount(salary, symbol)
              : "Not set"}
          </span>
        </div>
        <div className="profile-salary-actions">
          <button
            type="button"
            className="profile-stepper-btn"
            onClick={() => setHideSalary((h) => !h)}
            title={hideSalary ? "Show Salary" : "Hide Salary"}
            aria-label={hideSalary ? "Show Salary" : "Hide Salary"}
          >
            {hideSalary ? "🙈" : "👁️"}
          </button>
          <SalarySetup
            iconOnly
            salary={salaryInfo.salary}
            currency={salaryInfo.currency}
            payrollType={salaryInfo.payrollType}
            payDay1={salaryInfo.payDay1}
            payDay2={salaryInfo.payDay2}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveKhrRate}
            onSave={onSaveSalary}
            hideSalary={hideSalary}
          />
        </div>
      </div>

      <div className="profile-list-row profile-list-row--static">
        <span className="profile-list-row-left">Currency</span>
        <span className="profile-list-row-right">
          <span className="profile-list-val">{salaryInfo.currency || "USD"}</span>
        </span>
      </div>
    </>
  );
}
