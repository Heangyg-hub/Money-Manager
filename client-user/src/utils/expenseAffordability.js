import { detectBankWalletCategoryLegacyHome } from "./bankEnvelopePeriod";

export const BUDGET_BUCKET_META = {
  needs: {
    label: "Needs",
    iconSrc: "/image/wallet.png",
    accent: "needs",
  },
  wants: {
    label: "Wants",
    iconSrc: "/image/dog.png",
    accent: "wants",
  },
  savings: {
    label: "Savings & Debt",
    iconSrc: "/image/piggy-bank.png",
    accent: "savings",
  },
};

export const VAULT_META = {
  id: "general",
  label: "Life Vault",
  accent: "vault",
  color: "#f59e0b",
};

/** Envelope leftover after spend and bank deposits (matches dashboard BudgetCard). */
export function envelopeLeftover(allocated, spent, depositedThisPeriod = 0) {
  const budgetDelta = allocated - spent;
  if (budgetDelta < 0) return budgetDelta;
  return budgetDelta - Math.max(0, depositedThisPeriod || 0);
}

/**
 * Single source of truth for Currency Bank wallet balances (Needs, Wants, Savings, and Life Vault `general`).
 */
export function computeWalletBalances(entries) {
  const acc = { needs: 0, wants: 0, savings: 0, general: 0 };
  if (!Array.isArray(entries)) return acc;

  for (const entry of entries) {
    const txType = entry.transactionType || "deposit";
    const amount = Number(entry.amount) || 0;

    if (txType === "transfer") {
      const from = entry.fromCategory || "general";
      const to = entry.toCategory || "general";
      if (from in acc) acc[from] -= amount;
      if (to in acc) acc[to] += amount;
      continue;
    }

    const rawCat =
      entry.walletCategory || detectBankWalletCategoryLegacyHome(entry);
    const category = rawCat in acc ? rawCat : "general";

    if (txType === "deposit") {
      acc[category] += amount;
    } else if (txType === "withdraw") {
      acc[category] -= amount;
    }
  }

  return Object.fromEntries(
    Object.entries(acc).map(([key, value]) => [key, Math.max(0, value)]),
  );
}

/**
 * Only the matching Currency Bank wallet for this expense bucket (Needs / Wants / Savings).
 */
function buildSameBucketSuggestions(expenseType, shortfall, walletBalances) {
  const meta = BUDGET_BUCKET_META[expenseType];
  if (!meta) return [];

  const bal = Number(walletBalances[expenseType]) || 0;
  if (bal <= 0.001) return [];

  return [
    {
      kind: "bank",
      category: expenseType,
      label: `${meta.label} wallet`,
      iconSrc: meta.iconSrc,
      available: bal,
      helpfulAmount: Math.min(bal, shortfall),
      hint: `Return money from your ${meta.label} Currency Bank wallet into this period so you can confirm this expense.`,
    },
  ];
}

/**
 * Whether the expense fits the category envelope; if not, same-bucket funding only.
 */
export function analyzeExpenseAffordability({
  expenseType,
  budgetAmount,
  allocated,
  spent,
  periodDeposits = {},
  walletBalances = {},
}) {
  const type = expenseType || "needs";
  const amount = Number(budgetAmount) || 0;
  const envelopeLeft = envelopeLeftover(
    allocated[type] || 0,
    spent[type] || 0,
    periodDeposits[type] || 0,
  );

  const shortfall = Math.max(0, amount - envelopeLeft);
  const meta = BUDGET_BUCKET_META[type] || { label: type, accent: type };

  if (shortfall <= 0.001) {
    return {
      affordable: true,
      canConfirm: true,
      expenseType: type,
      expenseTypeLabel: meta.label,
      expenseAccent: meta.accent,
      envelopeLeft,
      shortfall: 0,
      suggestions: [],
      fundingHeadline: "",
      fundingSubline: "",
      sameWalletBalance: Number(walletBalances[type]) || 0,
    };
  }

  const suggestions = buildSameBucketSuggestions(type, shortfall, walletBalances);
  const sameWalletBalance = Number(walletBalances[type]) || 0;
  const vaultBalance = Number(walletBalances.general) || 0;
  const hasVaultHint = suggestions.length === 0 && vaultBalance > 0.001;

  const fundingHeadlines = {
    needs: "Use your Needs wallet",
    wants: "Use your Wants wallet",
    savings: "Use your Savings & Debt wallet",
  };

  let fundingSubline;
  if (suggestions.length > 0) {
    fundingSubline = `Only your ${meta.label} Currency Bank wallet applies to this expense.`;
  } else if (hasVaultHint) {
    fundingSubline = `Your ${meta.label} wallet is empty, but your Life Vault has locked funds. Move money to ${meta.label} first.`;
  } else if (sameWalletBalance <= 0.001) {
    fundingSubline = `Your ${meta.label} wallet is empty. Deposit leftover into ${meta.label} on Currency Bank, or lower this expense.`;
  } else {
    fundingSubline = `Check your ${meta.label} wallet in Currency Bank.`;
  }

  return {
    affordable: false,
    canConfirm: false,
    expenseType: type,
    expenseTypeLabel: meta.label,
    expenseAccent: meta.accent,
    envelopeLeft,
    shortfall,
    suggestions,
    sameWalletBalance,
    vaultBalance,
    hasVaultHint,
    fundingHeadline: fundingHeadlines[type] || `Use your ${meta.label} wallet`,
    fundingSubline,
    blockReason: `Not enough ${meta.label} budget left for this expense. Return funds in Currency Bank or lower the amount, then try again.`,
  };
}
