import { useState, useEffect, useCallback } from "react";
import { getBimonthlyPeriod } from "../components/SalarySetup";
import Sidebar from "@shared/components/Sidebar";
import ProfileModal from "@shared/components/ProfileModal";
import SidebarStorage from "../components/SidebarStorage";
import CurrencyBankPage from "./CurrencyBankPage";
import GoalsView from "../components/GoalsView";
import AbaBalanceView from "../components/AbaBalanceView";
import { useAuth } from "@shared/context/AuthContext";
import { useTheme } from "@shared/context/ThemeContext";
import { useLanguage } from "@shared/context/LanguageContext";
import Snowfall from "../components/Snowfall";
import ExchangeRatesView from "../components/ExchangeRatesView";
import QrCodeModal from "../components/QrCodeModal";
import QrNotificationsModal from "../components/QrNotificationsModal";
import OnboardingWizard from "../components/OnboardingWizard";
import { SHAKE_ACTIONS, useShakeAction } from "../utils/useShakeAction";
import { PAY_SOUND_VOICES, usePaySound } from "../utils/usePaySound";
import { envelopeLeftover } from "../utils/expenseAffordability";
import AddExpenseView from "../components/AddExpenseView";
import { MONTHS, fmtAmount, todayISO } from "../utils/formatters";
import {
  ConfirmDialog,
  ExpenseConfirmDialog,
  ReceivedMoneyDialog,
} from "../components/HomeDialogs";
import { useHomeNavigation } from "../hooks/useHomeNavigation";
import { useExchangeRates } from "../hooks/useExchangeRates";
import { useQrNotifications } from "../hooks/useQrNotifications";
import { useBudgetPeriod } from "../hooks/useBudgetPeriod";
import { useExpenseActions } from "../hooks/useExpenseActions";
import {
  MobileSubpageBar,
  DesktopDashboardHeader,
} from "../components/home/HomeHeader";
import MobileHomeView from "../components/home/MobileHomeView";
import DashboardOverview from "../components/home/DashboardOverview";
import {
  SidebarBudgetSettings,
  MobileProfileBudgetSettings,
} from "../components/home/BudgetSettingsPanel";
import FormulaPlanView from "../components/home/FormulaPlanView";

let _notifId = 0;
function useNotifications() {
  const [notifs, setNotifs] = useState([]);
  const push = useCallback((msg, kind = "success") => {
    const id = ++_notifId;
    setNotifs((n) => [...n, { id, msg, kind }]);
    setTimeout(() => setNotifs((n) => n.filter((x) => x.id !== id)), 3000);
  }, []);
  return { notifs, push };
}

export default function HomePage() {
  const { user, logout, updateProfile, refreshUser } = useAuth();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const now = new Date();

  const [payrollGate, setPayrollGate] = useState(null);
  const [month, setMonth] = useState(() => now.getMonth());
  const [year, setYear] = useState(() => now.getFullYear());
  const [bimonthlyPeriod, setBimonthlyPeriod] = useState(
    () => getBimonthlyPeriod(now).period,
  );

  const [salaryInfo, setSalaryInfo] = useState({
    salary: 0,
    currency: "USD",
    symbol: "$",
    payrollType: "monthly",
    showKHR: false,
    customKhrRate: 0,
    customBuyRate: 0,
    customSellRate: 0,
    useCustomRate: false,
  });
  const [expenses, setExpenses] = useState([]);
  const [bankEntries, setBankEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hideSalary, setHideSalary] = useState(
    () => localStorage.getItem("hideSalary") === "true",
  );
  const [pendingVaultMoveTarget, setPendingVaultMoveTarget] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrModalMode, setQrModalMode] = useState("my-qr");
  const [goalsAddTick] = useState(0);
  const [todayHistoryTick, setTodayHistoryTick] = useState(0);

  const { activeView, setActiveView, playGoalId, setPlayGoalId } =
    useHomeNavigation();

  useEffect(() => {
    localStorage.setItem("hideSalary", hideSalary);
  }, [hideSalary]);

  const onboardingKey = `mm_onboarding_done:${user?.id || user?._id || user?.username || "anon"}`;
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    try {
      return localStorage.getItem(onboardingKey) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      setOnboardingDismissed(localStorage.getItem(onboardingKey) === "1");
    } catch {
      setOnboardingDismissed(false);
    }
  }, [onboardingKey]);

  const finishOnboarding = useCallback(() => {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem(onboardingKey, "1");
    } catch {
      // Ignore storage errors
    }
  }, [onboardingKey]);

  const { notifs, push } = useNotifications();
  const symbol = salaryInfo.symbol || "$";

  const {
    globalExchangeRate,
    setGlobalExchangeRate,
    liveRateFetchedAt,
    rateRefreshing,
    handleRefreshLiveRate,
    effectiveBuyRate,
    effectiveSellRate,
    effectiveKhrRate,
    isCustomRateActive,
    adminBanks,
  } = useExchangeRates({ salaryInfo, activeView, push });

  const triggerShakeFeature = useCallback(
    (actionId) => {
      switch (actionId) {
        case "scan":
          setQrModalMode("scan");
          setQrModalOpen(true);
          break;
        case "my-qr":
          setQrModalMode("my-qr");
          setQrModalOpen(true);
          break;
        case "add-expense":
          setActiveView("expenses");
          break;
        case "analytics":
        case "balance":
        case "bank":
        case "goals":
        case "exchange":
          setActiveView(actionId);
          break;
        default:
          break;
      }
    },
    [setActiveView],
  );

  const { shakeAction, setShakeAction, motionPermission } = useShakeAction({
    userId: user?.id || user?._id || user?.username,
    enabled: Boolean(user),
    onTrigger: triggerShakeFeature,
  });

  const {
    paySound,
    khmerVoiceAvailable,
    togglePaySound,
    togglePaySoundQr,
    setVoiceType: setPaySoundVoiceType,
    speakPaymentAlert,
    testPaySound,
  } = usePaySound({
    userId: user?.id || user?._id || user?.username,
  });

  const {
    qrHistoryOpen,
    setQrHistoryOpen,
    qrNotifData,
    receivedQueue,
    qrResponding,
    fetchQrNotifications,
    handleRespondReceivedQr,
    handleOpenQrHistory,
  } = useQrNotifications({
    user,
    symbol,
    push,
    speakPaymentAlert,
    setBankEntries,
  });

  const budget = useBudgetPeriod({
    year,
    month,
    bimonthlyPeriod,
    setYear,
    setMonth,
    setBimonthlyPeriod,
    salaryInfo,
    payrollGate,
    expenses,
    bankEntries,
    loading,
  });

  const {
    form,
    setForm,
    adding,
    pendingExpenseConfirm,
    setPendingExpenseConfirm,
    confirmDelete,
    setConfirmDelete,
    handleAdd,
    goToCurrencyBankFromConfirm,
    confirmAddExpense,
    doDelete,
  } = useExpenseActions({
    salaryInfo,
    symbol,
    adminBanks,
    isCustomRateActive,
    effectiveBuyRate,
    effectiveSellRate,
    earlyClaimInfo: budget.earlyClaimInfo,
    periodDayMaxKey: budget.periodDayMaxKey,
    budgetMonth: budget.budgetMonth,
    budgetYear: budget.budgetYear,
    isBimonthly: budget.isBimonthly,
    periodInfo: budget.periodInfo,
    payDays: budget.payDays,
    allocated: budget.allocated,
    spent: budget.spent,
    periodDeposits: budget.periodDeposits,
    walletBalances: budget.walletBalances,
    setExpenses,
    setActiveView,
    setPendingVaultMoveTarget,
    push,
  });

  const fetchSalary = useCallback(
    async (m, y) => {
      try {
        const res = await fetch(`/api/salary?month=${m}&year=${y}`);
        if (res.ok) {
          const salaryData = await res.json();
          if (salaryData && Object.keys(salaryData).length > 0) {
            const pType = salaryData.payrollType || "monthly";
            setSalaryInfo({
              salary: salaryData.salary || 0,
              currency: salaryData.currency || "USD",
              symbol: salaryData.symbol || "$",
              payrollType: pType,
              showKHR: salaryData.showKHR || false,
              customKhrRate: salaryData.customKhrRate || 0,
              customBuyRate: salaryData.customBuyRate || 0,
              customSellRate: salaryData.customSellRate || 0,
              useCustomRate: salaryData.useCustomRate || false,
            });
            setForm((f) => ({ ...f, currency: salaryData.currency || "USD" }));
            return pType;
          }
        }
      } catch (err) {
        console.error("Failed to fetch salary:", err);
      }
      return "monthly";
    },
    [setForm],
  );

  const refreshPayrollGate = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        viewYear: String(year),
        viewMonth: String(month),
        viewBimonthlyPeriod: bimonthlyPeriod || "A",
        today: todayISO(),
      });
      const res = await fetch(`/api/payroll/claim-status?${params}`);
      if (res.ok) setPayrollGate(await res.json());
    } catch (err) {
      console.error("Payroll gate:", err);
    }
  }, [year, month, bimonthlyPeriod]);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const expensesRes = await fetch("/api/expenses");
        if (expensesRes.ok) {
          const expensesData = await expensesRes.json();
          if (Array.isArray(expensesData)) setExpenses(expensesData);
        }
        const bankRes = await fetch("/api/bank");
        if (bankRes.ok) {
          const bankData = await bankRes.json();
          if (Array.isArray(bankData)) setBankEntries(bankData);
        }
        await fetchSalary(month, year);
        await refreshPayrollGate();
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setTimeout(() => setLoading(false), 800);
      }
    }
    fetchData();
  }, [month, year, fetchSalary, refreshPayrollGate]);

  const handleSalarySave = async (newSalaryInfo) => {
    try {
      const payload = { ...newSalaryInfo, month, year };
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save salary info");
      const data = await res.json();
      setSalaryInfo({ ...newSalaryInfo, ...data });
      push("Salary info updated", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const handleToggleKHR = async () => {
    const newVal = !salaryInfo.showKHR;
    const updated = { ...salaryInfo, showKHR: newVal };
    setSalaryInfo(updated);
    try {
      const payload = { ...updated, month, year };
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save preference");
      push(
        `Khmer Riel (KHR) display ${newVal ? "enabled" : "disabled"}`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    }
  };

  const handleResetData = async () => {
    const res = await fetch("/api/auth/reset-data", { method: "DELETE" });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || "Failed to reset data");
    }
    return res.json();
  };

  const handleClaimed = useCallback(
    async (data) => {
      const ap = data.activePeriod;
      if (ap) {
        setYear(ap.year);
        setMonth(ap.month);
        if (ap.bimonthlyPeriod) setBimonthlyPeriod(ap.bimonthlyPeriod);
      }
      await refreshPayrollGate();
    },
    [refreshPayrollGate],
  );

  const handleOpenMyQr = useCallback(() => {
    setQrModalMode("my-qr");
    setQrModalOpen(true);
  }, []);

  return (
    <div className="app-container">
      <Snowfall />
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        user={user}
        onLogout={logout}
        onResetAccount={handleResetData}
        hideMobileBottomNav
        renderExtra={(collapsed) => <SidebarStorage collapsed={collapsed} />}
        renderProfileSettings={() => (
          <SidebarBudgetSettings
            activeCalendarPeriod={budget.activeCalendarPeriod}
            isBimonthly={budget.isBimonthly}
            periodLockedUntilClaim={budget.periodLockedUntilClaim}
            bimonthlyLabels={budget.bimonthlyLabels}
            salaryInfo={salaryInfo}
            effectiveKhrRate={effectiveKhrRate}
            hideSalary={hideSalary}
            setHideSalary={setHideSalary}
            setYear={setYear}
            setMonth={setMonth}
            onSaveSalary={handleSalarySave}
          />
        )}
      />

      <div className="main-content">
        {/* NOTIFICATIONS */}
        <div className="notification-container">
          {notifs.map((n) => (
            <div key={n.id} className={`notification ${n.kind}`}>
              {n.kind === "success" ? "✅" : n.kind === "error" ? "❌" : "ℹ️"}{" "}
              {n.msg}
            </div>
          ))}
        </div>

        {/* CONFIRM DIALOGS */}
        {confirmDelete && (
          <ConfirmDialog
            message={`"${confirmDelete.desc}" — ${fmtAmount(confirmDelete.amount, symbol)}`}
            onConfirm={doDelete}
            onCancel={() => setConfirmDelete(null)}
          />
        )}

        {pendingExpenseConfirm && (
          <ExpenseConfirmDialog
            preview={pendingExpenseConfirm.preview}
            fundingCheck={pendingExpenseConfirm.fundingCheck}
            exchangeRate={effectiveKhrRate}
            rateSourceLabel={
              isCustomRateActive ? "Custom bank rate" : "Live API rate"
            }
            symbol={symbol}
            salaryCurrency={salaryInfo.currency || "USD"}
            onConfirm={confirmAddExpense}
            onCancel={() => !adding && setPendingExpenseConfirm(null)}
            onGoToBank={goToCurrencyBankFromConfirm}
            confirming={adding}
          />
        )}

        <ReceivedMoneyDialog
          item={receivedQueue[0] || null}
          symbol={symbol}
          processing={qrResponding}
          onAccept={() => handleRespondReceivedQr("accept")}
          onReject={() => handleRespondReceivedQr("reject")}
        />

        <QrCodeModal
          open={qrModalOpen}
          initialMode={qrModalMode}
          onClose={() => setQrModalOpen(false)}
          displayName={user?.displayName || user?.username || "User"}
          username={user?.username || "user"}
          defaultCurrency={salaryInfo.currency || "USD"}
          symbol={symbol}
          walletBalances={budget.walletBalances}
          periodAvailable={{
            needs: Math.max(
              0,
              envelopeLeftover(
                budget.allocated.needs || 0,
                budget.spent.needs || 0,
                budget.periodDeposits.needs || 0,
              ),
            ),
            wants: Math.max(
              0,
              envelopeLeftover(
                budget.allocated.wants || 0,
                budget.spent.wants || 0,
                budget.periodDeposits.wants || 0,
              ),
            ),
            savings: Math.max(
              0,
              envelopeLeftover(
                budget.allocated.savings || 0,
                budget.spent.savings || 0,
                budget.periodDeposits.savings || 0,
              ),
            ),
          }}
          periodMeta={{
            month: budget.budgetMonth,
            year: budget.budgetYear,
            periodLabel: budget.periodLabel,
          }}
          buyRate={effectiveBuyRate}
          sellRate={effectiveSellRate}
          onTransferSuccess={(data, amountSent) => {
            if (data?.sentEntry) {
              setBankEntries((prev) => [data.sentEntry, ...prev]);
            }
            if (data?.sentExpense) {
              setExpenses((prev) => [data.sentExpense, ...prev]);
            }
            fetchQrNotifications();
            push(
              `Sent ${fmtAmount(amountSent, symbol)} to ${data?.recipient?.displayName || data?.recipient?.username || "recipient"}!`,
              "success",
            );
          }}
        />

        <QrNotificationsModal
          open={qrHistoryOpen}
          onClose={() => setQrHistoryOpen(false)}
          items={qrNotifData.items}
          salaryClaims={payrollGate?.claimHistory || []}
          symbol={symbol}
          currentUserName={user?.displayName || user?.username || "You"}
        />

        <MobileSubpageBar
          activeView={activeView}
          setActiveView={setActiveView}
          t={t}
          playGoalId={playGoalId}
          setPlayGoalId={setPlayGoalId}
          expenses={expenses}
          onOpenTodayHistory={() => setTodayHistoryTick((n) => n + 1)}
        />

        {!loading &&
          budget.dashboardDataReady &&
          user &&
          Number(salaryInfo?.salary || 0) <= 0 &&
          expenses.length === 0 &&
          bankEntries.length === 0 &&
          !onboardingDismissed && (
            <OnboardingWizard
              user={user}
              onSaveProfile={updateProfile}
              onSaveSalary={handleSalarySave}
              onComplete={finishOnboarding}
              onSkip={finishOnboarding}
              onLogout={logout}
            />
          )}

        {activeView === "dashboard" && (
          <DesktopDashboardHeader
            qrUnreadCount={qrNotifData.unreadCount}
            onOpenQrHistory={handleOpenQrHistory}
            onOpenMyQr={handleOpenMyQr}
            loading={loading}
            salary={budget.salary}
            payrollType={salaryInfo.payrollType}
            budgetYear={budget.budgetYear}
            budgetMonth={budget.budgetMonth}
            budgetBimonthly={budget.budgetBimonthly}
            push={push}
            onClaimed={handleClaimed}
          />
        )}

        {/* DASHBOARD VIEW */}
        {activeView === "dashboard" && (
          <div className="dashboard-view">
            <MobileHomeView
              user={user}
              theme={theme}
              t={t}
              periodInfo={budget.periodInfo}
              activeCalendarPeriod={budget.activeCalendarPeriod}
              hideSalary={hideSalary}
              setHideSalary={setHideSalary}
              loading={loading}
              dashboardDataReady={budget.dashboardDataReady}
              salary={budget.salary}
              salaryInfo={salaryInfo}
              symbol={symbol}
              dashboardRemaining={budget.dashboardRemaining}
              effectiveKhrRate={effectiveKhrRate}
              totalSpent={budget.totalSpent}
              dailyBudget={budget.dailyBudget}
              budgetYear={budget.budgetYear}
              budgetMonth={budget.budgetMonth}
              budgetBimonthly={budget.budgetBimonthly}
              push={push}
              onClaimed={handleClaimed}
              onOpenMyQr={handleOpenMyQr}
              setActiveView={setActiveView}
            />
            <DashboardOverview
              loading={loading}
              dashboardDataReady={budget.dashboardDataReady}
              periodLockedUntilClaim={budget.periodLockedUntilClaim}
              payrollGate={payrollGate}
              salary={budget.salary}
              dashboardRemaining={budget.dashboardRemaining}
              symbol={symbol}
              dailyBudget={budget.dailyBudget}
              daysLeft={budget.daysLeft}
              totalPeriodDays={budget.totalPeriodDays}
              periodInfo={budget.periodInfo}
              isBimonthly={budget.isBimonthly}
              salaryInfo={salaryInfo}
              effectiveKhrRate={effectiveKhrRate}
              showBudgetCard={budget.showBudgetCard}
              allocated={budget.allocated}
              spent={budget.spent}
              totalSpent={budget.totalSpent}
              periodDeposits={budget.periodDeposits}
              activeExpenses={budget.activeExpenses}
              expenses={expenses}
            />
          </div>
        )}

        {/* BALANCE & ANALYTICS VIEW */}
        {(activeView === "balance" || activeView === "analytics") && (
          <AbaBalanceView
            salary={budget.salary}
            totalSpent={budget.totalSpent}
            remaining={budget.dashboardRemaining}
            dailyBudget={budget.dailyBudget}
            allocated={budget.allocated}
            spent={budget.spent}
            expenses={expenses}
            activeExpenses={budget.activeExpenses}
            periodInfo={budget.periodInfo}
            isBimonthly={budget.isBimonthly}
            payrollType={salaryInfo.payrollType}
            totalPeriodDays={budget.totalPeriodDays}
            baseCurrency={salaryInfo.currency || "USD"}
            khrRate={effectiveKhrRate}
            hideSalary={hideSalary}
            loading={loading || !budget.dashboardDataReady}
          />
        )}

        {/* FORMULA VIEW */}
        {activeView === "formula" && (
          <FormulaPlanView
            loading={loading}
            salary={budget.salary}
            symbol={symbol}
            totalPeriodDays={budget.totalPeriodDays}
            isBimonthly={budget.isBimonthly}
            periodInfo={budget.periodInfo}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveKhrRate}
          />
        )}

        {/* EXCHANGE RATE VIEW */}
        {activeView === "exchange" && (
          <div className="dashboard-view">
            <ExchangeRatesView
              salaryCurrency={salaryInfo.currency}
              effectiveBuyRate={effectiveBuyRate}
              effectiveSellRate={effectiveSellRate}
              isCustomRateActive={isCustomRateActive}
              useCustomRate={Boolean(globalExchangeRate?.useCustomRate)}
              banks={
                Array.isArray(globalExchangeRate?.banks)
                  ? globalExchangeRate.banks
                  : []
              }
              liveRateFetchedAt={liveRateFetchedAt}
              globalUpdatedAt={globalExchangeRate?.updatedAt}
              rateRefreshing={rateRefreshing}
              onRefreshLiveRate={handleRefreshLiveRate}
              showKHR={salaryInfo.showKHR}
              onToggleKHR={handleToggleKHR}
              onUpdateExchangeRate={(data) => {
                setGlobalExchangeRate({
                  useCustomRate: Boolean(data.useCustomRate),
                  customBuyRate: Number(data.customBuyRate) || 0,
                  customSellRate: Number(data.customSellRate) || 0,
                  banks: Array.isArray(data.banks) ? data.banks : [],
                  updatedAt: data.updatedAt || new Date().toISOString(),
                });
              }}
              pushNotification={push}
            />
          </div>
        )}

        {/* HISTORY VIEW */}
        {activeView === "history" && (
          <QrNotificationsModal
            inline
            open
            items={qrNotifData.items}
            expenses={expenses}
            salaryClaims={payrollGate?.claimHistory || []}
            symbol={symbol}
            currentUserName={user?.displayName || user?.username || "You"}
          />
        )}

        {/* MOBILE PROFILE VIEW */}
        {activeView === "profile" && (
          <div className="dashboard-view">
            <ProfileModal
              inline
              open
              user={user}
              onSave={updateProfile}
              onRefresh={refreshUser}
              onLogout={logout}
              onResetAccount={handleResetData}
              shakeAction={shakeAction}
              shakeOptions={SHAKE_ACTIONS}
              onChangeShakeAction={setShakeAction}
              onTestShakeAction={() => triggerShakeFeature(shakeAction)}
              motionPermission={motionPermission}
              paySound={paySound}
              paySoundVoiceOptions={PAY_SOUND_VOICES}
              khmerVoiceAvailable={khmerVoiceAvailable}
              onTogglePaySound={togglePaySound}
              onTogglePaySoundQr={togglePaySoundQr}
              onChangePaySoundVoice={setPaySoundVoiceType}
              onTestPaySound={testPaySound}
              budgetSummary={{
                periodLabel:
                  budget.periodInfo?.label ||
                  new Date(
                    budget.activeCalendarPeriod.year,
                    budget.activeCalendarPeriod.month,
                  ).toLocaleString("en-US", {
                    month: "short",
                    year: "numeric",
                  }),
                usedPct:
                  budget.salary > 0
                    ? Math.round((budget.totalSpent / budget.salary) * 100)
                    : 0,
                remainingText:
                  budget.salary > 0
                    ? hideSalary
                      ? "•••• left this period"
                      : `${fmtAmount(budget.dashboardRemaining, symbol)} left this period`
                    : "No salary set yet",
              }}
              renderSettings={() => (
                <MobileProfileBudgetSettings
                  activeCalendarPeriod={budget.activeCalendarPeriod}
                  isBimonthly={budget.isBimonthly}
                  periodLockedUntilClaim={budget.periodLockedUntilClaim}
                  salary={budget.salary}
                  symbol={symbol}
                  salaryInfo={salaryInfo}
                  effectiveKhrRate={effectiveKhrRate}
                  hideSalary={hideSalary}
                  setHideSalary={setHideSalary}
                  setYear={setYear}
                  setMonth={setMonth}
                  onSaveSalary={handleSalarySave}
                />
              )}
            />
          </div>
        )}

        {/* EXPENSES VIEW */}
        {activeView === "expenses" && (
          <AddExpenseView
            form={form}
            setForm={setForm}
            adding={adding}
            onSubmit={handleAdd}
            todayExpenses={expenses.filter(
              (e) => String(e.date || "").slice(0, 10) === todayISO(),
            )}
            symbol={symbol}
            openTodayTick={todayHistoryTick}
            banks={adminBanks}
            budgetCurrency={salaryInfo.currency}
            khrRate={effectiveKhrRate}
          />
        )}

        {/* CURRENCY BANK VIEW */}
        {activeView === "bank" && (
          <CurrencyBankPage
            salaryInfo={{ ...salaryInfo, khrRate: effectiveKhrRate }}
            salary={budget.salary}
            allocated={budget.allocated}
            spent={budget.spent}
            remaining={budget.dashboardRemaining}
            periodInfo={budget.periodInfo}
            isBimonthly={budget.isBimonthly}
            activePeriodLabel={
              budget.isBimonthly && budget.periodInfo
                ? budget.periodInfo.label
                : `${MONTHS[budget.budgetMonth]} ${budget.budgetYear}`
            }
            totalPeriodDays={budget.totalPeriodDays}
            daysLeft={budget.daysLeft}
            buyRate={effectiveBuyRate}
            sellRate={effectiveSellRate}
            onEntriesChange={setBankEntries}
            initialVaultMoveTarget={pendingVaultMoveTarget}
            onConsumedVaultTarget={() => setPendingVaultMoveTarget(null)}
          />
        )}

        {/* GOALS VIEW */}
        {activeView === "goals" && (
          <GoalsView
            symbol={symbol}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveBuyRate || salaryInfo.khrRate}
            pushNotification={push}
            openNewGoalTick={goalsAddTick}
            newGoalLabel={`+ ${t("newGoal")}`}
            playGoalId={playGoalId}
            onChangePlayGoal={setPlayGoalId}
            salaryWallets={{
              savings: Math.max(
                0,
                Math.round((budget.allocated.savings - budget.spent.savings) * 100) /
                  100,
              ),
              wants: Math.max(
                0,
                Math.round((budget.allocated.wants - budget.spent.wants) * 100) /
                  100,
              ),
              needs: Math.max(
                0,
                Math.round((budget.allocated.needs - budget.spent.needs) * 100) /
                  100,
              ),
              totalAvailable: Math.max(
                0,
                Math.round((budget.salary - budget.totalSpent) * 100) / 100,
              ),
              currency: salaryInfo.currency || "USD",
              date: todayISO(),
              month: budget.budgetMonth,
              year: budget.budgetYear,
              periodLabel: budget.periodLabel,
            }}
            onGoalFundedFromSalary={(savedExp) => {
              if (savedExp) {
                setExpenses((prev) => [savedExp, ...prev]);
              }
            }}
            onGoalDeleted={(result) => {
              if (result?.refundEntry) {
                setBankEntries((prev) => [result.refundEntry, ...prev]);
                fetchQrNotifications();
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
