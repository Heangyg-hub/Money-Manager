import { useState, useEffect, useCallback, useMemo } from "react";
import { resolveExchangeRates } from "../utils/exchangeRateCache";

export function useExchangeRates({ salaryInfo, activeView }) {
  const [globalExchangeRate, setGlobalExchangeRate] = useState(null);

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
      console.error("Failed to fetch exchange rate settings", err);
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

  const resolvedRates = resolveExchangeRates({
    adminSetting: globalExchangeRate,
    salaryInfo,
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
    effectiveBuyRate: resolvedRates.buyRate,
    effectiveSellRate: resolvedRates.sellRate,
    effectiveKhrRate: resolvedRates.displayRate,
    isCustomRateActive: resolvedRates.isCustomActive,
    adminBanks,
  };
}
