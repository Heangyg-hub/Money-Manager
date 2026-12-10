import { useEffect, useMemo } from "react";
import { bimonthlyRangeLabels } from "../components/SalarySetup";
import {
  netPeriodDepositedByCategory,
  detectBankWalletCategoryLegacyHome,
} from "../utils/bankEnvelopePeriod";
import {
  buildPeriodKey,
  filterExpensesForPeriod,
  getActivePayPeriod,
  getPeriodBounds,
  periodLabelFor,
  resolveBudgetPeriodView,
} from "../utils/payPeriod";
import {
  computeWalletBalances,
  envelopeLeftover,
} from "../utils/expenseAffordability";
import { MONTHS, dateToLocalKey } from "../utils/formatters";

export function useBudgetPeriod({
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
}) {
  const now = new Date();
  const monthlySalary = Number(salaryInfo.salary) || 0;
  const isBimonthly = salaryInfo.payrollType === "bimonthly";
  const payDays = useMemo(
    () => ({ payDay1: salaryInfo.payDay1, payDay2: salaryInfo.payDay2 }),
    [salaryInfo.payDay1, salaryInfo.payDay2],
  );
  const bimonthlyLabels = useMemo(() => bimonthlyRangeLabels(payDays), [payDays]);

  const budgetPeriod = useMemo(
    () =>
      resolveBudgetPeriodView(year, month, bimonthlyPeriod, payrollGate, {
        payrollType: salaryInfo.payrollType || "monthly",
        expenses,
        payDays,
      }),
    [year, month, bimonthlyPeriod, payrollGate, expenses, salaryInfo.payrollType, payDays],
  );

  /** Wait for claim status so we do not flash the wrong (empty) calendar period. */
  const dashboardDataReady =
    !loading && (payrollGate !== null || !isBimonthly || monthlySalary <= 0);
  const budgetYear = budgetPeriod.year;
  const budgetMonth = budgetPeriod.month;
  const budgetBimonthly = budgetPeriod.bimonthlyPeriod;
  const periodLockedUntilClaim = budgetPeriod.lockedToLastClaimed;

  /** Header period controls always reflect the live pay period (Period B -> month of the 9th). */
  const activeCalendarPeriod = useMemo(() => {
    if (isBimonthly) {
      const ap = payrollGate?.activePeriod;
      if (ap) {
        return {
          year: ap.year,
          month: ap.month,
          bimonthlyPeriod: ap.bimonthlyPeriod || "A",
        };
      }
      const active = getActivePayPeriod("bimonthly", new Date(), payDays);
      return {
        year: active.year,
        month: active.month,
        bimonthlyPeriod: active.bimonthlyPeriod || "A",
      };
    }
    return {
      year: budgetYear,
      month: budgetMonth,
      bimonthlyPeriod: budgetBimonthly,
    };
  }, [
    isBimonthly,
    payrollGate?.activePeriod,
    payDays,
    budgetYear,
    budgetMonth,
    budgetBimonthly,
  ]);

  useEffect(() => {
    if (periodLockedUntilClaim) return;
    if (!isBimonthly && !payrollGate?.isEarlyClaimedActive) return;
    const ap = payrollGate?.activePeriod;
    const active = ap
      ? {
          year: ap.year,
          month: ap.month,
          bimonthlyPeriod: ap.bimonthlyPeriod || "A",
        }
      : getActivePayPeriod("bimonthly", new Date(), payDays);
    if (
      year !== active.year ||
      month !== active.month ||
      (isBimonthly && bimonthlyPeriod !== active.bimonthlyPeriod)
    ) {
      setYear(active.year);
      setMonth(active.month);
      if (isBimonthly) setBimonthlyPeriod(active.bimonthlyPeriod);
    }
  }, [
    isBimonthly,
    periodLockedUntilClaim,
    payrollGate?.isEarlyClaimedActive,
    payrollGate?.activePeriod,
    payDays,
    year,
    month,
    bimonthlyPeriod,
    setYear,
    setMonth,
    setBimonthlyPeriod,
  ]);

  useEffect(() => {
    if (!budgetPeriod.lockedToLastClaimed) return;
    if (
      year !== budgetYear ||
      month !== budgetMonth ||
      bimonthlyPeriod !== budgetBimonthly
    ) {
      setYear(budgetYear);
      setMonth(budgetMonth);
      setBimonthlyPeriod(budgetBimonthly);
    }
  }, [
    budgetPeriod.lockedToLastClaimed,
    budgetYear,
    budgetMonth,
    budgetBimonthly,
    year,
    month,
    bimonthlyPeriod,
    setYear,
    setMonth,
    setBimonthlyPeriod,
  ]);

  const paycheck = isBimonthly ? monthlySalary / 2 : monthlySalary;
  const currentBudgetPeriodKey = buildPeriodKey(
    budgetYear,
    budgetMonth,
    salaryInfo.payrollType || "monthly",
    budgetBimonthly,
  );
  const claimedSalaryRecord = (payrollGate?.claimHistory || []).find(
    (c) => c.periodKey === currentBudgetPeriodKey && Number(c.amount) > 0,
  );
  const earlyClaimInfo =
    claimedSalaryRecord?.claimType === "early" && claimedSalaryRecord?.actualPayDate
      ? {
          actualPayDate: claimedSalaryRecord.actualPayDate,
          claimedAt: claimedSalaryRecord.claimedAt || null,
        }
      : null;
  const effectivePaycheck = claimedSalaryRecord
    ? Number(claimedSalaryRecord.amount)
    : paycheck;

  let periodInfo = null;
  let periodExpenses = [];
  const salary = effectivePaycheck;
  let daysLeft;

  if (isBimonthly) {
    const bounds = getPeriodBounds(
      "bimonthly",
      budgetYear,
      budgetMonth,
      budgetBimonthly,
      payDays,
    );
    periodInfo = {
      label: periodLabelFor(
        "bimonthly",
        budgetYear,
        budgetMonth,
        budgetBimonthly,
        payDays,
      ),
      start: bounds.start,
      end: bounds.end,
      days: bounds.totalDays,
    };

    periodExpenses = filterExpensesForPeriod(
      expenses,
      "bimonthly",
      budgetYear,
      budgetMonth,
      budgetBimonthly,
      periodInfo.label,
      payDays,
      earlyClaimInfo,
    );

    const todayMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    if (todayMidnight > periodInfo.end) {
      daysLeft = 0;
    } else if (todayMidnight < periodInfo.start) {
      daysLeft = periodInfo.days;
    } else {
      daysLeft = Math.max(
        0,
        Math.round((periodInfo.end - todayMidnight) / 86400000) + 1,
      );
    }
  } else {
    const daysInMonth = new Date(budgetYear, budgetMonth + 1, 0).getDate();
    const today = now.getDate();
    daysLeft =
      budgetMonth === now.getMonth() && budgetYear === now.getFullYear()
        ? Math.max(0, daysInMonth - today + 1)
        : daysInMonth;
  }

  const monthExpenses = filterExpensesForPeriod(
    expenses,
    "monthly",
    budgetYear,
    budgetMonth,
    "A",
    `${MONTHS[budgetMonth]} ${budgetYear}`,
    payDays,
    earlyClaimInfo,
  );

  const activeExpenses = isBimonthly ? periodExpenses : monthExpenses;

  const periodEndDate =
    isBimonthly && periodInfo
      ? periodInfo.end
      : new Date(budgetYear, budgetMonth + 1, 0);
  const periodDayMaxKey = dateToLocalKey(periodEndDate);

  const allocated = {
    needs: salary * 0.5,
    wants: salary * 0.3,
    savings: salary * 0.2,
  };

  /** Full period/month totals — never use the expense list day filter here. */
  const spent = activeExpenses.reduce(
    (acc, e) => {
      acc[e.type] = (acc[e.type] || 0) + e.amount;
      return acc;
    },
    { needs: 0, wants: 0, savings: 0 },
  );
  const totalSpent = spent.needs + spent.wants + spent.savings;
  const grossUnspent = salary - totalSpent;

  const periodLabel =
    isBimonthly && periodInfo
      ? periodInfo.label
      : `${MONTHS[budgetMonth]} ${budgetYear}`;
  const periodDeposits = netPeriodDepositedByCategory(
    bankEntries,
    periodLabel,
    detectBankWalletCategoryLegacyHome,
  );

  const categoryLeftover = {
    needs: Math.max(0, allocated.needs - spent.needs),
    wants: Math.max(0, allocated.wants - spent.wants),
    savings: Math.max(0, allocated.savings - spent.savings),
  };

  const showBudgetCard = (type) =>
    envelopeLeftover(
      allocated[type],
      spent[type],
      periodDeposits[type] || 0,
    ) > 0;

  const availableLeftoverByCategory = {
    needs: Math.max(0, categoryLeftover.needs - Math.max(0, periodDeposits.needs || 0)),
    wants: Math.max(0, categoryLeftover.wants - Math.max(0, periodDeposits.wants || 0)),
    savings: Math.max(
      0,
      categoryLeftover.savings - Math.max(0, periodDeposits.savings || 0),
    ),
  };
  const envelopeRemaining =
    availableLeftoverByCategory.needs +
    availableLeftoverByCategory.wants +
    availableLeftoverByCategory.savings;

  const walletBalances = useMemo(
    () => computeWalletBalances(bankEntries),
    [bankEntries],
  );

  const dashboardRemaining =
    grossUnspent < 0 ? grossUnspent : Math.min(grossUnspent, envelopeRemaining);

  const totalPeriodDays =
    isBimonthly && periodInfo
      ? periodInfo.days
      : new Date(budgetYear, budgetMonth + 1, 0).getDate();
  const dailyBudget = daysLeft > 0 ? dashboardRemaining / daysLeft : 0;

  return {
    isBimonthly,
    payDays,
    bimonthlyLabels,
    dashboardDataReady,
    budgetYear,
    budgetMonth,
    budgetBimonthly,
    periodLockedUntilClaim,
    activeCalendarPeriod,
    earlyClaimInfo,
    periodInfo,
    salary,
    daysLeft,
    activeExpenses,
    periodDayMaxKey,
    allocated,
    spent,
    totalSpent,
    periodLabel,
    periodDeposits,
    showBudgetCard,
    walletBalances,
    dashboardRemaining,
    totalPeriodDays,
    dailyBudget,
  };
}
