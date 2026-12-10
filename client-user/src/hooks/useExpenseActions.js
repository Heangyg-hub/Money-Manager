import { useState } from "react";
import CATEGORIES from "../components/categories";
import { getBimonthlyPeriod } from "../components/SalarySetup";
import { convertExpenseAmount } from "../utils/exchangeRateCache";
import {
  analyzeExpenseAffordability,
  BUDGET_BUCKET_META,
} from "../utils/expenseAffordability";
import { MONTHS, fmtAmount, todayISO } from "../utils/formatters";

export function useExpenseActions({
  salaryInfo,
  symbol,
  adminBanks,
  isCustomRateActive,
  effectiveBuyRate,
  effectiveSellRate,
  earlyClaimInfo,
  periodDayMaxKey,
  budgetMonth,
  budgetYear,
  isBimonthly,
  periodInfo,
  payDays,
  allocated,
  spent,
  periodDeposits,
  walletBalances,
  setExpenses,
  setActiveView,
  setPendingVaultMoveTarget,
  push,
}) {
  const [form, setForm] = useState({
    desc: "",
    amount: "",
    currency: "USD",
    category: "groceries",
    date: todayISO(),
  });
  const [adding, setAdding] = useState(false);
  const [pendingExpenseConfirm, setPendingExpenseConfirm] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  function buildExpensePayload(formData) {
    const cat = CATEGORIES.find((c) => c.id === formData.category);
    const defaultBank = adminBanks.find((b) => b.isDefault) || adminBanks[0] || null;
    const selectedBank = formData.bankId
      ? adminBanks.find((b) => String(b._id || b.name) === String(formData.bankId)) ||
        defaultBank
      : isCustomRateActive
        ? defaultBank
        : null;
    const useBuyRate =
      selectedBank && selectedBank.buyRate > 0
        ? Number(selectedBank.buyRate)
        : effectiveBuyRate;
    const useSellRate =
      selectedBank && selectedBank.sellRate > 0
        ? Number(selectedBank.sellRate)
        : effectiveSellRate;

    const {
      convertedAmount: finalAmount,
      appliedRate,
      appliedRateType,
    } = convertExpenseAmount({
      amount: formData.amount,
      fromCurrency: formData.currency,
      toCurrency: salaryInfo.currency,
      buyRate: useBuyRate,
      sellRate: useSellRate,
    });

    const expDate = new Date(formData.date + "T00:00:00");
    let expMonth = expDate.getMonth();
    let expYear = expDate.getFullYear();
    let expPeriodLabel;

    const isInEarlyClaimedBudgetPeriod =
      Boolean(earlyClaimInfo?.actualPayDate) &&
      formData.date >= earlyClaimInfo.actualPayDate &&
      formData.date <= periodDayMaxKey;

    if (isInEarlyClaimedBudgetPeriod) {
      expMonth = budgetMonth;
      expYear = budgetYear;
      expPeriodLabel =
        isBimonthly && periodInfo
          ? periodInfo.label
          : `${MONTHS[budgetMonth]} ${budgetYear}`;
    } else if (salaryInfo.payrollType === "bimonthly") {
      const p = getBimonthlyPeriod(expDate, payDays);
      expPeriodLabel = p.label;
      expMonth = p.end.getMonth();
      expYear = p.end.getFullYear();
    } else {
      expPeriodLabel = `${MONTHS[expMonth]} ${expYear}`;
    }

    const newExp = {
      id: Date.now(),
      desc: formData.desc.trim(),
      amount: finalAmount,
      originalAmount: Number(formData.amount),
      originalCurrency: formData.currency,
      bankName: selectedBank ? selectedBank.name : "",
      exchangeRateUsed:
        formData.currency !== salaryInfo.currency ? Number(appliedRate) || 0 : 0,
      category: formData.category,
      categoryLabel: cat?.label || formData.category,
      categoryIcon: cat?.icon || "💸",
      type: cat?.type || "needs",
      date: formData.date,
      month: expMonth,
      year: expYear,
      periodLabel: expPeriodLabel,
    };

    const needsConversion = formData.currency !== salaryInfo.currency;

    return {
      newExp,
      preview: {
        desc: newExp.desc,
        categoryIcon: newExp.categoryIcon,
        categoryLabel: newExp.categoryLabel,
        date: newExp.date,
        originalAmount: newExp.originalAmount,
        originalCurrency: newExp.originalCurrency,
        budgetAmount: finalAmount,
        needsConversion,
        appliedRate,
        appliedRateType,
        budgetBucket: newExp.type,
        budgetBucketLabel: BUDGET_BUCKET_META[newExp.type]?.label || newExp.type,
      },
    };
  }

  function handleAdd(e) {
    e.preventDefault();
    if (!form.desc.trim() || !form.amount || Number(form.amount) <= 0) {
      push("Please fill all fields correctly.", "error");
      return;
    }
    const { newExp, preview } = buildExpensePayload(form);
    const fundingCheck = analyzeExpenseAffordability({
      expenseType: newExp.type,
      budgetAmount: preview.budgetAmount,
      allocated,
      spent,
      periodDeposits,
      walletBalances,
    });
    setPendingExpenseConfirm({ newExp, preview, fundingCheck });
  }

  function goToCurrencyBankFromConfirm(vaultTarget = null) {
    setPendingExpenseConfirm(null);
    if (typeof vaultTarget === "string" && vaultTarget) {
      setPendingVaultMoveTarget(vaultTarget);
    }
    setActiveView("bank");
  }

  async function confirmAddExpense() {
    if (!pendingExpenseConfirm) return;
    const { newExp, fundingCheck } = pendingExpenseConfirm;
    if (fundingCheck && fundingCheck.canConfirm === false) {
      push(
        fundingCheck.blockReason ||
          "Not enough budget left in this category for this expense.",
        "error",
      );
      return;
    }
    setAdding(true);

    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newExp),
      });
      if (!res.ok) throw new Error("Failed to add expense");
      const savedExp = await res.json();
      setExpenses((prev) => [savedExp, ...prev]);
      setForm({
        desc: "",
        amount: "",
        currency: salaryInfo.currency || "USD",
        category: "groceries",
        date: todayISO(),
      });
      setPendingExpenseConfirm(null);
      push(
        `Added "${savedExp.desc}" — ${fmtAmount(savedExp.amount, symbol)}`,
        "success",
      );
    } catch (err) {
      push(err.message, "error");
    } finally {
      setAdding(false);
    }
  }

  async function doDelete() {
    try {
      const res = await fetch(`/api/expenses/${confirmDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setExpenses((prev) => prev.filter((e) => e.id !== confirmDelete.id));
      push(`Deleted "${confirmDelete.desc}"`, "info");
      setConfirmDelete(null);
    } catch (err) {
      push(err.message, "error");
    }
  }

  return {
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
  };
}
