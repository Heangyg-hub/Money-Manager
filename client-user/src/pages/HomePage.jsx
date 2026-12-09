import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import SalarySetup, {
  bimonthlyRangeLabels,
  getBimonthlyPeriod,
} from "../components/SalarySetup";
import ClaimSalaryButton from "../components/ClaimSalaryButton";
import { DonutChart, WeeklyBarChart } from "../components/Charts";
import CATEGORIES from "../components/categories";
import Sidebar from "@shared/components/Sidebar";
import ProfileAvatar from "@shared/components/ProfileAvatar";
import ProfileModal from "@shared/components/ProfileModal";
import SidebarStorage from "../components/SidebarStorage";
import CurrencyBankPage from "./CurrencyBankPage";
import GoalsView, { GoalsHeaderToggle } from "../components/GoalsView";
import AbaBalanceView from "../components/AbaBalanceView";
import {
  AddExpenseIcon,
  AccountsIcon,
  GoalsIcon,
  MefRateIcon,
  RulePieIcon,
  HistoryIcon,
  XmasAddExpenseIcon,
  XmasAccountsIcon,
  XmasGoalsIcon,
  XmasMefRateIcon,
  XmasRulePieIcon,
  XmasHistoryIcon,
  NagaAddExpenseIcon,
  NagaAccountsIcon,
  NagaGoalsIcon,
  NagaMefRateIcon,
  NagaRulePieIcon,
  NagaHistoryIcon,
  ServiceTile,
} from "../components/ServiceIcons";
import { useAuth } from "@shared/context/AuthContext";
import { useTheme } from "@shared/context/ThemeContext";
import { useLanguage } from "@shared/context/LanguageContext";
import Snowfall, { XmasCardSnowCap } from "../components/Snowfall";
import XmasLightsParade from "../components/XmasLightsParade";
import {
  BudgetCardSkeleton,
  ChartSkeleton,
  ExpenseListSkeleton,
  FormulaPlanSkeleton,
  SummaryBarSkeleton,
} from "../components/DataSkeletons";
import {
  netPeriodDepositedByCategory,
  detectBankWalletCategoryLegacyHome,
} from "../utils/bankEnvelopePeriod";
import {
  convertExpenseAmount,
  fetchLiveKhrRate,
  formatRateAge,
  getCachedLiveRate,
  getOfflineKhrRate,
  resolveExchangeRates,
} from "../utils/exchangeRateCache";
import { APP_LOGO } from "@shared/constants/branding";
import {
  buildPeriodKey,
  filterExpensesForPeriod,
  getActivePayPeriod,
  getPeriodBounds,
  periodLabelFor,
  resolveBudgetPeriodView,
} from "../utils/payPeriod";
import SpendingPredictions from "../components/SpendingPredictions";
import ExchangeRatesView from "../components/ExchangeRatesView";
import QrCodeModal from "../components/QrCodeModal";
import QrNotificationsModal from "../components/QrNotificationsModal";
import OnboardingWizard from "../components/OnboardingWizard";
import { SHAKE_ACTIONS, useShakeAction } from "../utils/useShakeAction";
import { PAY_SOUND_VOICES, usePaySound } from "../utils/usePaySound";
import {
  analyzeExpenseAffordability,
  computeWalletBalances,
  envelopeLeftover,
  BUDGET_BUCKET_META,
} from "../utils/expenseAffordability";

import AddExpenseView from "../components/AddExpenseView";
import NagaHeroEmblem from "../components/NagaHeroEmblem";
import { MONTHS, fmtAmount, fmtKHR, fmtDate, todayISO, dateToLocalKey } from "../utils/formatters";
import { ConfirmDialog, ExpenseConfirmDialog, ReceivedMoneyDialog } from "../components/HomeDialogs";
import { BudgetCard, PaycheckPlanPanel, SummaryBar } from "../components/BudgetWidgets";

let _notifId = 0;
function useNotifications() {
  const [notifs, setNotifs] = useState([]);
  const push = useCallback((msg, kind = "success") => {
    const id = ++_notifId;
    setNotifs((n) => [...n, { id, msg, kind }]);
    setTimeout(() => setNotifs((n) => n.filter((x) => x.id !== id)), 3000);
  }, []);
  return { notifs, push };
}
/* ══════════════════════════════════════
   MAIN HOME PAGE
══════════════════════════════════════ */
const VIEW_TO_PATH = {
  dashboard: "/",
  expenses: "/expenses",
  bank: "/accounts",
  goals: "/goals",
  history: "/history",
  formula: "/plan",
  balance: "/balance",
  analytics: "/analytics",
  exchange: "/exchange-rate",
  profile: "/profile",
};

const PATH_TO_VIEW = Object.fromEntries(
  Object.entries(VIEW_TO_PATH).map(([view, path]) => [path, view]),
);

function parseGoalsPlayId(pathname) {
  const match = String(pathname || "").match(/^\/goals\/([^/]+)\/play\/?$/);
  return match ? decodeURIComponent(match[1]) : null;
}

function resolveInitialView() {
  if (typeof window !== "undefined") {
    const cleanPath = window.location.pathname.replace(/\/+$/, "") || "/";
    if (cleanPath === "/login") return "dashboard";
    if (parseGoalsPlayId(cleanPath)) return "goals";
    if (PATH_TO_VIEW[cleanPath]) return PATH_TO_VIEW[cleanPath];
  }
  const saved = localStorage.getItem("activeView");
  return saved && VIEW_TO_PATH[saved] ? saved : "dashboard";
}

function resolveInitialPlayGoalId() {
  if (typeof window === "undefined") return null;
  return parseGoalsPlayId(window.location.pathname);
}

export default function HomePage() {
  const { user, isAdmin, logout, updateProfile, refreshUser } = useAuth();
  const { theme } = useTheme();
  const { t } = useLanguage();
  const now = new Date();

  const [payrollGate, setPayrollGate] = useState(null);

  const [month, setMonth] = useState(() => now.getMonth());
  const [year, setYear] = useState(() => now.getFullYear());
  const [bimonthlyPeriod, setBimonthlyPeriod] = useState(() => {
    return getBimonthlyPeriod(now).period;
  });

  const [salaryInfo, setSalaryInfo] = useState({
    salary: 0,
    currency: "USD",
    symbol: "$",
    payrollType: "monthly",
    showKHR: false,
    customKhrRate: 0,
    customBuyRate: 0,
    customSellRate: 0,
    useCustomRate: false,
  });
  const [expenses, setExpenses] = useState([]);
  const [bankEntries, setBankEntries] = useState([]);
  const [sortField, setSortField] = useState("date");
  const [sortDir, setSortDir] = useState("desc");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({});
  const [expenseTab, setExpenseTab] = useState("add");
  /** When set (YYYY-MM-DD), list and spend totals use only that day within the current period/month. */
  const [expenseDayFilterKey, setExpenseDayFilterKey] = useState(null);
  const [expensePage, setExpensePage] = useState(1);
  const [expensePageSize, setExpensePageSize] = useState(10);
  const [activeView, setActiveView] = useState(resolveInitialView);
  const [playGoalId, setPlayGoalId] = useState(resolveInitialPlayGoalId);
  const skipPushRef = useRef(false);
  const [hideSalary, setHideSalary] = useState(
    () => localStorage.getItem("hideSalary") === "true",
  );

  useEffect(() => {
    localStorage.setItem("activeView", activeView);
    if (typeof window === "undefined") return;
    window.scrollTo(0, 0);
    document.querySelector(".main-content")?.scrollTo?.(0, 0);
    const targetPath =
      activeView === "goals" && playGoalId
        ? `/goals/${encodeURIComponent(playGoalId)}/play`
        : VIEW_TO_PATH[activeView] || "/";
    const currentPath = window.location.pathname.replace(/\/+$/, "") || "/";
    if (skipPushRef.current) {
      skipPushRef.current = false;
      return;
    }
    if (currentPath !== targetPath) {
      window.history.pushState({ view: activeView, playGoalId }, "", targetPath);
    }
  }, [activeView, playGoalId]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const onPopState = () => {
      const cleanPath = window.location.pathname.replace(/\/+$/, "") || "/";
      const nextPlayId = parseGoalsPlayId(cleanPath);
      const nextView = nextPlayId ? "goals" : PATH_TO_VIEW[cleanPath] || "dashboard";
      skipPushRef.current = true;
      setPlayGoalId(nextPlayId);
      setActiveView(nextView);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Prevent mobile PWA soft-keyboard dismissal from leaving the root viewport shifted upward
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let timer = null;
    const resetRootScroll = () => {
      if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) {
        window.scrollTo(0, 0);
      }
    };
    const onFocusOut = () => {
      clearTimeout(timer);
      timer = setTimeout(resetRootScroll, 120);
    };
    const vv = window.visualViewport;
    document.addEventListener("focusout", onFocusOut);
    vv?.addEventListener?.("resize", onFocusOut);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("focusout", onFocusOut);
      vv?.removeEventListener?.("resize", onFocusOut);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem("hideSalary", hideSalary);
  }, [hideSalary]);

  const [liveRates, setLiveRates] = useState({ rate: 0, buyRate: 0, sellRate: 0 });
  const [globalExchangeRate, setGlobalExchangeRate] = useState(null);
  const [liveRateFetchedAt, setLiveRateFetchedAt] = useState(null);
  const [liveRateValidDate, setLiveRateValidDate] = useState(null);
  const [rateRefreshing, setRateRefreshing] = useState(false);

  // Load admin-managed global exchange rate settings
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
    if (cached?.rate && cached.fetchedAt && Date.now() - cached.fetchedAt < 24 * 60 * 60 * 1000) {
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const { rate, buyRate, sellRate, fetchedAt, validDate } = await fetchLiveKhrRate(salaryInfo.currency);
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

  // Smart dual-rate with bank Buy (USD->KHR) and Sell (KHR->USD), controlled by admin
  const resolvedRates = resolveExchangeRates({
    adminSetting: globalExchangeRate,
    salaryInfo,
    liveRates,
  });
  const effectiveBuyRate = resolvedRates.buyRate;
  const effectiveSellRate = resolvedRates.sellRate;
  const effectiveKhrRate = resolvedRates.displayRate;
  const isCustomRateActive = resolvedRates.isCustomActive;
  const adminBanks = useMemo(
    () =>
      Array.isArray(globalExchangeRate?.banks)
        ? globalExchangeRate.banks.filter((b) => b && b.isActive !== false)
        : [],
    [globalExchangeRate?.banks],
  );

  /* form state */
  const [form, setForm] = useState({
    desc: "",
    amount: "",
    currency: "USD",
    category: "groceries",
    date: todayISO(),
  });
  const [adding, setAdding] = useState(false);
  const [pendingExpenseConfirm, setPendingExpenseConfirm] = useState(null);
  const [pendingVaultMoveTarget, setPendingVaultMoveTarget] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [qrModalMode, setQrModalMode] = useState("my-qr");
  const [goalsAddTick, setGoalsAddTick] = useState(0);
  const [todayHistoryTick, setTodayHistoryTick] = useState(0);
  const onboardingKey = `mm_onboarding_done:${user?.id || user?._id || user?.username || "anon"}`;
  const [onboardingDismissed, setOnboardingDismissed] = useState(() => {
    try {
      return localStorage.getItem(onboardingKey) === "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      setOnboardingDismissed(localStorage.getItem(onboardingKey) === "1");
    } catch {
      setOnboardingDismissed(false);
    }
  }, [onboardingKey]);

  const finishOnboarding = useCallback(() => {
    setOnboardingDismissed(true);
    try {
      localStorage.setItem(onboardingKey, "1");
    } catch {
      // Ignore storage errors
    }
  }, [onboardingKey]);
  const [qrHistoryOpen, setQrHistoryOpen] = useState(false);
  const [qrNotifData, setQrNotifData] = useState({ unreadCount: 0, items: [] });
  const [receivedQueue, setReceivedQueue] = useState([]);
  const [qrResponding, setQrResponding] = useState(false);
  const qrAnnouncedKey = `mm_announced_qr_ids:${user?.id || user?._id || user?.username || "anon"}`;
  const announcedQrIdsRef = useRef(null);
  if (announcedQrIdsRef.current === null) {
    try {
      const saved = JSON.parse(localStorage.getItem(qrAnnouncedKey) || "[]");
      announcedQrIdsRef.current = new Set(Array.isArray(saved) ? saved : []);
    } catch {
      announcedQrIdsRef.current = new Set();
    }
  }
  const [loading, setLoading] = useState(true);

  const { notifs, push } = useNotifications();

  const triggerShakeFeature = useCallback((actionId) => {
    switch (actionId) {
      case "scan":
        setQrModalMode("scan");
        setQrModalOpen(true);
        break;
      case "my-qr":
        setQrModalMode("my-qr");
        setQrModalOpen(true);
        break;
      case "add-expense":
        setActiveView("expenses");
        setExpenseTab("add");
        break;
      case "analytics":
      case "balance":
      case "bank":
      case "goals":
      case "exchange":
        setActiveView(actionId);
        break;
      default:
        break;
    }
  }, []);

  const {
    shakeAction,
    setShakeAction,
    motionPermission,
  } = useShakeAction({
    userId: user?.id || user?._id || user?.username,
    enabled: Boolean(user),
    onTrigger: triggerShakeFeature,
  });

  const {
    paySound,
    khmerVoiceAvailable,
    togglePaySound,
    togglePaySoundQr,
    setVoiceType: setPaySoundVoiceType,
    speakPaymentAlert,
    testPaySound,
  } = usePaySound({
    userId: user?.id || user?._id || user?.username,
  });

  const handleRefreshLiveRate = useCallback(async () => {
    if (!salaryInfo.currency || salaryInfo.currency === "KHR") return;
    setRateRefreshing(true);
    try {
      const { rate, buyRate, sellRate, fetchedAt, validDate, fromCache } = await fetchLiveKhrRate(salaryInfo.currency, { force: true });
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

  // Removed: useEffect that synced form date to selected month/year
  // Now the date field always defaults to today (todayISO())

  /* load from API */
  const fetchSalary = useCallback(async (m, y) => {
    try {
      const res = await fetch(`/api/salary?month=${m}&year=${y}`);
      if (res.ok) {
        const salaryData = await res.json();
        if (salaryData && Object.keys(salaryData).length > 0) {
          const pType = salaryData.payrollType || "monthly";
          setSalaryInfo({
            salary: salaryData.salary || 0,
            currency: salaryData.currency || "USD",
            symbol: salaryData.symbol || "$",
            payrollType: pType,
            showKHR: salaryData.showKHR || false,
            customKhrRate: salaryData.customKhrRate || 0,
            customBuyRate: salaryData.customBuyRate || 0,
            customSellRate: salaryData.customSellRate || 0,
            useCustomRate: salaryData.useCustomRate || false,
          });
          setForm((f) => ({ ...f, currency: salaryData.currency || "USD" }));
          return pType;
        }
      }
    } catch (err) {
      console.error("Failed to fetch salary:", err);
    }
    return "monthly";
  }, []);

  const refreshPayrollGate = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        viewYear: String(year),
        viewMonth: String(month),
        viewBimonthlyPeriod: bimonthlyPeriod || "A",
        today: todayISO(),
      });
      const res = await fetch(`/api/payroll/claim-status?${params}`);
      if (res.ok) setPayrollGate(await res.json());
    } catch (err) {
      console.error("Payroll gate:", err);
    }
  }, [year, month, bimonthlyPeriod]);

  /* load from API */
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const expensesRes = await fetch("/api/expenses");
        if (expensesRes.ok) {
          const expensesData = await expensesRes.json();
          if (Array.isArray(expensesData)) setExpenses(expensesData);
        }
        const bankRes = await fetch("/api/bank");
        if (bankRes.ok) {
          const bankData = await bankRes.json();
          if (Array.isArray(bankData)) setBankEntries(bankData);
        }
        await fetchSalary(month, year);
        await refreshPayrollGate();
      } catch (err) {
        console.error("Failed to fetch data:", err);
      } finally {
        setTimeout(() => setLoading(false), 800); // Slight delay for smooth transition
      }
    }
    fetchData();
  }, [month, year, fetchSalary, refreshPayrollGate]);

  const handleSalarySave = async (newSalaryInfo) => {
    try {
      const payload = { ...newSalaryInfo, month, year };
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save salary info");
      const data = await res.json();
      setSalaryInfo({
        ...newSalaryInfo,
        ...data,
      });

      push("Salary info updated", "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  const handleToggleKHR = async () => {
    const newVal = !salaryInfo.showKHR;
    const updated = { ...salaryInfo, showKHR: newVal };
    setSalaryInfo(updated);
    try {
      const payload = { ...updated, month, year };
      const res = await fetch("/api/salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to save preference");
      push(`Khmer Riel (KHR) display ${newVal ? 'enabled' : 'disabled'}`, "success");
    } catch (err) {
      push(err.message, "error");
    }
  };

  /* derived — budget uses last claimed period until new paycheck is claimed */
  const symbol = salaryInfo.symbol || "$";

  // Poll QR received notifications + history so incoming payments notify live
  const fetchQrNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/bank/qr-notifications");
      if (!res.ok) return;
      const data = await res.json();
      setQrNotifData({
        unreadCount: Number(data.unreadCount) || 0,
        items: Array.isArray(data.items) ? data.items : [],
      });

      const unread = Array.isArray(data.unreadItems) ? data.unreadItems : [];
      const fresh = unread.filter((item) => !announcedQrIdsRef.current.has(item.id));
      if (fresh.length > 0) {
        fresh.forEach((item) => {
          announcedQrIdsRef.current.add(item.id);
        });
        setReceivedQueue((prev) => [...prev, ...fresh]);
        try {
          const recentIds = Array.from(announcedQrIdsRef.current).slice(-100);
          localStorage.setItem(qrAnnouncedKey, JSON.stringify(recentIds));
        } catch {
          // Ignore storage quota errors
        }
        const latestQr = fresh[0];
        if (latestQr) {
          speakPaymentAlert({
            amount: latestQr.amount,
            symbol,
            label: latestQr.label,
            isQr: true,
          });
        }
        const bankRes = await fetch("/api/bank");
        if (bankRes.ok) {
          const bankData = await bankRes.json();
          if (Array.isArray(bankData)) setBankEntries(bankData);
        }
      }
    } catch {
      // Ignore background poll errors
    }
  }, [push, qrAnnouncedKey, speakPaymentAlert, symbol]);

  useEffect(() => {
    fetchQrNotifications();
    const timer = setInterval(fetchQrNotifications, 15000);
    const onFocus = () => fetchQrNotifications();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [fetchQrNotifications]);

  const handleRespondReceivedQr = useCallback(async (action) => {
    const current = receivedQueue[0];
    if (!current || qrResponding) return;
    setQrResponding(true);
    try {
      const res = await fetch(`/api/bank/qr-notifications/${current.id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        push(data.error || "Failed to process transfer response.", "error");
        return;
      }

      setReceivedQueue((prev) => prev.slice(1));
      setQrNotifData((prev) => ({
        unreadCount: Math.max(0, (prev.unreadCount || 1) - 1),
        items:
          action === "reject"
            ? prev.items.filter((i) => i.id !== current.id)
            : prev.items.map((i) => (i.id === current.id ? { ...i, seen: true, transferStatus: "accepted" } : i)),
      }));

      if (action === "reject") {
        const bankRes = await fetch("/api/bank");
        if (bankRes.ok) {
          const bankData = await bankRes.json();
          if (Array.isArray(bankData)) setBankEntries(bankData);
        }
        push("Transfer rejected. Money returned to sender's bank.", "info");
      } else {
        push("Transfer confirmed in your Life Vault.", "success");
      }
    } catch {
      push("Network error while responding to transfer.", "error");
    } finally {
      setQrResponding(false);
    }
  }, [push, qrResponding, receivedQueue]);

  const handleOpenQrHistory = async () => {
    setQrHistoryOpen(true);
    await fetchQrNotifications();
    if (qrNotifData.unreadCount > 0) {
      try {
        await fetch("/api/bank/qr-notifications/mark-seen", { method: "POST" });
        setQrNotifData((prev) => ({
          unreadCount: 0,
          items: prev.items.map((i) => ({ ...i, seen: true })),
        }));
      } catch {
        // Ignore mark-seen errors
      }
    }
  };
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
    !loading &&
    (payrollGate !== null || !isBimonthly || monthlySalary <= 0);
  const budgetYear = budgetPeriod.year;
  const budgetMonth = budgetPeriod.month;
  const budgetBimonthly = budgetPeriod.bimonthlyPeriod;
  const periodLockedUntilClaim = budgetPeriod.lockedToLastClaimed;

  /** Header period controls always reflect the live pay period (Period B → month of the 9th). */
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
  let salary = effectivePaycheck;
  let daysLeft = 0;

  if (isBimonthly) {
    const bounds = getPeriodBounds("bimonthly", budgetYear, budgetMonth, budgetBimonthly, payDays);
    periodInfo = {
      label: periodLabelFor("bimonthly", budgetYear, budgetMonth, budgetBimonthly, payDays),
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

  const calendarPeriodStart =
    isBimonthly && periodInfo
      ? periodInfo.start
      : new Date(budgetYear, budgetMonth, 1);
  const earlyStartDate = earlyClaimInfo?.actualPayDate
    ? new Date(`${earlyClaimInfo.actualPayDate}T00:00:00`)
    : null;
  const periodStartDate =
    earlyStartDate && !Number.isNaN(earlyStartDate.getTime()) && earlyStartDate < calendarPeriodStart
      ? earlyStartDate
      : calendarPeriodStart;
  const periodEndDate =
    isBimonthly && periodInfo
      ? periodInfo.end
      : new Date(budgetYear, budgetMonth + 1, 0);
  const periodDayMinKey = dateToLocalKey(periodStartDate);
  const periodDayMaxKey = dateToLocalKey(periodEndDate);

  const todayKey = todayISO();
  /** Do not allow picking calendar days after today while still respecting period end. */
  const periodDayPickerMaxKey =
    todayKey < periodDayMinKey
      ? periodDayMaxKey
      : todayKey <= periodDayMaxKey
        ? todayKey
        : periodDayMaxKey;

  useEffect(() => {
    const t = todayISO();
    if (t >= periodDayMinKey && t <= periodDayMaxKey) {
      setExpenseDayFilterKey(t);
    } else {
      setExpenseDayFilterKey(null);
    }
  }, [budgetMonth, budgetYear, salaryInfo.payrollType, budgetBimonthly, periodDayMinKey, periodDayMaxKey]);

  const filteredExpenses = expenseDayFilterKey
    ? activeExpenses.filter((e) => e.date === expenseDayFilterKey)
    : activeExpenses;
  const expenseCountLabel = expenseDayFilterKey
    ? `${filteredExpenses.length} transaction${filteredExpenses.length === 1 ? "" : "s"} on ${fmtDate(expenseDayFilterKey)}`
    : `${activeExpenses.length} transactions this ${isBimonthly ? "period" : "month"}`;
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

  /** Sum for the expense table footer (respects day filter when active). */
  const spentInExpenseView = filteredExpenses.reduce(
    (acc, e) => {
      acc[e.type] = (acc[e.type] || 0) + e.amount;
      return acc;
    },
    { needs: 0, wants: 0, savings: 0 },
  );
  const totalSpentInExpenseView =
    spentInExpenseView.needs +
    spentInExpenseView.wants +
    spentInExpenseView.savings;
  /** Total unspent from the paycheck (ignores bank deposits). */
  const grossUnspent = salary - totalSpent;

  // Calculate leftover by category and deposits for current period
  const periodLabel =
    isBimonthly && periodInfo ? periodInfo.label : `${MONTHS[budgetMonth]} ${budgetYear}`;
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

  /** Unspent allocation still available in envelopes (not yet moved to the bank).
   *  Clamp periodDeposits to >= 0: envelope-return withdrawals must not inflate remaining. */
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

  /** Summary bar remaining: never exceed grossUnspent so cross-category overspending
   *  is correctly reflected even when individual envelopes still show leftover. */
  const dashboardRemaining =
    grossUnspent < 0 ? grossUnspent : Math.min(grossUnspent, envelopeRemaining);

  // Period progress: total days and how many have passed
  const totalPeriodDays =
    isBimonthly && periodInfo
      ? periodInfo.days
      : new Date(budgetYear, budgetMonth + 1, 0).getDate();
  const dailyBudget =
    daysLeft > 0 ? dashboardRemaining / daysLeft : 0;

  /* sorting */
  const sortedExpenses = [...filteredExpenses].sort((a, b) => {
    let va = a[sortField],
      vb = b[sortField];
    if (sortField === "date") {
      va = va.replace(/-/g, "");
      vb = vb.replace(/-/g, "");
    }
    if (sortField === "amount") {
      va = Number(va);
      vb = Number(vb);
    }
    return sortDir === "asc" ? (va > vb ? 1 : -1) : va < vb ? 1 : -1;
  });

  const totalExpensePages = Math.max(
    1,
    Math.ceil(sortedExpenses.length / expensePageSize),
  );
  const currentExpensePage = Math.min(expensePage, totalExpensePages);
  const pageOffset = (currentExpensePage - 1) * expensePageSize;
  const pageItems = sortedExpenses.slice(
    pageOffset,
    pageOffset + expensePageSize,
  );

  useEffect(() => {
    setExpensePage(1);
  }, [expenseDayFilterKey, expensePageSize, filteredExpenses.length]);

  useEffect(() => {
    if (expensePage > totalExpensePages) setExpensePage(1);
  }, [totalExpensePages, expensePage]);

  function toggleSort(field) {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortField(field);
      setSortDir("desc");
    }
  }

  function buildExpensePayload(formData) {
    const cat = CATEGORIES.find((c) => c.id === formData.category);
    const defaultBank = adminBanks.find((b) => b.isDefault) || adminBanks[0] || null;
    const selectedBank = formData.bankId
      ? adminBanks.find((b) => String(b._id || b.name) === String(formData.bankId)) || defaultBank
      : isCustomRateActive
        ? defaultBank
        : null;
    const useBuyRate =
      selectedBank && selectedBank.buyRate > 0 ? Number(selectedBank.buyRate) : effectiveBuyRate;
    const useSellRate =
      selectedBank && selectedBank.sellRate > 0 ? Number(selectedBank.sellRate) : effectiveSellRate;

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
    let expPeriodLabel = "";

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
      exchangeRateUsed: formData.currency !== salaryInfo.currency ? Number(appliedRate) || 0 : 0,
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

  /* add expense — open bank-style confirmation first */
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
      setExpenseTab("add");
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

  /* delete */
  function askDelete(exp) {
    setConfirmDelete(exp);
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

  /* reset data (invoked after styled confirmation sheet in ProfileModal) */
  async function handleResetData() {
    const res = await fetch("/api/auth/reset-data", {
      method: "DELETE",
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || "Failed to reset data");
    }
    return res.json();
  }

  /* edit */
  function startEdit(exp) {
    setEditingId(exp.id);
    setEditValues({
      desc: exp.desc,
      amount: exp.originalAmount || exp.amount,
      currency: exp.originalCurrency || salaryInfo.currency || "USD",
      category: exp.category,
      date: exp.date,
    });
  }
  async function saveEdit(id) {
    const cat = CATEGORIES.find((c) => c.id === editValues.category);

    const { convertedAmount: finalAmount } = convertExpenseAmount({
      amount: editValues.amount,
      fromCurrency: editValues.currency,
      toCurrency: salaryInfo.currency,
      buyRate: effectiveBuyRate,
      sellRate: effectiveSellRate,
    });

    // Calculate period info for the backend reports
    const expDate = new Date(editValues.date + "T00:00:00");
    let expMonth = expDate.getMonth();
    let expYear = expDate.getFullYear();
    let expPeriodLabel = "";

    if (salaryInfo.payrollType === "bimonthly") {
      const p = getBimonthlyPeriod(expDate, payDays);
      expPeriodLabel = p.label;
      expMonth = p.end.getMonth();
      expYear = p.end.getFullYear();
    } else {
      expPeriodLabel = `${MONTHS[expMonth]} ${expYear}`;
    }

    const updatedData = {
      desc: editValues.desc,
      amount: finalAmount,
      originalAmount: Number(editValues.amount),
      originalCurrency: editValues.currency,
      category: editValues.category,
      categoryLabel: cat?.label || editValues.category,
      categoryIcon: cat?.icon || "💸",
      type: cat?.type || "needs",
      date: editValues.date,
      // Stamping for reports
      month: expMonth,
      year: expYear,
      periodLabel: expPeriodLabel,
    };

    try {
      const res = await fetch(`/api/expenses/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedData),
      });
      if (!res.ok) throw new Error("Failed to update");
      const updatedExp = await res.json();

      setExpenses((prev) =>
        prev.map((e) => (e.id === id ? { ...e, ...updatedExp } : e)),
      );
      setEditingId(null);
      push("Expense updated!", "success");
    } catch (err) {
      push(err.message, "error");
    }
  }

  const years = Array.from({ length: 5 }, (_, i) => now.getFullYear() - 2 + i);

  const renderBudgetSettings = () => (
    <div className="profile-budget-settings">
      <div className="header-period-row">
        <div className="budget-input-group">
          <label className="budget-input-label">Period Date</label>
          <input
            type="month"
            className="select-input"
            value={`${activeCalendarPeriod.year}-${String(activeCalendarPeriod.month + 1).padStart(2, "0")}`}
            disabled={isBimonthly || periodLockedUntilClaim}
            readOnly={isBimonthly}
            title={
              isBimonthly
                ? "Period date is set automatically from your pay schedule"
                : periodLockedUntilClaim
                  ? "Claim your paycheck to open the new pay period"
                  : undefined
            }
            onChange={(e) => {
              if (isBimonthly || periodLockedUntilClaim) return;
              const [y, m] = e.target.value.split("-");
              if (y && m) {
                setYear(Number(y));
                setMonth(Number(m) - 1);
              }
            }}
            style={{
              paddingRight: 12,
              backgroundImage: "none",
              cursor:
                isBimonthly || periodLockedUntilClaim
                  ? "not-allowed"
                  : undefined,
              opacity: isBimonthly || periodLockedUntilClaim ? 0.8 : 1,
            }}
          />
        </div>
        {isBimonthly && (
          <div className="budget-input-group">
            <label className="budget-input-label">Period (Auto)</label>
            <select
              className="select-input"
              value={activeCalendarPeriod.bimonthlyPeriod}
              disabled
              style={{ cursor: "not-allowed", opacity: 0.8 }}
            >
              <option value="A">{bimonthlyLabels.aRange}</option>
              <option value="B">{bimonthlyLabels.bRange}</option>
            </select>
          </div>
        )}
      </div>
      <div className="budget-input-group">
        <label className="budget-input-label">Salary</label>
        <div className="salary-control-row">
          <SalarySetup
            salary={salaryInfo.salary}
            currency={salaryInfo.currency}
            payrollType={salaryInfo.payrollType}
            payDay1={salaryInfo.payDay1}
            payDay2={salaryInfo.payDay2}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveKhrRate}
            onSave={handleSalarySave}
            hideSalary={hideSalary}
          />
          <button
            type="button"
            className="hide-salary-toggle"
            onClick={() => setHideSalary(!hideSalary)}
            title={hideSalary ? "Show Salary" : "Hide Salary"}
          >
            {hideSalary ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const renderBudgetOverviewAndAnalytics = () => (
    <>
      {/* BUDGET CARDS */}
      {(loading || !dashboardDataReady || salary > 0) && (
        <div>
          <div className="section-header-row">
            <p className="section-title" style={{ marginBottom: 0 }}>
              Budget Overview
              {!loading && isBimonthly && periodInfo && (
                <span className="section-period-tag">
                  {periodInfo.label}
                </span>
              )}
            </p>
          </div>
          <div className="budget-cards-grid">
            {loading || !dashboardDataReady ? (
              <>
                <BudgetCardSkeleton />
                <BudgetCardSkeleton />
                <BudgetCardSkeleton />
              </>
            ) : (
              <>
                {showBudgetCard("needs") && (
                  <BudgetCard
                    type="needs"
                    label="Needs"
                    icon="/image/wallet.png"
                    targetPct={50}
                    allocated={allocated.needs}
                    spent={spent.needs}
                    depositedThisPeriod={periodDeposits.needs || 0}
                    symbol={symbol}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                )}
                {showBudgetCard("wants") && (
                  <BudgetCard
                    type="wants"
                    label="Wants"
                    icon="/image/dog.png"
                    targetPct={30}
                    allocated={allocated.wants}
                    spent={spent.wants}
                    depositedThisPeriod={periodDeposits.wants || 0}
                    symbol={symbol}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                )}
                {showBudgetCard("savings") && (
                  <BudgetCard
                    type="savings"
                    label="Savings & Debt"
                    icon="/image/piggy-bank.png"
                    targetPct={20}
                    allocated={allocated.savings}
                    spent={spent.savings}
                    depositedThisPeriod={periodDeposits.savings || 0}
                    symbol={symbol}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* CHARTS */}
      <div>
        <p className="section-title">
          Analytics
          {!loading && periodInfo && (
            <span className="section-period-tag">{periodInfo.label}</span>
          )}
        </p>
        {dashboardDataReady && periodLockedUntilClaim && (
          <p
            style={{
              margin: "0 0 12px",
              fontSize: "0.85rem",
              color: "var(--text-muted, #94a3b8)",
            }}
          >
            Showing your previous period
            {periodInfo ? ` (${periodInfo.label})` : ""} — including
            spending you already recorded. Claim your paycheck to start the
            new period.
            {activeExpenses.length === 0 && (
              <> No expenses found for this period in your records.</>
            )}
          </p>
        )}
        <div className="charts-grid">
          {loading || !dashboardDataReady ? (
            <>
              <ChartSkeleton />
              <ChartSkeleton />
            </>
          ) : (
            <>
              <div className="chart-card">
                <div className="chart-card-title">Budget Breakdown</div>
                <div className="chart-card-sub">
                  50/30/20 Rule Distribution
                </div>
                <DonutChart
                  needs={spent.needs}
                  wants={spent.wants}
                  savings={spent.savings}
                  total={totalSpent}
                  symbol={symbol}
                  allocated={allocated}
                />
              </div>
              <div className="chart-card">
                <div className="chart-card-title">Weekly Spending</div>
                <div className="chart-card-sub">
                  Breakdown by category
                </div>
                <WeeklyBarChart
                  expenses={activeExpenses}
                  periodStart={
                    isBimonthly && periodInfo ? periodInfo.start : null
                  }
                  symbol={symbol}
                />
              </div>
            </>
          )}
        </div>
        {dashboardDataReady && expenses.length > 0 && salary > 0 && (
          <div style={{ marginTop: 24 }}>
            <SpendingPredictions
              expenses={expenses}
              symbol={symbol}
              forecastDays={totalPeriodDays}
              isBimonthly={isBimonthly}
              payrollType={salaryInfo.payrollType}
              periodLabel={periodInfo?.label}
              periodBudget={salary}
              showKHR={salaryInfo.showKHR}
              khrRate={effectiveKhrRate}
            />
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="app-container">
      <Snowfall />
      <Sidebar
        activeView={activeView}
        setActiveView={setActiveView}
        user={user}
        onLogout={logout}
        onResetAccount={handleResetData}
        hideMobileBottomNav
        renderExtra={(collapsed) => <SidebarStorage collapsed={collapsed} />}
        renderProfileSettings={renderBudgetSettings}
      />

      <div className="main-content">
        {/* NOTIFICATIONS */}
        <div className="notification-container">
          {notifs.map((n) => (
            <div key={n.id} className={`notification ${n.kind}`}>
              {n.kind === "success" ? "✅" : n.kind === "error" ? "❌" : "ℹ️"}{" "}
              {n.msg}
            </div>
          ))}
        </div>

        {/* CONFIRM DIALOG */}
        {confirmDelete && (
          <ConfirmDialog
            message={`"${confirmDelete.desc}" — ${fmtAmount(confirmDelete.amount, symbol)}`}
            onConfirm={doDelete}
            onCancel={() => setConfirmDelete(null)}
          />
        )}

        {pendingExpenseConfirm && (
          <ExpenseConfirmDialog
            preview={pendingExpenseConfirm.preview}
            fundingCheck={pendingExpenseConfirm.fundingCheck}
            exchangeRate={effectiveKhrRate}
            rateSourceLabel={
              isCustomRateActive
                ? "Custom bank rate"
                : "Live API rate"
            }
            symbol={symbol}
            salaryCurrency={salaryInfo.currency || "USD"}
            onConfirm={confirmAddExpense}
            onCancel={() => !adding && setPendingExpenseConfirm(null)}
            onGoToBank={goToCurrencyBankFromConfirm}
            confirming={adding}
          />
        )}

        <ReceivedMoneyDialog
          item={receivedQueue[0] || null}
          symbol={symbol}
          processing={qrResponding}
          onAccept={() => handleRespondReceivedQr("accept")}
          onReject={() => handleRespondReceivedQr("reject")}
        />

        <QrCodeModal
          open={qrModalOpen}
          initialMode={qrModalMode}
          onClose={() => setQrModalOpen(false)}
          displayName={user?.displayName || user?.username || "User"}
          username={user?.username || "user"}
          defaultCurrency={salaryInfo.currency || "USD"}
          symbol={symbol}
          walletBalances={walletBalances}
          periodAvailable={{
            needs: Math.max(0, envelopeLeftover(allocated.needs || 0, spent.needs || 0, periodDeposits.needs || 0)),
            wants: Math.max(0, envelopeLeftover(allocated.wants || 0, spent.wants || 0, periodDeposits.wants || 0)),
            savings: Math.max(0, envelopeLeftover(allocated.savings || 0, spent.savings || 0, periodDeposits.savings || 0)),
          }}
          periodMeta={{
            month: budgetMonth,
            year: budgetYear,
            periodLabel,
          }}
          buyRate={effectiveBuyRate}
          sellRate={effectiveSellRate}
          onTransferSuccess={(data, amountSent) => {
            if (data?.sentEntry) {
              setBankEntries((prev) => [data.sentEntry, ...prev]);
            }
            if (data?.sentExpense) {
              setExpenses((prev) => [data.sentExpense, ...prev]);
            }
            fetchQrNotifications();
            push(
              `Sent ${fmtAmount(amountSent, symbol)} to ${data?.recipient?.displayName || data?.recipient?.username || "recipient"}!`,
              "success",
            );
          }}
        />

        <QrNotificationsModal
          open={qrHistoryOpen}
          onClose={() => setQrHistoryOpen(false)}
          items={qrNotifData.items}
          salaryClaims={payrollGate?.claimHistory || []}
          symbol={symbol}
          currentUserName={user?.displayName || user?.username || "You"}
        />

        {/* MOBILE SUB-PAGE BACK BAR (< 1024px) */}
        {activeView !== "dashboard" && (
          <div className="mobile-subpage-bar">
            <button
              type="button"
              className="mobile-subpage-back"
              onClick={() => setActiveView("dashboard")}
            >
              <span>‹</span>
              <span>{t("home")}</span>
            </button>
            <span className="mobile-subpage-title">
              {activeView === "bank"
                ? t("subBank")
                : activeView === "expenses"
                  ? t("subExpenses")
                  : activeView === "goals"
                    ? t("subGoals")
                    : activeView === "history"
                      ? t("subHistory")
                      : activeView === "formula"
                        ? t("subFormula")
                        : activeView === "balance"
                          ? t("subBalance")
                          : activeView === "analytics"
                            ? t("subAnalytics")
                          : activeView === "profile"
                            ? t("subProfile")
                            : t("subExchange")}
            </span>
            {activeView === "goals" && (
              <GoalsHeaderToggle
                playGoalId={playGoalId}
                onChangePlayGoal={setPlayGoalId}
              />
            )}
            {activeView === "expenses" && (() => {
              const todayKey = todayISO();
              const todayCount = expenses.filter(
                (e) => String(e.date || "").slice(0, 10) === todayKey,
              ).length;
              return (
                <button
                  type="button"
                  className="addexp-today-btn"
                  style={{ marginLeft: "auto" }}
                  onClick={() => setTodayHistoryTick((n) => n + 1)}
                  title={t("todayHistory")}
                  aria-label={t("todayHistory")}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <polyline points="12 7 12 12 15.5 14" />
                  </svg>
                  {todayCount > 0 && (
                    <span className="addexp-today-badge">
                      {todayCount > 9 ? "9+" : todayCount}
                    </span>
                  )}
                </button>
              );
            })()}
          </div>
        )}

        {/* GLOBAL HEADER */}
        {!loading &&
          dashboardDataReady &&
          user &&
          Number(salaryInfo?.salary || 0) <= 0 &&
          expenses.length === 0 &&
          bankEntries.length === 0 &&
          !onboardingDismissed && (
            <OnboardingWizard
              user={user}
              onSaveProfile={updateProfile}
              onSaveSalary={handleSalarySave}
              onComplete={finishOnboarding}
              onSkip={finishOnboarding}
              onLogout={logout}
            />
          )}
        {activeView === "dashboard" && (
          <div className={`header ${activeView === "dashboard" ? "header--dashboard-desktop" : ""}`}>
            <div className="header-inner">
              <div className="header-brand">
                <div
                  style={{ display: "flex", alignItems: "center", gap: "12px" }}
                >
                  <img src={APP_LOGO} alt="" className="header-logo" />
                  <h1 className="header-title">
                    {activeView === "dashboard"
                      ? "My Finance Manager"
                      : "Expense Management"}
                  </h1>
                </div>
                <p className="header-subtitle">
                  {activeView === "dashboard"
                    ? "Track your spending using the 50/30/20 budget rule — Needs · Wants · Savings & Debt"
                    : "Manage your transactions and monitor your spending limits"}
                </p>
              </div>
              {activeView === "dashboard" && (
                <div className="header-controls">
                  <button
                    type="button"
                    className="aba-icon-btn aba-qr-trigger-btn aba-qr-hist-btn"
                    onClick={handleOpenQrHistory}
                    title="QR Transfer History"
                    aria-label="QR Transfer History"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                      <path d="M3 3v5h5" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                    {qrNotifData.unreadCount > 0 && (
                      <span className="aba-qr-unread-badge">
                        {qrNotifData.unreadCount > 9 ? "9+" : qrNotifData.unreadCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="aba-icon-btn aba-qr-trigger-btn"
                    onClick={() => {
                      setQrModalMode("my-qr");
                      setQrModalOpen(true);
                    }}
                    title="My QR Code"
                    aria-label="Open My QR Code"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <path d="M14 14h3v3h-3zM20 14v3M14 20h6v-3" />
                    </svg>
                  </button>
                  {!loading && salary > 0 && (
                    <ClaimSalaryButton
                      payrollType={salaryInfo.payrollType}
                      viewYear={budgetYear}
                      viewMonth={budgetMonth}
                      viewBimonthlyPeriod={budgetBimonthly}
                      push={push}
                      onClaimed={async (data) => {
                        const ap = data.activePeriod;
                        if (ap) {
                          setYear(ap.year);
                          setMonth(ap.month);
                          if (ap.bimonthlyPeriod) setBimonthlyPeriod(ap.bimonthlyPeriod);
                        }
                        await refreshPayrollGate();
                      }}
                    />
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DASHBOARD VIEW */}
        {activeView === "dashboard" && (
          <div className="dashboard-view">
            {/* ABA / AC STYLE MOBILE HOME (< 640px) */}
            <div className="aba-mobile-home">
              <div className="aba-mobile-topbar">
                <button
                  type="button"
                  className="aba-mobile-user"
                  onClick={() => setActiveView("profile")}
                  title="Open Profile & Settings"
                >
                  <span className="aba-mobile-avatar-wrap">
                    <ProfileAvatar
                      avatarUrl={user?.avatarUrl}
                      name={user?.displayName || user?.username || "User"}
                      role={user?.role}
                    />
                    {theme === "christmas" && (
                      <svg viewBox="0 0 28 24" className="xmas-santa-hat" aria-hidden="true">
                        <path d="M4 19 C7 7 18 3 23 11 L20 19 Z" fill="#dc2626" />
                        <rect x="2" y="17" width="20" height="5" rx="2.5" fill="#f8fafc" />
                        <circle cx="24" cy="11" r="3" fill="#f8fafc" />
                      </svg>
                    )}
                  </span>
                  <div className="aba-mobile-greeting">
                    <div className="aba-mobile-hello">
                      {t("hello")}, {user?.displayName || user?.username || "User"}!
                    </div>
                    <div className="aba-mobile-period">
                      {periodInfo?.label ||
                        `${new Date(activeCalendarPeriod.year, activeCalendarPeriod.month).toLocaleString("en-US", { month: "short", year: "numeric" })}`}
                    </div>
                  </div>
                </button>
                <div className="aba-mobile-top-actions">
                  <button
                    type="button"
                    className="aba-icon-btn aba-qr-trigger-btn"
                    onClick={() => {
                      setQrModalMode("my-qr");
                      setQrModalOpen(true);
                    }}
                    title="My QR Code"
                    aria-label="Open My QR Code"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="7" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <path d="M14 14h3v3h-3zM20 14v3M14 20h6v-3" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="aba-icon-btn"
                    onClick={() => setHideSalary((h) => !h)}
                    title={hideSalary ? "Show Balance" : "Hide Balance"}
                    aria-label={hideSalary ? "Show Balance" : "Hide Balance"}
                  >
                    {hideSalary ? "🙈" : "👁️"}
                  </button>
                  {activeView === "dashboard" && !loading && salary > 0 && (
                    <ClaimSalaryButton
                      payrollType={salaryInfo.payrollType}
                      viewYear={budgetYear}
                      viewMonth={budgetMonth}
                      viewBimonthlyPeriod={budgetBimonthly}
                      push={push}
                      onClaimed={async (data) => {
                        const ap = data.activePeriod;
                        if (ap) {
                          setYear(ap.year);
                          setMonth(ap.month);
                          if (ap.bimonthlyPeriod) setBimonthlyPeriod(ap.bimonthlyPeriod);
                        }
                        await refreshPayrollGate();
                      }}
                    />
                  )}
                </div>
              </div>

              <XmasLightsParade />

              <div
                className="aba-hero-card aba-hero-card--clickable"
                role="button"
                tabIndex={0}
                onClick={() => setActiveView("balance")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveView("balance");
                  }
                }}
              >
                {theme === "christmas" && <XmasCardSnowCap />}
                {theme === "naga" && <NagaHeroEmblem />}
                <div className="aba-hero-top">
                  <span className="aba-hero-label">{t("availableBalance")}</span>
                  <span className="aba-hero-badge">
                    {salaryInfo.currency || "USD"} ›
                  </span>
                </div>
                {loading || !dashboardDataReady ? (
                  <div className="aba-hero-amount">…</div>
                ) : salary > 0 ? (
                  <>
                    <div className="aba-hero-amount">
                      {hideSalary ? "••••••" : fmtAmount(dashboardRemaining, symbol)}
                    </div>
                    <div className="aba-hero-khr">
                      {hideSalary
                        ? "•••• ៛"
                        : salaryInfo.currency === "KHR"
                          ? `${(dashboardRemaining / (effectiveKhrRate || 4000)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`
                          : fmtKHR(dashboardRemaining, effectiveKhrRate)}
                    </div>
                  </>
                ) : (
                  <button
                    type="button"
                    className="aba-hero-empty"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveView("profile");
                    }}
                  >
                    {t("tapSetSalary")}
                  </button>
                )}

                <div className="aba-hero-metrics">
                  <div className="aba-hero-metric">
                    <span className="aba-hero-metric-lbl">{t("salary")}</span>
                    <span className="aba-hero-metric-val">
                      {hideSalary ? "••••" : fmtAmount(salary, symbol)}
                    </span>
                  </div>
                  <div className="aba-hero-metric">
                    <span className="aba-hero-metric-lbl">{t("spent")}</span>
                    <span className="aba-hero-metric-val">
                      {fmtAmount(totalSpent, symbol)}
                    </span>
                  </div>
                  <div className="aba-hero-metric">
                    <span className="aba-hero-metric-lbl">{t("daily")}</span>
                    <span className="aba-hero-metric-val">
                      {hideSalary ? "••••" : fmtAmount(dailyBudget, symbol)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="aba-services-grid" aria-label="Quick Services">
                {[
                  { view: "expenses", label: t("svcAddExpense"), Icon: AddExpenseIcon, XmasIcon: XmasAddExpenseIcon, NagaIcon: NagaAddExpenseIcon },
                  { view: "bank", label: t("svcAccounts"), Icon: AccountsIcon, XmasIcon: XmasAccountsIcon, NagaIcon: NagaAccountsIcon },
                  { view: "goals", label: t("svcGoals"), Icon: GoalsIcon, XmasIcon: XmasGoalsIcon, NagaIcon: NagaGoalsIcon },
                  { view: "exchange", label: t("svcMefRate"), Icon: MefRateIcon, XmasIcon: XmasMefRateIcon, NagaIcon: NagaMefRateIcon },
                  { view: "formula", label: t("svcRule"), Icon: RulePieIcon, XmasIcon: XmasRulePieIcon, NagaIcon: NagaRulePieIcon },
                  { view: "history", label: t("svcHistory"), Icon: HistoryIcon, XmasIcon: XmasHistoryIcon, NagaIcon: NagaHistoryIcon },
                ].map(({ view, label, Icon, XmasIcon, NagaIcon }) => (
                  <ServiceTile
                    key={view}
                    label={label}
                    Icon={Icon}
                    XmasIcon={XmasIcon}
                    NagaIcon={NagaIcon}
                    onClick={() => setActiveView(view)}
                  />
                ))}
              </div>
            </div>
            {dashboardDataReady &&
              periodLockedUntilClaim &&
              payrollGate?.canClaim &&
              payrollGate?.activePeriod?.periodLabel && (
                <div
                  className="payroll-gate-banner"
                  role="status"
                  style={{
                    marginBottom: 12,
                    padding: "10px 14px",
                    borderRadius: 8,
                    background: "rgba(251, 191, 36, 0.12)",
                    border: "1px solid rgba(251, 191, 36, 0.35)",
                    color: "var(--text-primary, #e8eaed)",
                    fontSize: "0.9rem",
                  }}
                >
                  {payrollGate.isDelayed ? (
                    <>
                      ⏳ <strong>Salary Delayed</strong> — waiting for{" "}
                      <strong>{payrollGate.activePeriod.periodLabel}</strong>.
                      You can keep recording expenses in your previous period,
                      then tap the bell to <strong>Claim</strong> once paid.
                    </>
                  ) : payrollGate.skippedPeriodsCount > 1 ? (
                    <>
                      You missed <strong>{payrollGate.skippedPeriodsCount}</strong>{" "}
                      paychecks — tap the bell and <strong>Claim</strong> once to
                      start <strong>{payrollGate.activePeriod.periodLabel}</strong>{" "}
                      fresh. Until then, everything stays on your last claimed
                      period (no new budget).
                    </>
                  ) : (
                    <>
                      New pay period is ready — use the bell icon and tap{" "}
                      <strong>Claim</strong> to start{" "}
                      <strong>{payrollGate.activePeriod.periodLabel}</strong>{" "}
                      (or mark <strong>Salary Delayed</strong> if not paid yet).
                    </>
                  )}
                </div>
              )}
            {/* SUMMARY BAR */}
            {loading || !dashboardDataReady ? (
              <SummaryBarSkeleton />
            ) : (
              salary > 0 && (
                <SummaryBar
                  totalBudget={salary}
                  remaining={dashboardRemaining}
                  symbol={symbol}
                  dailyBudget={dailyBudget}
                  daysLeft={daysLeft}
                  totalPeriodDays={totalPeriodDays}
                  periodLabel={periodInfo?.label}
                  isBimonthly={isBimonthly}
                  showKHR={salaryInfo.showKHR}
                  khrRate={effectiveKhrRate}
                />
              )
            )}

            <div className="dashboard-overview-desktop">
              {renderBudgetOverviewAndAnalytics()}
            </div>
          </div>
        )}

        {/* BALANCE & ANALYTICS VIEW (Mobile drill-down) */}
        {(activeView === "balance" || activeView === "analytics") && (
          <AbaBalanceView
            salary={salary}
            totalSpent={totalSpent}
            remaining={dashboardRemaining}
            dailyBudget={dailyBudget}
            allocated={allocated}
            spent={spent}
            expenses={expenses}
            activeExpenses={activeExpenses}
            periodInfo={periodInfo}
            isBimonthly={isBimonthly}
            payrollType={salaryInfo.payrollType}
            totalPeriodDays={totalPeriodDays}
            baseCurrency={salaryInfo.currency || "USD"}
            khrRate={effectiveKhrRate}
            hideSalary={hideSalary}
            loading={loading || !dashboardDataReady}
          />
        )}

        {/* FORMULA VIEW */}
        {activeView === "formula" && (
          <div className="dashboard-view">
            <div className="header">
              <div className="header-inner">
                <div className="header-brand">
                  <h1 className="header-title">🧮 Formula Plan</h1>
                  <p className="header-subtitle">
                    50/30/20 budget plus habit forecasts for your pay period (
                    {isBimonthly ? "~15 days per paycheck" : "full month"})
                  </p>
                </div>
              </div>
            </div>

            <div style={{ padding: "0 24px" }}>
              {loading ? (
                <FormulaPlanSkeleton />
              ) : salary > 0 ? (
                <>
                  <PaycheckPlanPanel
                    salary={salary}
                    symbol={symbol}
                    totalPeriodDays={totalPeriodDays}
                    isBimonthly={isBimonthly}
                    periodInfo={periodInfo}
                    showKHR={salaryInfo.showKHR}
                    khrRate={effectiveKhrRate}
                  />
                </>
              ) : (
                <div className="empty-state" style={{ marginTop: "40px" }}>
                  <div className="empty-state-icon">💼</div>
                  <div className="empty-state-title">No Salary Configured</div>
                  <div className="empty-state-sub">
                    Please set your salary in the Dashboard to view your Formula
                    Plan.
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* EXCHANGE RATE VIEW */}
        {activeView === "exchange" && (
          <div className="dashboard-view">
            <ExchangeRatesView
              salaryCurrency={salaryInfo.currency}
              effectiveBuyRate={effectiveBuyRate}
              effectiveSellRate={effectiveSellRate}
              isCustomRateActive={isCustomRateActive}
              useCustomRate={Boolean(globalExchangeRate?.useCustomRate)}
              banks={Array.isArray(globalExchangeRate?.banks) ? globalExchangeRate.banks : []}
              liveRateFetchedAt={liveRateFetchedAt}
              globalUpdatedAt={globalExchangeRate?.updatedAt}
              rateRefreshing={rateRefreshing}
              onRefreshLiveRate={handleRefreshLiveRate}
              showKHR={salaryInfo.showKHR}
              onToggleKHR={handleToggleKHR}
              onUpdateExchangeRate={(data) => {
                setGlobalExchangeRate({
                  useCustomRate: Boolean(data.useCustomRate),
                  customBuyRate: Number(data.customBuyRate) || 0,
                  customSellRate: Number(data.customSellRate) || 0,
                  banks: Array.isArray(data.banks) ? data.banks : [],
                  updatedAt: data.updatedAt || new Date().toISOString(),
                });
              }}
              pushNotification={push}
            />
          </div>
        )}



        {/* HISTORY VIEW */}
        {activeView === "history" && (
          <QrNotificationsModal
            inline
            open
            items={qrNotifData.items}
            expenses={expenses}
            salaryClaims={payrollGate?.claimHistory || []}
            symbol={symbol}
            currentUserName={user?.displayName || user?.username || "You"}
          />
        )}

        {/* MOBILE PROFILE VIEW */}
        {activeView === "profile" && (
          <div className="dashboard-view">
            <ProfileModal
              inline
              open
              user={user}
              onSave={updateProfile}
              onRefresh={refreshUser}
              onLogout={logout}
              onResetAccount={handleResetData}
              shakeAction={shakeAction}
              shakeOptions={SHAKE_ACTIONS}
              onChangeShakeAction={setShakeAction}
              onTestShakeAction={() => triggerShakeFeature(shakeAction)}
              motionPermission={motionPermission}
              paySound={paySound}
              paySoundVoiceOptions={PAY_SOUND_VOICES}
              khmerVoiceAvailable={khmerVoiceAvailable}
              onTogglePaySound={togglePaySound}
              onTogglePaySoundQr={togglePaySoundQr}
              onChangePaySoundVoice={setPaySoundVoiceType}
              onTestPaySound={testPaySound}
              budgetSummary={{
                periodLabel:
                  periodInfo?.label ||
                  new Date(
                    activeCalendarPeriod.year,
                    activeCalendarPeriod.month,
                  ).toLocaleString("en-US", {
                    month: "short",
                    year: "numeric",
                  }),
                usedPct:
                  salary > 0
                    ? Math.round((totalSpent / salary) * 100)
                    : 0,
                remainingText:
                  salary > 0
                    ? hideSalary
                      ? "•••• left this period"
                      : `${fmtAmount(dashboardRemaining, symbol)} left this period`
                    : "No salary set yet",
              }}
              renderSettings={() => (
                <>
                  <div className="profile-list-row profile-list-row--static">
                    <span className="profile-list-row-left">Period</span>
                    <div className="profile-period-stepper">
                      <button
                        type="button"
                        className="profile-stepper-btn"
                        disabled={isBimonthly || periodLockedUntilClaim}
                        onClick={() => {
                          if (isBimonthly || periodLockedUntilClaim) return;
                          const prev = new Date(
                            activeCalendarPeriod.year,
                            activeCalendarPeriod.month - 1,
                            1,
                          );
                          setYear(prev.getFullYear());
                          setMonth(prev.getMonth());
                        }}
                        aria-label="Previous month"
                      >
                        ‹
                      </button>
                      <span className="profile-stepper-val">
                        {new Date(
                          activeCalendarPeriod.year,
                          activeCalendarPeriod.month,
                        ).toLocaleString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                      </span>
                      <button
                        type="button"
                        className="profile-stepper-btn"
                        disabled={isBimonthly || periodLockedUntilClaim}
                        onClick={() => {
                          if (isBimonthly || periodLockedUntilClaim) return;
                          const next = new Date(
                            activeCalendarPeriod.year,
                            activeCalendarPeriod.month + 1,
                            1,
                          );
                          setYear(next.getFullYear());
                          setMonth(next.getMonth());
                        }}
                        aria-label="Next month"
                      >
                        ›
                      </button>
                    </div>
                  </div>

                  <div className="profile-list-row profile-list-row--static">
                    <div className="profile-salary-info">
                      <span className="profile-salary-sub">Monthly salary</span>
                      <span className="profile-salary-val">
                        {salary > 0
                          ? hideSalary
                            ? "••••••"
                            : fmtAmount(salary, symbol)
                          : "Not set"}
                      </span>
                    </div>
                    <div className="profile-salary-actions">
                      <button
                        type="button"
                        className="profile-stepper-btn"
                        onClick={() => setHideSalary((h) => !h)}
                        title={hideSalary ? "Show Salary" : "Hide Salary"}
                        aria-label={hideSalary ? "Show Salary" : "Hide Salary"}
                      >
                        {hideSalary ? "🙈" : "👁️"}
                      </button>
                      <SalarySetup
                        iconOnly
                        salary={salaryInfo.salary}
                        currency={salaryInfo.currency}
                        payrollType={salaryInfo.payrollType}
                        payDay1={salaryInfo.payDay1}
                        payDay2={salaryInfo.payDay2}
                        showKHR={salaryInfo.showKHR}
                        khrRate={effectiveKhrRate}
                        onSave={handleSalarySave}
                        hideSalary={hideSalary}
                      />
                    </div>
                  </div>

                  <div className="profile-list-row profile-list-row--static">
                    <span className="profile-list-row-left">Currency</span>
                    <span className="profile-list-row-right">
                      <span className="profile-list-val">
                        {salaryInfo.currency || "USD"}
                      </span>
                    </span>
                  </div>
                </>
              )}
            />
          </div>
        )}

        {/* EXPENSES VIEW */}
        {activeView === "expenses" && (
          <AddExpenseView
            form={form}
            setForm={setForm}
            adding={adding}
            onSubmit={handleAdd}
            todayExpenses={expenses.filter(
              (e) => String(e.date || "").slice(0, 10) === todayISO(),
            )}
            symbol={symbol}
            openTodayTick={todayHistoryTick}
            banks={adminBanks}
            budgetCurrency={salaryInfo.currency}
            khrRate={effectiveKhrRate}
          />
        )}

        {/* CURRENCY BANK VIEW */}
        {activeView === "bank" && (
          <CurrencyBankPage
            salaryInfo={{ ...salaryInfo, khrRate: effectiveKhrRate }}
            salary={salary}
            allocated={allocated}
            spent={spent}
            remaining={dashboardRemaining}
            periodInfo={periodInfo}
            isBimonthly={isBimonthly}
            activePeriodLabel={
              isBimonthly && periodInfo
                ? periodInfo.label
                : `${MONTHS[budgetMonth]} ${budgetYear}`
            }
            totalPeriodDays={totalPeriodDays}
            daysLeft={daysLeft}
            buyRate={effectiveBuyRate}
            sellRate={effectiveSellRate}
            onEntriesChange={setBankEntries}
            initialVaultMoveTarget={pendingVaultMoveTarget}
            onConsumedVaultTarget={() => setPendingVaultMoveTarget(null)}
          />
        )}

        {/* GOALS VIEW */}
        {activeView === "goals" && (
          <GoalsView
            symbol={symbol}
            showKHR={salaryInfo.showKHR}
            khrRate={effectiveBuyRate || salaryInfo.khrRate}
            pushNotification={push}
            openNewGoalTick={goalsAddTick}
            newGoalLabel={`+ ${t("newGoal")}`}
            playGoalId={playGoalId}
            onChangePlayGoal={setPlayGoalId}
            salaryWallets={{
              savings: Math.max(0, Math.round((allocated.savings - spent.savings) * 100) / 100),
              wants: Math.max(0, Math.round((allocated.wants - spent.wants) * 100) / 100),
              needs: Math.max(0, Math.round((allocated.needs - spent.needs) * 100) / 100),
              totalAvailable: Math.max(0, Math.round((salary - totalSpent) * 100) / 100),
              currency: salaryInfo.currency || "USD",
              date: todayISO(),
              month: budgetMonth,
              year: budgetYear,
              periodLabel,
            }}
            onGoalFundedFromSalary={(savedExp) => {
              if (savedExp) {
                setExpenses((prev) => [savedExp, ...prev]);
              }
            }}
            onGoalDeleted={(result) => {
              if (result?.refundEntry) {
                setBankEntries((prev) => [result.refundEntry, ...prev]);
                fetchQrNotifications();
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
