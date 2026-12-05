import { useCallback, useEffect, useRef, useState } from "react";

const PAY_SOUND_STORAGE_KEY = "mm_pay_sound";

export const PAY_SOUND_VOICES = [
  { id: "female", label: "Bopha (Female · ស្រីមុំ)" },
  { id: "male", label: "Sokha (Male · ពិសិដ្ឋ)" },
];

const DEFAULT_SETTINGS = {
  enabled: false,
  qrEnabled: true,
  voiceType: "female",
};

function getStorageKey(userId) {
  return userId ? `${PAY_SOUND_STORAGE_KEY}:${userId}` : PAY_SOUND_STORAGE_KEY;
}

function loadPaySoundSettings(userId) {
  try {
    const raw = localStorage.getItem(getStorageKey(userId));
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled),
      qrEnabled: parsed?.qrEnabled !== undefined ? Boolean(parsed.qrEnabled) : true,
      voiceType: PAY_SOUND_VOICES.some((v) => v.id === parsed?.voiceType)
        ? parsed.voiceType
        : "female",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function savePaySoundSettings(userId, next) {
  try {
    localStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

function playPaymentChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes = [880, 1174.66]; // A5 -> D6 crisp notification chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore audio context errors
  }
}

function speakFallbackLocal(text, voiceType) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.pitch = voiceType === "female" ? 1.12 : voiceType === "male" ? 0.9 : 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

function formatSpokenAmount(amount, symbol, isKhmer = true) {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return "";
  if (symbol === "៛" || symbol === "KHR") {
    return isKhmer
      ? `${Math.round(num)} រៀល`
      : `${Math.round(num).toLocaleString("en-US")} riels`;
  }
  const fixed = Number.isInteger(num) ? String(num) : num.toFixed(2);
  return isKhmer ? `${fixed} ដុល្លារ` : `${fixed} dollars`;
}

export function usePaySound({ userId }) {
  const [settings, setSettings] = useState(() => loadPaySoundSettings(userId));
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const activeAudioRef = useRef(null);
  const activeUrlRef = useRef(null);

  useEffect(() => {
    setSettings(loadPaySoundSettings(userId));
  }, [userId]);

  useEffect(() => () => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
  }, []);

  const updateSettings = useCallback(
    (updater) => {
      setSettings((prev) => {
        const next = typeof updater === "function" ? updater(prev) : { ...prev, ...updater };
        savePaySoundSettings(userId, next);
        return next;
      });
    },
    [userId],
  );

  const togglePaySound = useCallback(() => {
    setSettings((prev) => {
      const next = { ...prev, enabled: !prev.enabled };
      savePaySoundSettings(userId, next);
      if (next.enabled) {
        playPaymentChime();
      }
      return next;
    });
  }, [userId]);

  const togglePaySoundQr = useCallback(() => {
    updateSettings((prev) => ({ ...prev, qrEnabled: !prev.qrEnabled }));
  }, [updateSettings]);

  const setVoiceType = useCallback(
    (voiceType) => {
      const valid = PAY_SOUND_VOICES.some((v) => v.id === voiceType) ? voiceType : "female";
      updateSettings((prev) => ({ ...prev, voiceType: valid }));
    },
    [updateSettings],
  );

  const playKhmerNeuralAudio = useCallback(async (khmerText, englishFallback, voiceType) => {
    try {
      const voiceParam = voiceType === "male" ? "male" : "female";
      const res = await fetch(
        `/api/tts/khmer?text=${encodeURIComponent(khmerText)}&voice=${voiceParam}`,
      );
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
      const blob = await res.blob();
      if (!blob || blob.size === 0) throw new Error("Empty TTS audio");

      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
        activeUrlRef.current = null;
      }

      const url = URL.createObjectURL(blob);
      activeUrlRef.current = url;
      const audio = new Audio(url);
      activeAudioRef.current = audio;
      audio.onended = () => {
        if (activeUrlRef.current === url) {
          URL.revokeObjectURL(url);
          activeUrlRef.current = null;
        }
      };
      await audio.play();
    } catch {
      speakFallbackLocal(englishFallback, voiceType);
    }
  }, []);

  const speakPaymentAlert = useCallback(
    ({ amount, symbol = "$", label = "", isQr = false }) => {
      const cur = settingsRef.current;
      if (!cur.enabled) return;
      if (isQr && !cur.qrEnabled) return;

      const spokenKmAmt = formatSpokenAmount(amount, symbol, true);
      const spokenEnAmt = formatSpokenAmount(amount, symbol, false);
      const cleanLabel = String(label || "").replace(/^QR from\s+/i, "").trim();

      const khmerMsg = spokenKmAmt
        ? cleanLabel
          ? `បានទទួលប្រាក់ ${spokenKmAmt} ពី ${cleanLabel}`
          : `បានទទួលប្រាក់ ${spokenKmAmt} ចូលទៅក្នុងគណនី`
        : "បានទទួលប្រាក់រួចរាល់";

      const englishMsg = spokenEnAmt
        ? cleanLabel
          ? `Received ${spokenEnAmt} from ${cleanLabel}.`
          : `Payment received. ${spokenEnAmt} added to Life Vault.`
        : "Payment received.";

      playPaymentChime();
      setTimeout(() => {
        playKhmerNeuralAudio(khmerMsg, englishMsg, cur.voiceType);
      }, 240);
    },
    [playKhmerNeuralAudio],
  );

  const testPaySound = useCallback(() => {
    const cur = settingsRef.current;
    const khmerMsg = "ប្រព័ន្ធសំឡេង PaySound ដំណើរការ។ បានទទួលប្រាក់ ១០ ដុល្លារ។";
    const englishMsg = "PaySound is active. You received 10 dollars.";
    playPaymentChime();
    setTimeout(() => {
      playKhmerNeuralAudio(khmerMsg, englishMsg, cur.voiceType);
    }, 240);
  }, [playKhmerNeuralAudio]);

  return {
    paySound: settings,
    khmerVoiceAvailable: true,
    paySoundSupported: true,
    togglePaySound,
    togglePaySoundQr,
    setVoiceType,
    speakPaymentAlert,
    testPaySound,
  };
}
