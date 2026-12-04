/** Client-side cache for Cambodia MEF official exchange-rate API. */

const RATE_CACHE_KEY = "mef_live_rate_v1";
const RATE_TTL_MS = 24 * 60 * 60 * 1000;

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

/** @returns {{ rate: number, currency: string, fetchedAt: number, validDate?: string | null } | null} */
export function getCachedLiveRate(currency) {
  if (!currency || currency === "KHR") return null;
  const all = readJson(RATE_CACHE_KEY) || {};
  const entry = all[currency];
  if (!entry?.rate) return null;
  return entry;
}

function saveCachedLiveRate(currency, rate, meta = {}) {
  const all = readJson(RATE_CACHE_KEY) || {};
  const entry = { rate, currency, fetchedAt: Date.now(), ...meta };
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
 * Fetch live KHR rate for a base currency from Cambodia MEF API. Uses 24h cache unless force=true.
 * @returns {Promise<{ rate: number, fetchedAt: number, validDate?: string | null, fromCache: boolean }>}
 */
export async function fetchLiveKhrRate(currency, { force = false } = {}) {
  if (!currency || currency === "KHR") {
    return { rate: 1, fetchedAt: Date.now(), fromCache: true };
  }

  const cached = getCachedLiveRate(currency);
  if (!force && cached && !isRateCacheStale(cached)) {
    return {
      rate: cached.rate,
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
      const rate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate / unit : null;
      if (rate) {
        const saved = saveCachedLiveRate(currency, rate, {
          validDate: entry?.valid_date ?? null,
        });
        return {
          rate: saved.rate,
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
      fetchedAt: cached.fetchedAt,
      validDate: cached.validDate ?? null,
      fromCache: true,
    };
  }

  const fallback = getOfflineKhrRate(currency);
  return { rate: fallback, fetchedAt: Date.now(), validDate: null, fromCache: true };
}
