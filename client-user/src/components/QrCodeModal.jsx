import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { useTheme } from "@shared/context/ThemeContext";
import { useLanguage } from "@shared/context/LanguageContext";
import { convertExpenseAmount } from "../utils/exchangeRateCache";

function parseMmKhqr(rawText) {
  const text = String(rawText || "").trim();
  if (!text.startsWith("MMKHQR|")) return null;
  const parts = {};
  for (const segment of text.split("|").slice(1)) {
    const idx = segment.indexOf(":");
    if (idx > 0) {
      parts[segment.slice(0, idx)] = segment.slice(idx + 1);
    }
  }
  const username = (parts.ACC || "").trim().toLowerCase();
  if (!username) return null;
  const displayName = (parts.NAME || username).trim();
  const currency = parts.CCY === "116" ? "KHR" : "USD";
  const amount = parseFloat(parts.AMT);
  return {
    username,
    displayName,
    currency,
    amount: Number.isFinite(amount) && amount > 0 ? amount : 0,
  };
}

const WALLET_OPTIONS = [
  { id: "general", label: "🔒 Life Vault" },
  { id: "needs", label: "Needs" },
  { id: "wants", label: "Wants" },
  { id: "savings", label: "Savings" },
];

export default function QrCodeModal({
  open,
  onClose,
  initialMode = "my-qr",
  displayName = "USER",
  username = "user",
  defaultCurrency = "USD",
  symbol = "$",
  walletBalances = {},
  periodAvailable = {},
  periodMeta = {},
  buyRate = 4000,
  sellRate = 4000,
  onTransferSuccess,
}) {
  const { theme } = useTheme();
  const { t } = useLanguage();
  const isChristmas = theme === "christmas";
  const [mode, setMode] = useState("my-qr"); // 'my-qr' | 'scan'
  const [qrActionStatus, setQrActionStatus] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency || "USD");
  const [qrDataUrl, setQrDataUrl] = useState("");

  // Scan & Transfer state
  const [scannedRecipient, setScannedRecipient] = useState(null);
  const [scanDetected, setScanDetected] = useState(false);
  const [detectedQrUrl, setDetectedQrUrl] = useState("");
  const [detectedQrCcy, setDetectedQrCcy] = useState("USD");
  const [scanError, setScanError] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [flashSupported, setFlashSupported] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [manualUser, setManualUser] = useState("");
  const [sendAmount, setSendAmount] = useState("");
  const [sendCurrency, setSendCurrency] = useState(defaultCurrency || "USD");
  const [sourceWallet, setSourceWallet] = useState("general");
  const [sendNote, setSendNote] = useState("");
  const [sending, setSending] = useState(false);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (defaultCurrency) {
      setCurrency(defaultCurrency);
      setSendCurrency(defaultCurrency);
    }
  }, [defaultCurrency]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setFlashOn(false);
    setFlashSupported(false);
  }, []);

  // Sync mode on open and reset scan state when modal closes
  useEffect(() => {
    if (open) {
      setMode(initialMode === "scan" ? "scan" : "my-qr");
      return;
    }
    stopCamera();
    setMode(initialMode === "scan" ? "scan" : "my-qr");
    setScannedRecipient(null);
    setScanDetected(false);
    setDetectedQrUrl("");
    setScanError("");
    setShowManualInput(false);
    setManualUser("");
    setSendAmount("");
    setSendNote("");
  }, [open, initialMode, stopCamera]);

  const numericAmount = useMemo(() => {
    const n = parseFloat(amountInput);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [amountInput]);

  // Build deterministic KHQR-style payload string for the QR matrix
  const qrPayload = useMemo(() => {
    const cleanUser = (username || "user").toLowerCase();
    const cleanName = (displayName || username || "USER").toUpperCase();
    const curCode = currency === "KHR" ? "116" : "840";
    return `MMKHQR|ACC:${cleanUser}|NAME:${cleanName}|CCY:${curCode}|AMT:${numericAmount > 0 ? numericAmount : 0}`;
  }, [username, displayName, currency, numericAmount]);

  useEffect(() => {
    if (!open || mode !== "my-qr") return;
    let cancelled = false;
    QRCode.toDataURL(qrPayload, {
      width: 440,
      margin: 2,
      errorCorrectionLevel: "H",
      color: {
        dark: "#0b111a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [open, mode, qrPayload]);

  const handleDecodedPayload = useCallback(
    (rawText) => {
      const parsed = parseMmKhqr(rawText);
      if (!parsed) {
        setScanError("Invalid QR code. Please scan a Money Manager KHQR.");
        return false;
      }
      if (parsed.username === (username || "").toLowerCase()) {
        setScanError("You cannot transfer to your own QR code.");
        return false;
      }
      stopCamera();
      setScanError("");
      setDetectedQrCcy(parsed.currency || "USD");
      setScanDetected(true);
      setSendCurrency(parsed.currency || defaultCurrency || "USD");
      setSendAmount(parsed.amount > 0 ? String(parsed.amount) : "");
      QRCode.toDataURL(rawText, {
        width: 320,
        margin: 1,
        errorCorrectionLevel: "H",
        color: { dark: "#0b111a", light: "#ffffff" },
      })
        .then((url) => setDetectedQrUrl(url))
        .catch(() => setDetectedQrUrl(""));
      setTimeout(() => {
        setScanDetected(false);
        setScannedRecipient(parsed);
      }, 650);
      return true;
    },
    [username, defaultCurrency, stopCamera],
  );

  // Start live camera scanning when in Scan mode without a scanned recipient
  useEffect(() => {
    if (!open || mode !== "scan" || scannedRecipient) {
      stopCamera();
      return undefined;
    }

    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError("Camera unavailable in this browser. Upload a QR image or enter username below.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const [videoTrack] = stream.getVideoTracks();
        const caps = videoTrack?.getCapabilities?.();
        setFlashSupported(Boolean(caps?.torch));
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          const postPlayCaps = videoTrack?.getCapabilities?.();
          if (postPlayCaps?.torch) setFlashSupported(true);
        }
        setCameraActive(true);
        setScanError("");

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState >= 2) {
            const w = video.videoWidth;
            const h = video.videoHeight;
            if (w > 0 && h > 0) {
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              ctx.drawImage(video, 0, 0, w, h);
              const imgData = ctx.getImageData(0, 0, w, h);
              const code = jsQR(imgData.data, w, h, {
                inversionAttempts: "dontInvert",
              });
              if (code?.data) {
                if (handleDecodedPayload(code.data)) return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(tick);
        };
        rafRef.current = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setCameraActive(false);
          setScanError("Camera permission denied or unavailable. Upload a QR image or enter username.");
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, mode, scannedRecipient, stopCamera, handleDecodedPayload]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handleToggleFlash = async () => {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) return;
    const next = !flashOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setFlashOn(next);
      setFlashSupported(true);
    } catch {
      try {
        await track.applyConstraints({ torch: next });
        setFlashOn(next);
        setFlashSupported(true);
      } catch {
        setFlashSupported(false);
        setScanError("Flashlight is not supported on this camera.");
      }
    }
  };

  const handleUploadQrImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanError("");

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current || document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(img, 0, 0);
        const imgData = ctx.getImageData(0, 0, img.width, img.height);
        const code = jsQR(imgData.data, img.width, img.height, {
          inversionAttempts: "attemptBoth",
        });
        if (!code?.data) {
          setScanError("No QR code found in this image.");
          return;
        }
        handleDecodedPayload(code.data);
      };
      img.onerror = () => setScanError("Could not read this image file.");
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleManualLookup = (e) => {
    e.preventDefault();
    const clean = manualUser.trim().replace(/^@/, "").toLowerCase();
    if (!clean) return;
    if (clean === (username || "").toLowerCase()) {
      setScanError("You cannot transfer to your own account.");
      return;
    }
    stopCamera();
    setScanError("");
    setScannedRecipient({
      username: clean,
      displayName: clean.toUpperCase(),
      currency: defaultCurrency || "USD",
      amount: 0,
    });
  };

  const { convertedAmount: convertedSendAmount } = convertExpenseAmount({
    amount: sendAmount,
    fromCurrency: sendCurrency,
    toCurrency: defaultCurrency || "USD",
    buyRate,
    sellRate,
  });

  const selectedWalletBalance =
    sourceWallet === "general"
      ? Number(walletBalances.general || 0)
      : Number(walletBalances[sourceWallet] || 0) +
        Math.max(0, Number(periodAvailable[sourceWallet] || 0));
  const canConfirmTransfer =
    scannedRecipient &&
    convertedSendAmount > 0 &&
    convertedSendAmount <= selectedWalletBalance + 0.0001 &&
    !sending;

  const handleConfirmTransfer = async (e) => {
    e.preventDefault();
    if (!canConfirmTransfer) return;
    setSending(true);
    setScanError("");
    try {
      const res = await fetch("/api/bank/p2p-transfer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientUsername: scannedRecipient.username,
          amount: convertedSendAmount,
          originalAmount: Number(sendAmount),
          originalCurrency: sendCurrency,
          sourceWallet,
          note: sendNote.trim(),
          date: new Date().toISOString().slice(0, 10),
          allowPeriodSpend: sourceWallet !== "general",
          periodMonth: periodMeta?.month,
          periodYear: periodMeta?.year,
          periodLabel: periodMeta?.periodLabel || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Transfer failed");
      if (onTransferSuccess) {
        onTransferSuccess(data, convertedSendAmount);
      }
      onClose();
    } catch (err) {
      setScanError(err.message || "Transfer failed");
    } finally {
      setSending(false);
    }
  };

  const buildQrCardBlob = useCallback(async () => {
    if (!qrDataUrl) return null;
    const img = new Image();
    img.src = qrDataUrl;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
    });

    const w = 640;
    const h = 820;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");

    // Card background
    ctx.fillStyle = isChristmas ? "#131c2e" : "#ffffff";
    ctx.fillRect(0, 0, w, h);

    // Top red KHQR banner
    ctx.fillStyle = isChristmas ? "#dc2626" : "#e11d2e";
    ctx.fillRect(0, 0, w, 118);
    ctx.fillStyle = "#ffffff";
    ctx.font = "900 40px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KHQR", w / 2, 74);

    // Account & Amount
    ctx.textAlign = "left";
    ctx.fillStyle = isChristmas ? "#f8fafc" : "#0f172a";
    ctx.font = "800 28px system-ui, -apple-system, sans-serif";
    ctx.fillText((displayName || username || "USER").toUpperCase(), 48, 178);

    ctx.font = "800 42px system-ui, -apple-system, sans-serif";
    const amtLabel =
      currency === "KHR"
        ? `${numericAmount > 0 ? Math.round(numericAmount).toLocaleString("en-US") : "0"} ៛`
        : `$ ${numericAmount > 0 ? numericAmount : "0"}`;
    ctx.fillText(amtLabel, 48, 232);

    // White QR container
    const qrSize = 420;
    const qrX = (w - qrSize) / 2;
    const qrY = 278;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
    if (isChristmas) {
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 6;
      ctx.strokeRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
    }
    ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

    // Center currency emblem
    ctx.beginPath();
    ctx.arc(w / 2, qrY + qrSize / 2, 34, 0, Math.PI * 2);
    ctx.fillStyle = isChristmas ? "#dc2626" : "#e11d2e";
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(currency === "KHR" ? "៛" : "$", w / 2, qrY + qrSize / 2 + 2);

    // Footer note
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = isChristmas ? "#94a3b8" : "#64748b";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.fillText("Works with any MMKHQR banking app", w / 2, 774);

    return new Promise((resolve) => c.toBlob(resolve, "image/png"));
  }, [currency, displayName, isChristmas, numericAmount, qrDataUrl, username]);

  const handleSaveQrImage = useCallback(async () => {
    try {
      const blob = await buildQrCardBlob();
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `mmkhqr-${(username || "user").toLowerCase()}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setQrActionStatus("Saved image!");
      setTimeout(() => setQrActionStatus(""), 2200);
    } catch {
      setQrActionStatus("Could not save image.");
      setTimeout(() => setQrActionStatus(""), 2200);
    }
  }, [buildQrCardBlob, username]);

  const handleShareQr = useCallback(async () => {
    try {
      const blob = await buildQrCardBlob();
      const shareText = `Pay ${(displayName || username || "USER").toUpperCase()} (@${username || "user"}) via MMKHQR`;
      if (blob && typeof navigator !== "undefined" && navigator.share) {
        const file = new File([blob], `mmkhqr-${(username || "user").toLowerCase()}.png`, {
          type: "image/png",
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: "My MMKHQR", text: shareText, files: [file] });
          return;
        }
        await navigator.share({ title: "My MMKHQR", text: shareText });
        return;
      }
      await navigator.clipboard?.writeText(qrPayload);
      setQrActionStatus("Copied QR payload!");
      setTimeout(() => setQrActionStatus(""), 2200);
    } catch {
      // Ignore user-cancelled share sheet
    }
  }, [buildQrCardBlob, displayName, qrPayload, username]);

  const handleSwitchMyQrCurrency = (nextCcy) => {
    if (nextCcy === currency) return;
    if (numericAmount > 0) {
      const rate = buyRate > 0 ? buyRate : 4000;
      const converted =
        nextCcy === "KHR"
          ? Math.round(numericAmount * rate)
          : Math.round((numericAmount / rate) * 100) / 100;
      setAmountInput(String(converted));
    }
    setCurrency(nextCcy);
  };

  if (!open) return null;

  const isFullscreenScan = mode === "scan" && !scannedRecipient;

  return (
    <div
      className={`khqr-overlay${isFullscreenScan ? " khqr-overlay--scan" : ""}`}
      onClick={(e) => e.target === e.currentTarget && !sending && onClose()}
      role="dialog"
      aria-modal="true"
      aria-label="QR Code"
    >
      {isFullscreenScan ? (
        <div className="aba-scan-screen">
          {/* Live Camera Viewfinder */}
          <video
            ref={videoRef}
            playsInline
            muted
            className="aba-scan-video"
          />
          <canvas ref={canvasRef} style={{ display: "none" }} />

          {/* Top Bar */}
          <div className="aba-scan-topbar">
            <button
              type="button"
              className="aba-scan-back-pill"
              onClick={() => setMode("my-qr")}
            >
              My QR
            </button>
            <div className="aba-scan-title">Scan QR</div>
            <button
              type="button"
              className="aba-scan-close"
              onClick={onClose}
              aria-label="Close Scanner"
            >
              ✕
            </button>
          </div>

          {/* Center 4-Corner Brackets + Laser Sweep */}
          <div className="aba-scan-reticle-stage">
            <div className={`aba-scan-reticle${scanDetected ? " is-detected" : ""}`}>
              <span className="aba-corner aba-corner--tl" />
              <span className="aba-corner aba-corner--tr" />
              <span className="aba-corner aba-corner--bl" />
              <span className="aba-corner aba-corner--br" />
              {cameraActive && !scanDetected && (
                <div className="aba-scan-laser" aria-hidden="true" />
              )}
              {scanDetected && (
                <div className="aba-scan-3d-stage">
                  <div className="aba-scan-emblem-pop">
                    <span className="aba-scan-emblem-ring" aria-hidden="true" />
                    <div
                      className={`aba-scan-emblem-circle${isChristmas ? " is-xmas" : ""}`}
                      aria-hidden="true"
                    >
                      {isChristmas && (
                        <svg className="aba-scan-santa-hat" viewBox="0 0 34 22" aria-hidden="true">
                          <path d="M5 18 C7 5, 22 2, 28 11 L24 18 Z" fill="#dc2626" />
                          <circle cx="29" cy="11" r="3.2" fill="#ffffff" />
                          <rect x="3" y="16" width="23" height="5" rx="2.5" fill="#ffffff" />
                        </svg>
                      )}
                      <span>{detectedQrCcy === "KHR" ? "៛" : "$"}</span>
                    </div>
                    <div className="aba-scan-3d-check">✓</div>
                  </div>
                </div>
              )}
              {!cameraActive && !scanDetected && (
                <div className="aba-scan-cam-fallback">
                  <span>📷</span>
                  <span>{scanError || "Starting camera…"}</span>
                </div>
              )}
            </div>
            {scanError && cameraActive && (
              <div className="aba-scan-toast-err">{scanError}</div>
            )}
          </div>

          {/* Bottom Controls Panel (Flash + Upload QR + Badges) */}
          <div className="aba-scan-bottom">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleUploadQrImage}
            />

            {showManualInput && (
              <form className="aba-scan-manual-row" onSubmit={handleManualLookup}>
                <input
                  type="text"
                  className="khqr-manual-input"
                  placeholder="Enter @username"
                  value={manualUser}
                  onChange={(e) => setManualUser(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="khqr-manual-go">
                  Next
                </button>
              </form>
            )}

            <div className="aba-scan-pill-row">
              <button
                type="button"
                className={`aba-scan-pill-btn${flashOn ? " is-on" : ""}`}
                onClick={handleToggleFlash}
                disabled={!cameraActive}
                title={flashSupported ? "Toggle Flashlight" : "Toggle Flashlight"}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12z" />
                  <line x1="6" y1="6" x2="18" y2="6" />
                  <line x1="12" y1="12" x2="12" y2="12" />
                </svg>
                <span>Flash</span>
              </button>

              <button
                type="button"
                className="aba-scan-pill-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="7" height="7" rx="1" />
                  <rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" />
                  <path d="M14 14h3v3h-3zM20 14v3M14 20h6v-3" />
                </svg>
                <span>Upload QR</span>
              </button>
            </div>

            <div className="aba-scan-badges">
              <span className="aba-scan-badge aba-scan-badge--red">KHQR</span>
              <span className="aba-scan-badge aba-scan-badge--blue">USD</span>
              <span className="aba-scan-badge aba-scan-badge--teal">KHR</span>
              <span className="aba-scan-badge aba-scan-badge--gold">VAULT</span>
              <button
                type="button"
                className="aba-scan-badge aba-scan-badge--btn"
                onClick={() => setShowManualInput((s) => !s)}
              >
                @USER
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <button
            type="button"
            className="khqr-close-btn"
            onClick={onClose}
            disabled={sending}
            aria-label="Close QR Code"
          >
            ✕
          </button>

          <div className="khqr-modal-stack">
            {mode === "my-qr" ? (
              <>
                <div className="khqr-header">
                  <h2 className="khqr-title">{t("myQr")}</h2>
                  <p className="khqr-subtitle">
                    {t("myQrSub")}
                  </p>
                  {isChristmas && (
                    <div className="khqr-xmas-edition-pill">
                      <span aria-hidden="true">❄️</span>
                      <span>{t("xmasEdition")}</span>
                    </div>
                  )}
                </div>

                <div className={`khqr-card${isChristmas ? " khqr-card--xmas" : ""}`}>
                  <div className={`khqr-banner${isChristmas ? " khqr-banner--xmas" : ""}`}>
                    {isChristmas && (
                      <svg
                        className="khqr-xmas-lights"
                        viewBox="0 0 320 34"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M0 4 Q20 18 40 4 T80 4 T120 4 T160 4 T200 4 T240 4 T280 4 T320 4"
                          fill="none"
                          stroke="#7f1d1d"
                          strokeWidth="1.8"
                        />
                        {[
                          { cx: 20, fill: "#fbbf24" },
                          { cx: 60, fill: "#10b981" },
                          { cx: 100, fill: "#ffffff" },
                          { cx: 140, fill: "#fbbf24" },
                          { cx: 180, fill: "#10b981" },
                          { cx: 220, fill: "#ffffff" },
                          { cx: 260, fill: "#fbbf24" },
                          { cx: 300, fill: "#10b981" },
                        ].map((b) => (
                          <g key={b.cx}>
                            <rect x={b.cx - 2} y="9" width="4" height="3" rx="0.8" fill="#450a0a" />
                            <ellipse cx={b.cx} cy="16" rx="3.8" ry="5.2" fill={b.fill} />
                          </g>
                        ))}
                      </svg>
                    )}
                    <span className="khqr-logo-text">KHQR</span>
                  </div>

                  <div className="khqr-card-info">
                    <div className="khqr-card-info-top">
                      <div className="khqr-account-name">
                        {(displayName || username || "USER").toUpperCase()}
                      </div>
                      <div className="khqr-ccy-pills" role="group" aria-label="QR Currency">
                        <button
                          type="button"
                          className={`khqr-ccy-pill${currency === "USD" ? " active" : ""}`}
                          onClick={() => handleSwitchMyQrCurrency("USD")}
                        >
                          $ USD
                        </button>
                        <button
                          type="button"
                          className={`khqr-ccy-pill${currency === "KHR" ? " active" : ""}`}
                          onClick={() => handleSwitchMyQrCurrency("KHR")}
                        >
                          ៛ KHR
                        </button>
                      </div>
                    </div>
                    <div className="khqr-amount-row">
                      <label className="khqr-inline-amount" aria-label="Receive amount">
                        {currency === "USD" && (
                          <span className="khqr-inline-sym">$</span>
                        )}
                        <input
                          type="number"
                          min="0"
                          step="any"
                          inputMode="decimal"
                          className="khqr-inline-input"
                          placeholder="0"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                        />
                        {currency === "KHR" && (
                          <span className="khqr-inline-sym">៛</span>
                        )}
                      </label>
                      {numericAmount > 0 && (
                        <button
                          type="button"
                          className="khqr-clear-amt"
                          onClick={() => setAmountInput("")}
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="khqr-dashed-divider" />

                  <div className="khqr-qr-wrap">
                    <div className={`khqr-qr-box${isChristmas ? " khqr-qr-box--xmas" : ""}`}>
                      {isChristmas && (
                        <>
                          <svg className="khqr-holly khqr-holly--tl" viewBox="0 0 36 36" aria-hidden="true">
                            <path d="M6 18c2-7 8-11 14-10-1 6-6 11-14 10z" fill="#15803d" />
                            <path d="M18 6c7 2 11 8 10 14-6-1-11-6-10-14z" fill="#16a34a" />
                            <circle cx="15" cy="14" r="2.8" fill="#ef4444" />
                            <circle cx="19" cy="17" r="2.4" fill="#dc2626" />
                          </svg>
                          <svg className="khqr-holly khqr-holly--br" viewBox="0 0 36 36" aria-hidden="true">
                            <path d="M6 18c2-7 8-11 14-10-1 6-6 11-14 10z" fill="#15803d" />
                            <path d="M18 6c7 2 11 8 10 14-6-1-11-6-10-14z" fill="#16a34a" />
                            <circle cx="15" cy="14" r="2.8" fill="#ef4444" />
                            <circle cx="19" cy="17" r="2.4" fill="#dc2626" />
                          </svg>
                        </>
                      )}
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt="Receive QR Code"
                          className="khqr-qr-img"
                          draggable={false}
                        />
                      ) : (
                        <div className="khqr-qr-loading">Generating…</div>
                      )}
                      <div className={`khqr-center-emblem${isChristmas ? " khqr-center-emblem--xmas" : ""}`} aria-hidden="true">
                        {isChristmas && (
                          <svg className="khqr-santa-hat" viewBox="0 0 34 22" aria-hidden="true">
                            <path d="M5 18 C7 5, 22 2, 28 11 L24 18 Z" fill="#dc2626" />
                            <circle cx="29" cy="11" r="3.2" fill="#ffffff" />
                            <rect x="3" y="16" width="23" height="5" rx="2.5" fill="#ffffff" />
                          </svg>
                        )}
                        <span>{currency === "KHR" ? "៛" : "$"}</span>
                      </div>
                    </div>
                  </div>
                  {isChristmas && (
                    <div className="khqr-xmas-card-note">{t("khqrBankNote")}</div>
                  )}
                </div>

                <div className="khqr-action-btns">
                  <button
                    type="button"
                    className="khqr-action-btn"
                    onClick={handleSaveQrImage}
                    disabled={!qrDataUrl}
                  >
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    <span>{t("saveImage")}</span>
                  </button>
                  <button
                    type="button"
                    className="khqr-action-btn"
                    onClick={handleShareQr}
                    disabled={!qrDataUrl}
                  >
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                      <polyline points="16 6 12 2 8 6" />
                      <line x1="12" y1="2" x2="12" y2="15" />
                    </svg>
                    <span>{t("share")}</span>
                  </button>
                </div>
                {qrActionStatus && (
                  <div className="khqr-action-status" role="status">
                    {qrActionStatus}
                  </div>
                )}

                {isChristmas && (
                  <div className="khqr-xmas-footer">❄️ {t("happyHolidays")} ❄️</div>
                )}
              </>
            ) : (
              <form className="khqr-transfer-card" onSubmit={handleConfirmTransfer}>
                <div className="khqr-banner">
                  <span className="khqr-logo-text">SEND MONEY</span>
                </div>

                <div className="khqr-transfer-body">
                  <div className="khqr-recipient-row">
                    <div>
                      <div className="khqr-account-name">{scannedRecipient.displayName}</div>
                      <div className="khqr-recipient-user">@{scannedRecipient.username}</div>
                    </div>
                    <button
                      type="button"
                      className="khqr-clear-amt"
                      onClick={() => {
                        setScannedRecipient(null);
                        setScanError("");
                      }}
                    >
                      Rescan
                    </button>
                  </div>

                  <div>
                    <label className="khqr-field-label">Amount</label>
                    <div className="khqr-amount-editor" style={{ padding: "6px 8px" }}>
                      <select
                        className="khqr-ccy-select"
                        value={sendCurrency}
                        onChange={(e) => setSendCurrency(e.target.value)}
                      >
                        <option value="USD">USD</option>
                        <option value="KHR">KHR</option>
                      </select>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        inputMode="decimal"
                        className="khqr-amt-input"
                        placeholder="0.00"
                        value={sendAmount}
                        onChange={(e) => setSendAmount(e.target.value)}
                        required
                      />
                    </div>
                    {Number(sendAmount) > 0 && sendCurrency !== (defaultCurrency || "USD") && (
                      <div className="khqr-conv-hint">
                        ≈ {convertedSendAmount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {symbol}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="khqr-field-label">Pay From Wallet</label>
                    <div className="khqr-wallet-grid">
                      {WALLET_OPTIONS.map((w) => {
                        const selected = sourceWallet === w.id;
                        return (
                          <button
                            key={w.id}
                            type="button"
                            className={`khqr-wallet-opt ${selected ? "selected" : ""}`}
                            onClick={() => setSourceWallet(w.id)}
                          >
                            <span>{w.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="khqr-field-label">Note (optional)</label>
                    <input
                      type="text"
                      className="khqr-note-input"
                      placeholder="e.g. Lunch split, Payment"
                      value={sendNote}
                      onChange={(e) => setSendNote(e.target.value)}
                    />
                  </div>

                  {convertedSendAmount > selectedWalletBalance + 0.0001 && (
                    <div className="khqr-scan-err">
                      Not enough balance in selected wallet (available: {selectedWalletBalance.toFixed(2)} {symbol}).
                    </div>
                  )}

                  {scanError && <div className="khqr-scan-err">{scanError}</div>}

                  <button
                    type="submit"
                    className="khqr-enter-amt-btn"
                    disabled={!canConfirmTransfer}
                    style={{ opacity: canConfirmTransfer ? 1 : 0.5 }}
                  >
                    {sending ? "Sending…" : "Confirm & Send"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
