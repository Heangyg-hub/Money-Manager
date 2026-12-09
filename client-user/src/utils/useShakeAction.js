import { useCallback, useEffect, useRef, useState } from "react";

export const SHAKE_ACTION_STORAGE_KEY = "mm_shake_action";

export const SHAKE_ACTIONS = [
  { id: "none", label: "None" },
  // { id: "none", label: "None (Off)" },
  { id: "scan", label: "Scan QR" },
  { id: "my-qr", label: "My QR" },
  { id: "add-expense", label: "Quick Add Expense" },
  { id: "analytics", label: "Analytics" },
  { id: "balance", label: "Accounts & Balance" },
  { id: "bank", label: "Currency Bank" },
  { id: "goals", label: "Goals" },
  { id: "exchange", label: "Exchange Rates" },
];

export const SHAKE_ACTION_BY_ID = Object.fromEntries(
  SHAKE_ACTIONS.map((item) => [item.id, item]),
);

function getStorageKey(userId) {
  return userId ? `${SHAKE_ACTION_STORAGE_KEY}:${userId}` : SHAKE_ACTION_STORAGE_KEY;
}

function loadShakeAction(userId) {
  try {
    const saved = localStorage.getItem(getStorageKey(userId));
    if (saved && SHAKE_ACTION_BY_ID[saved]) return saved;
  } catch {
    // Ignore storage errors
  }
  return "none";
}

function saveShakeAction(userId, actionId) {
  try {
    localStorage.setItem(getStorageKey(userId), actionId);
  } catch {
    // Ignore storage errors
  }
}

export function isMotionPermissionRequired() {
  return (
    typeof window !== "undefined" &&
    typeof DeviceMotionEvent !== "undefined" &&
    typeof DeviceMotionEvent.requestPermission === "function"
  );
}

export async function requestMotionPermission() {
  if (!isMotionPermissionRequired()) return "granted";
  try {
    const result = await DeviceMotionEvent.requestPermission();
    return result === "granted" ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

/**
 * Persists the user's selected Shake Action and listens for physical device
 * shakes via the Web DeviceMotion API when enabled and unlocked.
 */
export function useShakeAction({ userId, enabled = true, onTrigger }) {
  const [shakeAction, setShakeActionState] = useState(() => loadShakeAction(userId));
  const [motionPermission, setMotionPermission] = useState(() =>
    isMotionPermissionRequired() ? "prompt" : "granted",
  );

  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  useEffect(() => {
    setShakeActionState(loadShakeAction(userId));
  }, [userId]);

  const setShakeAction = useCallback(
    async (nextAction) => {
      const validId = SHAKE_ACTION_BY_ID[nextAction] ? nextAction : "none";
      setShakeActionState(validId);
      saveShakeAction(userId, validId);

      if (validId !== "none" && isMotionPermissionRequired()) {
        const perm = await requestMotionPermission();
        setMotionPermission(perm);
        return perm;
      }
      return "granted";
    },
    [userId],
  );

  useEffect(() => {
    if (!enabled || !shakeAction || shakeAction === "none") return undefined;
    if (typeof window === "undefined" || typeof window.DeviceMotionEvent === "undefined") {
      return undefined;
    }
    if (isMotionPermissionRequired() && motionPermission === "denied") {
      return undefined;
    }

    let lastX = null;
    let lastY = null;
    let lastZ = null;
    let lastSampleTime = 0;
    let shakeHits = 0;
    let firstHitTime = 0;
    let lastTriggerTime = 0;

    const DELTA_THRESHOLD = 20;
    const REQUIRED_HITS = 2;
    const HIT_WINDOW_MS = 550;
    const COOLDOWN_MS = 1600;

    const handleMotion = (event) => {
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;

      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;
      const now = Date.now();

      if (now - lastSampleTime < 60) return;
      lastSampleTime = now;

      if (lastX === null) {
        lastX = x;
        lastY = y;
        lastZ = z;
        return;
      }

      const delta = Math.abs(x - lastX) + Math.abs(y - lastY) + Math.abs(z - lastZ);
      lastX = x;
      lastY = y;
      lastZ = z;

      if (delta < DELTA_THRESHOLD) return;
      if (now - lastTriggerTime < COOLDOWN_MS) return;

      if (now - firstHitTime > HIT_WINDOW_MS) {
        shakeHits = 1;
        firstHitTime = now;
      } else {
        shakeHits += 1;
      }

      if (shakeHits >= REQUIRED_HITS) {
        shakeHits = 0;
        firstHitTime = 0;
        lastTriggerTime = now;
        try {
          if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
            navigator.vibrate(50);
          }
        } catch {
          // Ignore vibration errors
        }
        onTriggerRef.current?.(shakeAction);
      }
    };

    window.addEventListener("devicemotion", handleMotion, { passive: true });
    return () => {
      window.removeEventListener("devicemotion", handleMotion);
    };
  }, [enabled, shakeAction, motionPermission]);

  return {
    shakeAction,
    shakeActionLabel: SHAKE_ACTION_BY_ID[shakeAction]?.label || "None",
    setShakeAction,
    motionPermission,
    requestMotionPermission: async () => {
      const perm = await requestMotionPermission();
      setMotionPermission(perm);
      return perm;
    },
  };
}
