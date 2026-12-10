import { APP_LOGO } from "@shared/constants/branding";
import ClaimSalaryButton from "../ClaimSalaryButton";
import { GoalsHeaderToggle } from "../GoalsView";
import { todayISO } from "../../utils/formatters";

export function MobileSubpageBar({
  activeView,
  setActiveView,
  t,
  playGoalId,
  setPlayGoalId,
  expenses,
  onOpenTodayHistory,
}) {
  if (activeView === "dashboard") return null;

  const title =
    activeView === "bank"
      ? t("subBank")
      : activeView === "expenses"
        ? t("subExpenses")
        : activeView === "goals"
          ? t("subGoals")
          : activeView === "history"
            ? t("subHistory")
            : activeView === "formula"
              ? t("subFormula")
              : activeView === "balance"
                ? t("subBalance")
                : activeView === "analytics"
                  ? t("subAnalytics")
                  : activeView === "profile"
                    ? t("subProfile")
                    : t("subExchange");

  const todayCount =
    activeView === "expenses"
      ? expenses.filter((e) => String(e.date || "").slice(0, 10) === todayISO()).length
      : 0;

  return (
    <div className="mobile-subpage-bar">
      <button
        type="button"
        className="mobile-subpage-back"
        onClick={() => setActiveView("dashboard")}
      >
        <span>‹</span>
        <span>{t("home")}</span>
      </button>
      <span className="mobile-subpage-title">{title}</span>
      {activeView === "goals" && (
        <GoalsHeaderToggle
          playGoalId={playGoalId}
          onChangePlayGoal={setPlayGoalId}
        />
      )}
      {activeView === "expenses" && (
        <button
          type="button"
          className="addexp-today-btn"
          style={{ marginLeft: "auto" }}
          onClick={onOpenTodayHistory}
          title={t("todayHistory")}
          aria-label={t("todayHistory")}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15.5 14" />
          </svg>
          {todayCount > 0 && (
            <span className="addexp-today-badge">
              {todayCount > 9 ? "9+" : todayCount}
            </span>
          )}
        </button>
      )}
    </div>
  );
}

export function DesktopDashboardHeader({
  qrUnreadCount,
  onOpenQrHistory,
  onOpenMyQr,
  loading,
  salary,
  payrollType,
  budgetYear,
  budgetMonth,
  budgetBimonthly,
  push,
  onClaimed,
}) {
  return (
    <div className="header header--dashboard-desktop">
      <div className="header-inner">
        <div className="header-brand">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <img src={APP_LOGO} alt="" className="header-logo" />
            <h1 className="header-title">My Finance Manager</h1>
          </div>
          <p className="header-subtitle">
            Track your spending using the 50/30/20 budget rule — Needs · Wants ·
            Savings &amp; Debt
          </p>
        </div>
        <div className="header-controls">
          <button
            type="button"
            className="aba-icon-btn aba-qr-trigger-btn aba-qr-hist-btn"
            onClick={onOpenQrHistory}
            title="QR Transfer History"
            aria-label="QR Transfer History"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
              <path d="M12 7v5l3 2" />
            </svg>
            {qrUnreadCount > 0 && (
              <span className="aba-qr-unread-badge">
                {qrUnreadCount > 9 ? "9+" : qrUnreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            className="aba-icon-btn aba-qr-trigger-btn"
            onClick={onOpenMyQr}
            title="My QR Code"
            aria-label="Open My QR Code"
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="3" y="3" width="7" height="7" rx="1" />
              <rect x="14" y="3" width="7" height="7" rx="1" />
              <rect x="3" y="14" width="7" height="7" rx="1" />
              <path d="M14 14h3v3h-3zM20 14v3M14 20h6v-3" />
            </svg>
          </button>
          {!loading && salary > 0 && (
            <ClaimSalaryButton
              payrollType={payrollType}
              viewYear={budgetYear}
              viewMonth={budgetMonth}
              viewBimonthlyPeriod={budgetBimonthly}
              push={push}
              onClaimed={onClaimed}
            />
          )}
        </div>
      </div>
    </div>
  );
}
