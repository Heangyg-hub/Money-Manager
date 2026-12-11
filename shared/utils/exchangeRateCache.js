/** Manual bank exchange-rate utilities & directional conversion helpers. */

export const OFFLINE_KHR_RATES = {
  USD: 4000,
  AUD: 2650,
  CNY: 570,
  EUR: 4500,
  GBP: 5200,
  THB: 118,
  VND: 0.16,
  KRW: 3,
  SGD: 3050,
  JPY: 28,
  MYR: 900,
  KHR: 1,
};

export const EXCHANGE_CURRENCIES = [
  { code: "USD", name: "United States Dollar" },
  { code: "KHR", name: "Cambodian Riel" },
];

export function getOfflineKhrRate(currency) {
  return OFFLINE_KHR_RATES[currency] ?? 4000;
}

/**
 * Single source of truth for effective Buy (USD->KHR) and Sell (KHR->USD) rates.
 * Uses the user's default/active bank rate when available, falling back to customBuyRate/customSellRate or offline default.
 */
export function resolveExchangeRates({ adminSetting = null, salaryInfo = {}, currency = "USD" }) {
  const activeCurrency = salaryInfo?.currency || currency || "USD";
  const offlineFallback = getOfflineKhrRate(activeCurrency);
  const source = adminSetting || salaryInfo || {};

  const banks = Array.isArray(source.banks)
    ? source.banks.filter((b) => b && b.isActive !== false)
    : [];
  const defaultBank = banks.find((b) => b.isDefault) || banks[0] || null;

  const bankBuy = Number(defaultBank?.buyRate) || 0;
  const bankSell = Number(defaultBank?.sellRate) || 0;
  const customBuy = Number(source.customBuyRate) || 0;
  const customSell = Number(source.customSellRate) || 0;
  const customLegacy = Number(source.customKhrRate) || 0;

  const resolvedCustomBuy = bankBuy || customBuy || customLegacy || customSell || 0;
  const resolvedCustomSell = bankSell || customSell || customLegacy || customBuy || 0;
  const hasCustom = resolvedCustomBuy > 0 || resolvedCustomSell > 0;

  const buyRate = resolvedCustomBuy || offlineFallback;
  const sellRate = resolvedCustomSell || offlineFallback;

  return {
    buyRate,
    sellRate,
    /** Honest spending-power display rate: KHR you actually get when spending your USD. */
    displayRate: buyRate,
    isCustomActive: hasCustom,
    customBuy: resolvedCustomBuy,
    customSell: resolvedCustomSell,
  };
}

/**
 * Single source of truth for directional expense currency conversion using bank Buy/Sell rates.
 */
export function convertExpenseAmount({ amount, fromCurrency, toCurrency, buyRate, sellRate }) {
  const numericAmount = Number(amount) || 0;
  if (fromCurrency === "KHR" && toCurrency === "USD") {
    const rate = buyRate > 0 ? buyRate : 4000;
    return {
      convertedAmount: numericAmount / rate,
      appliedRate: rate,
      appliedRateType: "buy",
    };
  }
  if (fromCurrency === "USD" && toCurrency === "KHR") {
    const rate = sellRate > 0 ? sellRate : 4000;
    return {
      convertedAmount: numericAmount * rate,
      appliedRate: rate,
      appliedRateType: "sell",
    };
  }
  return {
    convertedAmount: numericAmount,
    appliedRate: buyRate > 0 ? buyRate : 4000,
    appliedRateType: null,
  };
}
