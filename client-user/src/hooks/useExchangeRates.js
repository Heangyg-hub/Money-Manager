import { useState, useEffect, useCallback, useMemo } from "react";
import {
  fetchLiveKhrRate,
  getCachedLiveRate,
  getOfflineKhrRate,
  resolveExchangeRates,
} from "../utils/exchangeRateCache";

export function useExchangeRates({ salaryInfo, activeView, push }) {
  const [liveRates, setLiveRates] = useState({ rate: 0, buyRate: 0, sellRate: 0 });
  const [globalExchangeRate, setGlobalExchangeRate] = useState(null);
  const [liveRateFetchedAt, setLiveRateFetchedAt] = useState(null);
  const [liveRateValidDate, setLiveRateValidDate] = useState(null);
  const [rateRefreshing, setRateRefreshing] = useState(false);

  const fetchGlobalExchangeRate = useCallback(async () => {
    try {
      const res = await fetch("/api/exchange-rate");
      if (res.ok) {
        const data = await res.json();
        setGlobalExchangeRate({
          useCustomRate: Boolean(data.useCustomRate),
          customBuyRate: Number(data.customBuyRate) || 0,
          customSellRate: Number(data.customSellRate) || 0,
          banks: Array.isArray(data.banks) ? data.banks : [],
          updatedAt: data.updatedAt || null,
        });
      }
    } catch (err) {
      console.error("Failed to fetch global exchange rate", err);
    }
  }, []);

  useEffect(() => {
    fetchGlobalExchangeRate();
  }, [fetchGlobalExchangeRate]);

  useEffect(() => {
    if (activeView === "exchange" || activeView === "expenses") {
      fetchGlobalExchangeRate();
    }
  }, [activeView, fetchGlobalExchangeRate]);

  // Hydrate live rate from cache (no API call)
  useEffect(() => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    const cached = getCachedLiveRate(salaryInfo.currency);
    if (cached?.rate) {
      setLiveRates({
        rate: cached.rate,
        buyRate: cached.buyRate ?? cached.rate,
        sellRate: cached.sellRate ?? cached.rate,
      });
      setLiveRateFetchedAt(cached.fetchedAt);
      setLiveRateValidDate(cached.validDate ?? null);
    } else {
      const offline = getOfflineKhrRate(salaryInfo.currency);
      setLiveRates({ rate: offline, buyRate: offline, sellRate: offline });
      setLiveRateFetchedAt(null);
      setLiveRateValidDate(null);
    }
  }, [salaryInfo.currency]);

  // Auto-fetch live rate only when using API rate and cache is stale
  const useCustomFromAdmin = globalExchangeRate
    ? Boolean(globalExchangeRate.useCustomRate)
    : Boolean(salaryInfo.useCustomRate);

  useEffect(() => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    if (useCustomFromAdmin) return;

    const cached = getCachedLiveRate(salaryInfo.currency);
    if (
      cached?.rate &&
      cached.fetchedAt &&
      Date.now() - cached.fetchedAt < 24 * 60 * 60 * 1000
    ) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { rate, buyRate, sellRate, fetchedAt, validDate } =
          await fetchLiveKhrRate(salaryInfo.currency);
        if (!cancelled && rate) {
          setLiveRates({
            rate,
            buyRate: buyRate ?? rate,
            sellRate: sellRate ?? rate,
          });
          setLiveRateFetchedAt(fetchedAt);
          setLiveRateValidDate(validDate ?? null);
        }
      } catch (err) {
        console.error("Failed to fetch live KHR rate", err);
        if (!cancelled) {
          const offline = getOfflineKhrRate(salaryInfo.currency);
          setLiveRates({ rate: offline, buyRate: offline, sellRate: offline });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [salaryInfo.currency, useCustomFromAdmin]);

  const handleRefreshLiveRate = useCallback(async () => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    setRateRefreshing(true);
    try {
      const { rate, buyRate, sellRate, fetchedAt, validDate, fromCache } =
        await fetchLiveKhrRate(salaryInfo.currency, { force: true });
      if (rate && !fromCache) {
        setLiveRates({
          rate,
          buyRate: buyRate ?? rate,
          sellRate: sellRate ?? rate,
        });
        setLiveRateFetchedAt(fetchedAt);
        setLiveRateValidDate(validDate ?? null);
        push("Live rate updated", "success");
      } else {
        push("Could not refresh live rate", "error");
      }
    } catch (err) {
      console.error("Failed to refresh live rate", err);
      push("Could not refresh live rate", "error");
    } finally {
      setRateRefreshing(false);
    }
  }, [salaryInfo.currency, push]);

  const resolvedRates = resolveExchangeRates({
    adminSetting: globalExchangeRate,
    salaryInfo,
    liveRates,
  });

  const adminBanks = useMemo(() => {
    const banks = globalExchangeRate?.banks;
    return Array.isArray(banks)
      ? banks.filter((b) => b && b.isActive !== false)
      : [];
  }, [globalExchangeRate]);

  return {
    globalExchangeRate,
    setGlobalExchangeRate,
    liveRateFetchedAt,
    liveRateValidDate,
    rateRefreshing,
    handleRefreshLiveRate,
    effectiveBuyRate: resolvedRates.buyRate,
    effectiveSellRate: resolvedRates.sellRate,
    effectiveKhrRate: resolvedRates.displayRate,
    isCustomRateActive: resolvedRates.isCustomActive,
    adminBanks,
  };
}
