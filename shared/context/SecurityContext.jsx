import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import FingerprintJS from '@fingerprintjs/fingerprintjs';

const SECURITY_STORAGE_KEY = 'mm_app_security';
const LOCK_IDLE_MS = 30_000;

const SecurityContext = createContext({
  enabled: false,
  biometricsEnabled: false,
  biometricsSupported: false,
  deviceId: '',
  locked: false,
  unlockWithPasscode: async () => false,
  unlockWithBiometrics: async () => false,
  setupPasscode: async () => {},
  disablePasscode: async () => false,
  enableBiometrics: async () => false,
  disableBiometrics: () => {},
  lockNow: () => {},
});

function loadSecurityState() {
  try {
    const raw = localStorage.getItem(SECURITY_STORAGE_KEY);
    if (!raw) {
      return {
        enabled: false,
        passcodeHash: '',
        biometricsEnabled: false,
        credentialId: '',
        deviceId: '',
      };
    }
    const parsed = JSON.parse(raw);
    return {
      enabled: Boolean(parsed?.enabled && parsed?.passcodeHash),
      passcodeHash: parsed?.passcodeHash || '',
      biometricsEnabled: Boolean(parsed?.biometricsEnabled && parsed?.credentialId),
      credentialId: parsed?.credentialId || '',
      deviceId: parsed?.deviceId || '',
    };
  } catch {
    return {
      enabled: false,
      passcodeHash: '',
      biometricsEnabled: false,
      credentialId: '',
      deviceId: '',
    };
  }
}

function saveSecurityState(next) {
  try {
    localStorage.setItem(SECURITY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

async function hashPasscode(pin, salt) {
  const input = `${salt || 'mm-device'}:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback deterministic hash when crypto.subtle is unavailable
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `f_${(h >>> 0).toString(16)}`;
}

function toBase64Url(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

export function SecurityProvider({ children }) {
  const [state, setState] = useState(loadSecurityState);
  const [locked, setLocked] = useState(() => loadSecurityState().enabled);
  const [biometricsSupported, setBiometricsSupported] = useState(false);
  const [deviceId, setDeviceId] = useState(() => loadSecurityState().deviceId || '');
  const hiddenAtRef = useRef(null);

  // Compute browser/device fingerprint via @fingerprintjs/fingerprintjs
  useEffect(() => {
    let cancelled = false;
    FingerprintJS.load()
      .then((fp) => fp.get())
      .then((result) => {
        if (cancelled || !result?.visitorId) return;
        setDeviceId(result.visitorId);
      })
      .catch(() => {
        // Fallback if fingerprint probe is blocked by privacy extensions
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Check if WebAuthn platform biometrics (Fingerprint / Face ID) is available
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !== 'function'
    ) {
      setBiometricsSupported(false);
      return;
    }
    window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()
      .then((available) => setBiometricsSupported(Boolean(available)))
      .catch(() => setBiometricsSupported(false));
  }, []);

  // Auto-lock when app stays backgrounded > LOCK_IDLE_MS
  useEffect(() => {
    if (!state.enabled) {
      setLocked(false);
      return undefined;
    }
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
      } else if (hiddenAtRef.current && Date.now() - hiddenAtRef.current > LOCK_IDLE_MS) {
        setLocked(true);
        hiddenAtRef.current = null;
      } else {
        hiddenAtRef.current = null;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [state.enabled]);

  const activeSalt = state.deviceId || deviceId || 'mm-device';

  const setupPasscode = useCallback(
    async (pin) => {
      const salt = deviceId || state.deviceId || 'mm-device';
      const passcodeHash = await hashPasscode(pin, salt);
      const next = {
        ...state,
        enabled: true,
        passcodeHash,
        deviceId: salt,
      };
      saveSecurityState(next);
      setState(next);
      setLocked(false);
    },
    [deviceId, state],
  );

  const verifyPasscode = useCallback(
    async (pin) => {
      if (!state.enabled || !state.passcodeHash) return false;
      const hash = await hashPasscode(pin, activeSalt);
      if (hash === state.passcodeHash) return true;
      // Also check fallback salt if FingerprintJS ID resolved after setup
      if (deviceId && deviceId !== activeSalt) {
        const alt = await hashPasscode(pin, deviceId);
        return alt === state.passcodeHash;
      }
      return false;
    },
    [activeSalt, deviceId, state.enabled, state.passcodeHash],
  );

  const unlockWithPasscode = useCallback(
    async (pin) => {
      const ok = await verifyPasscode(pin);
      if (ok) setLocked(false);
      return ok;
    },
    [verifyPasscode],
  );

  const disablePasscode = useCallback(
    async (pin) => {
      const ok = await verifyPasscode(pin);
      if (!ok) return false;
      const next = {
        enabled: false,
        passcodeHash: '',
        biometricsEnabled: false,
        credentialId: '',
        deviceId: deviceId || state.deviceId || '',
      };
      saveSecurityState(next);
      setState(next);
      setLocked(false);
      return true;
    },
    [deviceId, state.deviceId, verifyPasscode],
  );

  const enableBiometrics = useCallback(
    async (userLabel = 'Money Manager User') => {
      if (!biometricsSupported || !window.PublicKeyCredential) {
        throw new Error('Biometrics is not supported on this device or browser.');
      }
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);
      const userIdBytes = new TextEncoder().encode(deviceId || state.deviceId || 'mm-user');

      const credential = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: {
            name: 'Money Manager',
            id: window.location.hostname,
          },
          user: {
            id: userIdBytes,
            name: userLabel,
            displayName: userLabel,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
          },
          timeout: 60_000,
        },
      });

      if (!credential?.rawId) {
        throw new Error('Could not register biometric credential.');
      }

      const credentialId = toBase64Url(credential.rawId);
      const next = {
        ...state,
        biometricsEnabled: true,
        credentialId,
        deviceId: deviceId || state.deviceId || '',
      };
      saveSecurityState(next);
      setState(next);
      return true;
    },
    [biometricsSupported, deviceId, state],
  );

  const disableBiometrics = useCallback(() => {
    const next = {
      ...state,
      biometricsEnabled: false,
      credentialId: '',
    };
    saveSecurityState(next);
    setState(next);
  }, [state]);

  const unlockWithBiometrics = useCallback(async () => {
    if (!state.biometricsEnabled || !state.credentialId || !window.PublicKeyCredential) {
      return false;
    }
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: fromBase64Url(state.credentialId),
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60_000,
      },
    });
    if (assertion) {
      setLocked(false);
      return true;
    }
    return false;
  }, [state.biometricsEnabled, state.credentialId]);

  const lockNow = useCallback(() => {
    if (state.enabled) setLocked(true);
  }, [state.enabled]);

  return (
    <SecurityContext.Provider
      value={{
        enabled: state.enabled,
        biometricsEnabled: state.biometricsEnabled,
        biometricsSupported,
        deviceId: deviceId || state.deviceId,
        locked,
        unlockWithPasscode,
        unlockWithBiometrics,
        setupPasscode,
        disablePasscode,
        enableBiometrics,
        disableBiometrics,
        lockNow,
      }}
    >
      {children}
    </SecurityContext.Provider>
  );
}

export const useSecurity = () => useContext(SecurityContext);
