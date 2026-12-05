import { useCallback, useEffect, useRef, useState } from "react";

const PAY_SOUND_STORAGE_KEY = "mm_pay_sound";

export const PAY_SOUND_VOICES = [
  { id: "auto", label: "Auto (Default)" },
  { id: "female", label: "Bopha (Female)" },
  { id: "male", label: "Sokha (Male)" },
];

const DEFAULT_SETTINGS = {
  enabled: false,
  qrEnabled: true,
  voiceType: "auto",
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
        : "auto",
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

function hasKhmerVoice() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.some((v) => /^km/i.test(v.lang) || /khmer|cambodia/i.test(v.name));
}

function pickSpeechVoice(voiceType, useKhmer = false) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;

  const khmerVoices = voices.filter(
    (v) => /^km/i.test(v.lang) || /khmer|cambodia/i.test(v.name),
  );
  const englishVoices = voices.filter((v) => /^en/i.test(v.lang));
  const pool =
    useKhmer && khmerVoices.length
      ? khmerVoices
      : englishVoices.length
        ? englishVoices
        : voices;

  if (voiceType === "female") {
    return (
      pool.find((v) => /female|samantha|victoria|karen|zira|aria|jenny|bopha|google us english/i.test(v.name)) ||
      pool[0]
    );
  }
  if (voiceType === "male") {
    return (
      pool.find((v) => /male|daniel|alex|david|mark|guy|george|sokha|google uk english male/i.test(v.name)) ||
      pool[pool.length - 1]
    );
  }
  return pool[0];
}

function speakText(text, voiceType, useKhmer = false) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const chosen = pickSpeechVoice(voiceType, useKhmer);
    if (chosen) utterance.voice = chosen;
    utterance.lang = useKhmer ? chosen?.lang || "km-KH" : chosen?.lang || "en-US";
    utterance.rate = 1.0;
    utterance.pitch = voiceType === "female" ? 1.12 : voiceType === "male" ? 0.9 : 1.0;
    utterance.volume = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

function formatSpokenAmount(amount, symbol, isKhmer = false) {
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
  const [khmerVoiceAvailable, setKhmerVoiceAvailable] = useState(() => hasKhmerVoice());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    setSettings(loadPaySoundSettings(userId));
  }, [userId]);

  // Warm up speechSynthesis voices list and detect Khmer (km-KH) support
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return undefined;
    const syncVoices = () => {
      window.speechSynthesis.getVoices();
      setKhmerVoiceAvailable(hasKhmerVoice());
    };
    syncVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", syncVoices);
    };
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
      const valid = PAY_SOUND_VOICES.some((v) => v.id === voiceType) ? voiceType : "auto";
      updateSettings((prev) => ({ ...prev, voiceType: valid }));
    },
    [updateSettings],
  );

  const speakPaymentAlert = useCallback(({ amount, symbol = "$", label = "", isQr = false }) => {
    const cur = settingsRef.current;
    if (!cur.enabled) return;
    if (isQr && !cur.qrEnabled) return;

    const useKhmer = hasKhmerVoice();
    const spokenAmt = formatSpokenAmount(amount, symbol, useKhmer);
    const cleanLabel = String(label || "").replace(/^QR from\s+/i, "").trim();

    let message;
    if (useKhmer) {
      message = spokenAmt
        ? cleanLabel
          ? `បានទទួលប្រាក់ ${spokenAmt} ពី ${cleanLabel}`
          : `បានទទួលប្រាក់ ${spokenAmt} ចូលទៅក្នុង Life Vault`
        : "បានទទួលប្រាក់រួចរាល់";
    } else {
      message = spokenAmt
        ? cleanLabel
          ? `Received ${spokenAmt} from ${cleanLabel}.`
          : `Payment received. ${spokenAmt} added to Life Vault.`
        : "Payment received.";
    }

    playPaymentChime();
    setTimeout(() => {
      speakText(message, cur.voiceType, useKhmer);
    }, 240);
  }, []);

  const testPaySound = useCallback(() => {
    const cur = settingsRef.current;
    const useKhmer = hasKhmerVoice();
    const message = useKhmer
      ? "ប្រព័ន្ធសំឡេង PaySound ដំណើរការ។ បានទទួលប្រាក់ ១០ ដុល្លារ។"
      : "PaySound is active. You received 10 dollars.";
    playPaymentChime();
    setTimeout(() => {
      speakText(message, cur.voiceType, useKhmer);
    }, 240);
  }, []);

  return {
    paySound: settings,
    khmerVoiceAvailable,
    paySoundSupported:
      typeof window !== "undefined" && "speechSynthesis" in window,
    togglePaySound,
    togglePaySoundQr,
    setVoiceType,
    speakPaymentAlert,
    testPaySound,
  };
}
