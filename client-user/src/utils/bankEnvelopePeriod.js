/**
 * Category for period-scoped bank movements (matches Currency Bank deposit detection).
 */
export function detectBankWalletCategory(entry) {
  if (entry?.walletCategory && entry.walletCategory !== "general") {
    return entry.walletCategory;
  }
  const text = `${entry?.label || ""} ${entry?.note || ""}`.toLowerCase();
  if (text.includes("needs")) return "needs";
  if (text.includes("wants")) return "wants";
  if (text.includes("savings") || text.includes("debt")) return "savings";
  return "general";
}

/** Matches legacy HomePage bank row categorization (unknown → needs). */
export function detectBankWalletCategoryLegacyHome(entry) {
  if (entry?.walletCategory && entry.walletCategory !== "general") {
    return entry.walletCategory;
  }
  const text = `${entry?.label || ""} ${entry?.note || ""}`.toLowerCase();
  if (text.includes("wants")) return "wants";
  if (text.includes("savings") || text.includes("debt")) return "savings";
  return "needs";
}

/**
 * Net amount counted against each envelope for the period: deposits minus
 * envelope-return withdrawals (money pulled from the bank back into spending).
 * @param detectCategory - defaults to bank-style detection; pass detectBankWalletCategoryLegacyHome for dashboard parity.
 */
export function netPeriodDepositedByCategory(
  entries,
  periodLabel,
  detectCategory = detectBankWalletCategory,
) {
  const pl = (periodLabel || "").trim();
  const acc = { needs: 0, wants: 0, savings: 0 };
  if (!pl || !Array.isArray(entries)) return acc;

  for (const entry of entries) {
    if ((entry.periodLabel || "").trim() !== pl) continue;
    const tt = entry.transactionType || "deposit";
    const category = detectCategory(entry);
    if (!["needs", "wants", "savings"].includes(category)) continue;
    const amt = Number(entry.amount) || 0;
    if (tt === "deposit") {
      acc[category] += amt;
    } else if (tt === "withdraw" && entry.envelopeReturn) {
      acc[category] -= amt;
    }
  }
  return acc;
}
