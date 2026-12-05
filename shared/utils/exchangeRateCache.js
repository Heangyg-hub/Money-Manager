/** Client-side cache for Cambodia MEF official exchange-rate API. */

const RATE_CACHE_KEY = "mef_live_rate_v1";
const RATE_TTL_MS = 24 * 60 * 60 * 1000;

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

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore cache write errors / private mode */
  }
}

export function getOfflineKhrRate(currency) {
  return OFFLINE_KHR_RATES[currency] ?? 4000;
}

export function isRateCacheStale(entry, ttlMs = RATE_TTL_MS) {
  if (!entry?.fetchedAt) return true;
  return Date.now() - entry.fetchedAt > ttlMs;
}

/** @returns {{ rate: number, buyRate: number, sellRate: number, currency: string, fetchedAt: number, validDate?: string | null } | null} */
export function getCachedLiveRate(currency) {
  if (!currency || currency === "KHR") return null;
  const all = readJson(RATE_CACHE_KEY) || {};
  const entry = all[currency];
  if (!entry?.rate) return null;
  return {
    ...entry,
    buyRate: entry.buyRate > 0 ? entry.buyRate : entry.rate,
    sellRate: entry.sellRate > 0 ? entry.sellRate : entry.rate,
  };
}

function saveCachedLiveRate(currency, rate, meta = {}) {
  const all = readJson(RATE_CACHE_KEY) || {};
  const buyRate = meta.buyRate > 0 ? meta.buyRate : rate;
  const sellRate = meta.sellRate > 0 ? meta.sellRate : rate;
  const entry = { rate, buyRate, sellRate, currency, fetchedAt: Date.now(), ...meta };
  all[currency] = entry;
  writeJson(RATE_CACHE_KEY, all);
  return entry;
}

export function formatRateAge(fetchedAt) {
  if (!fetchedAt) return null;
  const mins = Math.floor((Date.now() - fetchedAt) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

/**
 * Fetch live KHR rate (mid, buy/bid, sell/ask) for a base currency from Cambodia MEF API.
 * Uses 24h cache unless force=true.
 * @returns {Promise<{ rate: number, buyRate: number, sellRate: number, fetchedAt: number, validDate?: string | null, fromCache: boolean }>}
 */
export async function fetchLiveKhrRate(currency, { force = false } = {}) {
  if (!currency || currency === "KHR") {
    return { rate: 1, buyRate: 1, sellRate: 1, fetchedAt: Date.now(), fromCache: true };
  }

  const cached = getCachedLiveRate(currency);
  if (!force && cached && !isRateCacheStale(cached)) {
    return {
      rate: cached.rate,
      buyRate: cached.buyRate,
      sellRate: cached.sellRate,
      fetchedAt: cached.fetchedAt,
      validDate: cached.validDate ?? null,
      fromCache: true,
    };
  }

  try {
    const res = await fetch(
      `https://data.mef.gov.kh/api/v1/realtime-api/exchange-rate?currency_id=${encodeURIComponent(currency)}`,
    );
    if (res.ok) {
      const json = await res.json();
      const entry = json?.data;
      const unit = Number(entry?.unit) || 1;
      const rawRate = Number(entry?.average ?? entry?.bid ?? entry?.ask);
      const rawBid = Number(entry?.bid ?? entry?.average ?? entry?.ask);
      const rawAsk = Number(entry?.ask ?? entry?.average ?? entry?.bid);
      const rate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate / unit : null;
      const buyRate = Number.isFinite(rawBid) && rawBid > 0 ? rawBid / unit : rate;
      const sellRate = Number.isFinite(rawAsk) && rawAsk > 0 ? rawAsk / unit : rate;
      if (rate) {
        const saved = saveCachedLiveRate(currency, rate, {
          buyRate,
          sellRate,
          validDate: entry?.valid_date ?? null,
        });
        return {
          rate: saved.rate,
          buyRate: saved.buyRate,
          sellRate: saved.sellRate,
          fetchedAt: saved.fetchedAt,
          validDate: saved.validDate,
          fromCache: false,
        };
      }
    }
  } catch (e) {
    console.error("Failed to fetch MEF exchange rate", e);
  }

  if (cached?.rate) {
    return {
      rate: cached.rate,
      buyRate: cached.buyRate,
      sellRate: cached.sellRate,
      fetchedAt: cached.fetchedAt,
      validDate: cached.validDate ?? null,
      fromCache: true,
    };
  }

  const fallback = getOfflineKhrRate(currency);
  return {
    rate: fallback,
    buyRate: fallback,
    sellRate: fallback,
    fetchedAt: Date.now(),
    validDate: null,
    fromCache: true,
  };
}

/**
 * Single source of truth for effective Buy (USD->KHR) and Sell (KHR->USD) rates.
 * Global adminSetting takes precedence when provided; falls back to salaryInfo for backward compatibility.
 */
export function resolveExchangeRates({ adminSetting = null, salaryInfo = {}, liveRates = {}, currency = "USD" }) {
  const activeCurrency = salaryInfo?.currency || currency || "USD";
  const offlineFallback = getOfflineKhrRate(activeCurrency);
  const source = adminSetting || salaryInfo || {};

  const customBuy = Number(source.customBuyRate) || 0;
  const customSell = Number(source.customSellRate) || 0;
  const customLegacy = Number(source.customKhrRate) || 0;
  const hasCustom = customBuy > 0 || customSell > 0 || customLegacy > 0;
  const isCustomActive = Boolean(source.useCustomRate && hasCustom);

  const resolvedCustomBuy = customBuy || customLegacy || customSell || 0;
  const resolvedCustomSell = customSell || customLegacy || customBuy || 0;

  const liveMid = Number(liveRates.rate) || 0;
  const resolvedLiveBuy = Number(liveRates.buyRate) || liveMid || offlineFallback;
  const resolvedLiveSell = Number(liveRates.sellRate) || liveMid || offlineFallback;

  const buyRate = isCustomActive ? resolvedCustomBuy : resolvedLiveBuy;
  const sellRate = isCustomActive ? resolvedCustomSell : resolvedLiveSell;

  return {
    buyRate,
    sellRate,
    /** Honest spending-power display rate: KHR you actually get when spending your USD. */
    displayRate: buyRate,
    isCustomActive,
    customBuy: resolvedCustomBuy,
    customSell: resolvedCustomSell,
    liveBuy: resolvedLiveBuy,
    liveSell: resolvedLiveSell,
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
