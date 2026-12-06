import { useEffect, useState } from "react";
import { useLanguage } from "@shared/context/LanguageContext";
import { APP_LOGO } from "@shared/constants/branding";

const DISMISS_KEY = "mm_ios_install_dismissed";

function isIosSafariBrowser() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isStandalone =
    window.navigator.standalone === true ||
    window.matchMedia?.("(display-mode: standalone)")?.matches;
  return isIos && !isStandalone;
}

export default function IosInstallPrompt() {
  const { isKhmer } = useLanguage();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (isIosSafariBrowser() && localStorage.getItem(DISMISS_KEY) !== "1") {
        setVisible(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <div className="ios-install-banner" role="region" aria-label="Install app on iOS">
      <div className="ios-install-left">
        <img src={APP_LOGO} alt="" className="ios-install-logo" />
        <div className="ios-install-text">
          <div className="ios-install-title">
            {isKhmer ? "ដំឡើង Money Manager លើ iPhone" : "Install Money Manager App"}
          </div>
          <div className="ios-install-sub">
            {isKhmer ? (
              <>
                ចុច <strong>Share (⬆️)</strong> → <strong>Add to Home Screen</strong>
              </>
            ) : (
              <>
                Tap <strong>Share (⬆️)</strong> → <strong>Add to Home Screen</strong>
              </>
            )}
          </div>
        </div>
      </div>
      <button
        type="button"
        className="ios-install-close"
        onClick={dismiss}
        aria-label="Dismiss install tip"
      >
        ✕
      </button>
    </div>
  );
}
