import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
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
  const [mode, setMode] = useState("my-qr"); // 'my-qr' | 'scan'
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState(defaultCurrency || "USD");
  const [editingAmount, setEditingAmount] = useState(false);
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

  // Reset scan state when modal closes
  useEffect(() => {
    if (!open) {
      stopCamera();
      setMode("my-qr");
      setScannedRecipient(null);
      setScanDetected(false);
      setDetectedQrUrl("");
      setScanError("");
      setShowManualInput(false);
      setManualUser("");
      setSendAmount("");
      setSendNote("");
    }
  }, [open, stopCamera]);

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
    try {
      const next = !flashOn;
      await track.applyConstraints({ advanced: [{ torch: next }] });
      setFlashOn(next);
    } catch {
      setScanError("Flashlight is not supported on this camera.");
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

  if (!open) return null;

  const formattedAmount =
    numericAmount > 0
      ? currency === "KHR"
        ? `${Math.round(numericAmount).toLocaleString("en-US")} ៛`
        : `$${numericAmount.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`
      : currency === "KHR"
        ? "0 ៛"
        : "$0";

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
                  <div className="aba-scan-3d-card">
                    {detectedQrUrl ? (
                      <img src={detectedQrUrl} alt="" className="aba-scan-3d-img" draggable={false} />
                    ) : null}
                    <div className="khqr-center-emblem" aria-hidden="true">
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
                disabled={!cameraActive || !flashSupported}
                title={flashSupported ? "Toggle Flashlight" : "Flashlight unavailable"}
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
            {/* Mode Switcher: only shown on My QR view, hidden on Send Money confirm */}
            {mode === "my-qr" && (
              <div className="khqr-mode-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "my-qr"}
                  className={`khqr-mode-tab ${mode === "my-qr" ? "active" : ""}`}
                  onClick={() => setMode("my-qr")}
                >
                  My QR
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "scan"}
                  className={`khqr-mode-tab ${mode === "scan" ? "active" : ""}`}
                  onClick={() => {
                    setScannedRecipient(null);
                    setMode("scan");
                  }}
                >
                  Scan &amp; Pay
                </button>
              </div>
            )}

            {mode === "my-qr" ? (
              <>
                <div className="khqr-header">
                  <h2 className="khqr-title">My QR</h2>
                  <p className="khqr-subtitle">
                    Use this QR code to receive money from others
                  </p>
                </div>

                <div className="khqr-card">
                  <div className="khqr-banner">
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
                      <span className="khqr-amount-val">{formattedAmount}</span>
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
                    <div className="khqr-qr-box">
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
                      <div className="khqr-center-emblem" aria-hidden="true">
                        <span>{currency === "KHR" ? "៛" : "$"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {editingAmount ? (
                  <form
                    className="khqr-amount-editor"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setEditingAmount(false);
                    }}
                  >
                    <select
                      className="khqr-ccy-select"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      <option value="USD">USD</option>
                      <option value="KHR">KHR</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      inputMode="decimal"
                      className="khqr-amt-input"
                      placeholder={currency === "KHR" ? "e.g. 40000" : "e.g. 10.00"}
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                      autoFocus
                    />
                    <button type="submit" className="khqr-amt-done">
                      Done
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="khqr-enter-amt-btn"
                    onClick={() => setEditingAmount(true)}
                  >
                    <span className="khqr-plus-circle">+</span>
                    <span>{numericAmount > 0 ? "CHANGE AMOUNT" : "ENTER AMOUNT"}</span>
                  </button>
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
