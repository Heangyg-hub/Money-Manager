import { useState, useEffect, useRef } from "react";

export const VIEW_TO_PATH = {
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

export function useHomeNavigation() {
  const [activeView, setActiveView] = useState(resolveInitialView);
  const [playGoalId, setPlayGoalId] = useState(resolveInitialPlayGoalId);
  const skipPushRef = useRef(false);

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

  return {
    activeView,
    setActiveView,
    playGoalId,
    setPlayGoalId,
  };
}
