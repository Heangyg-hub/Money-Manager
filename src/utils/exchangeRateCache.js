/** Client-side cache for ExchangeRate-API to reduce quota usage. */

const RATE_CACHE_KEY = "exr_live_rate_v1";
const QUOTA_CACHE_KEY = "exr_quota_v1";
const RATE_TTL_MS = 24 * 60 * 60 * 1000;
const QUOTA_TTL_MS = 24 * 60 * 60 * 1000;

export const OFFLINE_KHR_RATES = {
  USD: 4000,
  THB: 118,
  EUR: 4500,
  GBP: 5200,
  JPY: 28,
  CNY: 570,
  KRW: 3,
  SGD: 3050,
  MYR: 900,
  VND: 0.16,
  KHR: 1,
};

function getApiKey() {
  return import.meta.env.VITE_EXCHANGE_RATE_API || "f587536d6b66bdd60f392b38";
}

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
    /* ignore quota / private mode */
  }
}

export function getOfflineKhrRate(currency) {
  return OFFLINE_KHR_RATES[currency] ?? 4000;
}

export function isRateCacheStale(entry, ttlMs = RATE_TTL_MS) {
  if (!entry?.fetchedAt) return true;
  return Date.now() - entry.fetchedAt > ttlMs;
}

export function isQuotaCacheStale(entry, ttlMs = QUOTA_TTL_MS) {
  if (!entry?.fetchedAt) return true;
  return Date.now() - entry.fetchedAt > ttlMs;
}

/** @returns {{ rate: number, currency: string, fetchedAt: number } | null} */
export function getCachedLiveRate(currency) {
  if (!currency || currency === "KHR") return null;
  const all = readJson(RATE_CACHE_KEY) || {};
  const entry = all[currency];
  if (!entry?.rate) return null;
  return entry;
}

function saveCachedLiveRate(currency, rate) {
  const all = readJson(RATE_CACHE_KEY) || {};
  all[currency] = { rate, currency, fetchedAt: Date.now() };
  writeJson(RATE_CACHE_KEY, all);
}

/** @returns {{ remaining: number, total: number, refreshDay: number, fetchedAt: number } | null} */
export function getCachedQuota() {
  const entry = readJson(QUOTA_CACHE_KEY);
  if (!entry?.remaining && entry?.remaining !== 0) return null;
  return entry;
}

function saveCachedQuota(quota) {
  writeJson(QUOTA_CACHE_KEY, { ...quota, fetchedAt: Date.now() });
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
 * Fetch live KHR rate for a base currency. Uses 24h cache unless force=true.
 * @returns {{ rate: number, fetchedAt: number, fromCache: boolean }}
 */
export async function fetchLiveKhrRate(currency, { force = false } = {}) {
  if (!currency || currency === "KHR") {
    return { rate: 1, fetchedAt: Date.now(), fromCache: true };
  }

  const cached = getCachedLiveRate(currency);
  if (!force && cached && !isRateCacheStale(cached)) {
    return { rate: cached.rate, fetchedAt: cached.fetchedAt, fromCache: true };
  }

  const apiKey = getApiKey();
  const res = await fetch(
    `https://v6.exchangerate-api.com/v6/${apiKey}/latest/${currency}`,
  );
  const data = await res.json();
  const rate = data?.conversion_rates?.KHR;
  if (rate) {
    saveCachedLiveRate(currency, rate);
    return { rate, fetchedAt: Date.now(), fromCache: false };
  }

  if (cached?.rate) {
    return { rate: cached.rate, fetchedAt: cached.fetchedAt, fromCache: true };
  }

  const fallback = getOfflineKhrRate(currency);
  return { rate: fallback, fetchedAt: Date.now(), fromCache: true };
}

/**
 * Fetch API quota. Uses 24h cache unless force=true. Counts against quota.
 * @returns {{ remaining: number, total: number, refreshDay: number, fetchedAt: number } | null}
 */
export async function fetchApiQuota({ force = false } = {}) {
  const cached = getCachedQuota();
  if (!force && cached && !isQuotaCacheStale(cached)) {
    return cached;
  }

  try {
    const apiKey = getApiKey();
    const res = await fetch(`https://v6.exchangerate-api.com/v6/${apiKey}/quota`);
    const data = await res.json();
    if (data?.result === "success") {
      const quota = {
        remaining: data.requests_remaining,
        total: data.plan_quota,
        refreshDay: data.refresh_day_of_month,
        fetchedAt: Date.now(),
      };
      saveCachedQuota(quota);
      return quota;
    }
  } catch (e) {
    console.error("Failed to fetch API quota", e);
  }

  return cached;
}
