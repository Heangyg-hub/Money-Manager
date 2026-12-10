import ProfileAvatar from "@shared/components/ProfileAvatar";
import ClaimSalaryButton from "../ClaimSalaryButton";
import XmasLightsParade from "../XmasLightsParade";
import { XmasCardSnowCap } from "../Snowfall";
import NagaHeroEmblem from "../NagaHeroEmblem";
import {
  AddExpenseIcon,
  AccountsIcon,
  GoalsIcon,
  MefRateIcon,
  RulePieIcon,
  HistoryIcon,
  XmasAddExpenseIcon,
  XmasAccountsIcon,
  XmasGoalsIcon,
  XmasMefRateIcon,
  XmasRulePieIcon,
  XmasHistoryIcon,
  NagaAddExpenseIcon,
  NagaAccountsIcon,
  NagaGoalsIcon,
  NagaMefRateIcon,
  NagaRulePieIcon,
  NagaHistoryIcon,
  ServiceTile,
} from "../ServiceIcons";
import { fmtAmount, fmtKHR } from "../../utils/formatters";

export default function MobileHomeView({
  user,
  theme,
  t,
  periodInfo,
  activeCalendarPeriod,
  hideSalary,
  setHideSalary,
  loading,
  dashboardDataReady,
  salary,
  salaryInfo,
  symbol,
  dashboardRemaining,
  effectiveKhrRate,
  totalSpent,
  dailyBudget,
  budgetYear,
  budgetMonth,
  budgetBimonthly,
  push,
  onClaimed,
  onOpenMyQr,
  setActiveView,
}) {
  const quickServices = [
    {
      view: "expenses",
      label: t("svcAddExpense"),
      Icon: AddExpenseIcon,
      XmasIcon: XmasAddExpenseIcon,
      NagaIcon: NagaAddExpenseIcon,
    },
    {
      view: "bank",
      label: t("svcAccounts"),
      Icon: AccountsIcon,
      XmasIcon: XmasAccountsIcon,
      NagaIcon: NagaAccountsIcon,
    },
    {
      view: "goals",
      label: t("svcGoals"),
      Icon: GoalsIcon,
      XmasIcon: XmasGoalsIcon,
      NagaIcon: NagaGoalsIcon,
    },
    {
      view: "exchange",
      label: t("svcMefRate"),
      Icon: MefRateIcon,
      XmasIcon: XmasMefRateIcon,
      NagaIcon: NagaMefRateIcon,
    },
    {
      view: "formula",
      label: t("svcRule"),
      Icon: RulePieIcon,
      XmasIcon: XmasRulePieIcon,
      NagaIcon: NagaRulePieIcon,
    },
    {
      view: "history",
      label: t("svcHistory"),
      Icon: HistoryIcon,
      XmasIcon: XmasHistoryIcon,
      NagaIcon: NagaHistoryIcon,
    },
  ];

  return (
    <div className="aba-mobile-home">
      <div className="aba-mobile-topbar">
        <button
          type="button"
          className="aba-mobile-user"
          onClick={() => setActiveView("profile")}
          title="Open Profile & Settings"
        >
          <span className="aba-mobile-avatar-wrap">
            <ProfileAvatar
              avatarUrl={user?.avatarUrl}
              name={user?.displayName || user?.username || "User"}
              role={user?.role}
            />
            {theme === "christmas" && (
              <svg viewBox="0 0 28 24" className="xmas-santa-hat" aria-hidden="true">
                <path d="M4 19 C7 7 18 3 23 11 L20 19 Z" fill="#dc2626" />
                <rect x="2" y="17" width="20" height="5" rx="2.5" fill="#f8fafc" />
                <circle cx="24" cy="11" r="3" fill="#f8fafc" />
              </svg>
            )}
          </span>
          <div className="aba-mobile-greeting">
            <div className="aba-mobile-hello">
              {t("hello")}, {user?.displayName || user?.username || "User"}!
            </div>
            <div className="aba-mobile-period">
              {periodInfo?.label ||
                `${new Date(activeCalendarPeriod.year, activeCalendarPeriod.month).toLocaleString("en-US", { month: "short", year: "numeric" })}`}
            </div>
          </div>
        </button>
        <div className="aba-mobile-top-actions">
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
          <button
            type="button"
            className="aba-icon-btn"
            onClick={() => setHideSalary((h) => !h)}
            title={hideSalary ? "Show Balance" : "Hide Balance"}
            aria-label={hideSalary ? "Show Balance" : "Hide Balance"}
          >
            {hideSalary ? "🙈" : "👁️"}
          </button>
          {!loading && salary > 0 && (
            <ClaimSalaryButton
              payrollType={salaryInfo.payrollType}
              viewYear={budgetYear}
              viewMonth={budgetMonth}
              viewBimonthlyPeriod={budgetBimonthly}
              push={push}
              onClaimed={onClaimed}
            />
          )}
        </div>
      </div>

      <XmasLightsParade />

      <div
        className="aba-hero-card aba-hero-card--clickable"
        role="button"
        tabIndex={0}
        onClick={() => setActiveView("balance")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setActiveView("balance");
          }
        }}
      >
        {theme === "christmas" && <XmasCardSnowCap />}
        {theme === "naga" && <NagaHeroEmblem />}
        <div className="aba-hero-top">
          <span className="aba-hero-label">{t("availableBalance")}</span>
          <span className="aba-hero-badge">
            {salaryInfo.currency || "USD"} ›
          </span>
        </div>
        {loading || !dashboardDataReady ? (
          <div className="aba-hero-amount">…</div>
        ) : salary > 0 ? (
          <>
            <div className="aba-hero-amount">
              {hideSalary ? "••••••" : fmtAmount(dashboardRemaining, symbol)}
            </div>
            <div className="aba-hero-khr">
              {hideSalary
                ? "•••• ៛"
                : salaryInfo.currency === "KHR"
                  ? `${(dashboardRemaining / (effectiveKhrRate || 4000)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
                  : fmtKHR(dashboardRemaining, effectiveKhrRate)}
            </div>
          </>
        ) : (
          <button
            type="button"
            className="aba-hero-empty"
            onClick={(e) => {
              e.stopPropagation();
              setActiveView("profile");
            }}
          >
            {t("tapSetSalary")}
          </button>
        )}

        <div className="aba-hero-metrics">
          <div className="aba-hero-metric">
            <span className="aba-hero-metric-lbl">{t("salary")}</span>
            <span className="aba-hero-metric-val">
              {hideSalary ? "••••" : fmtAmount(salary, symbol)}
            </span>
          </div>
          <div className="aba-hero-metric">
            <span className="aba-hero-metric-lbl">{t("spent")}</span>
            <span className="aba-hero-metric-val">
              {fmtAmount(totalSpent, symbol)}
            </span>
          </div>
          <div className="aba-hero-metric">
            <span className="aba-hero-metric-lbl">{t("daily")}</span>
            <span className="aba-hero-metric-val">
              {hideSalary ? "••••" : fmtAmount(dailyBudget, symbol)}
            </span>
          </div>
        </div>
      </div>

      <div className="aba-services-grid" aria-label="Quick Services">
        {quickServices.map(({ view, label, Icon, XmasIcon, NagaIcon }) => (
          <ServiceTile
            key={view}
            label={label}
            Icon={Icon}
            XmasIcon={XmasIcon}
            NagaIcon={NagaIcon}
            onClick={() => setActiveView(view)}
          />
        ))}
      </div>
    </div>
  );
}
