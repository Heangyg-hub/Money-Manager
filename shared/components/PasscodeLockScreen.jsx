import { useCallback, useEffect, useState } from 'react';
import { useSecurity } from '../context/SecurityContext';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * Full-screen 4-digit passcode & biometric lock screen (ABA Mobile style).
 * Supports modes: 'unlock' | 'create' | 'change' | 'disable'
 */
export default function PasscodeLockScreen({
  mode = 'unlock',
  onCancel,
  onSuccess,
}) {
  const {
    biometricsEnabled,
    unlockWithPasscode,
    unlockWithBiometrics,
    setupPasscode,
    disablePasscode,
  } = useSecurity();

  const [step, setStep] = useState(mode === 'create' ? 'new' : mode === 'change' ? 'verify-old' : mode);
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [biometricPromptOpen, setBiometricPromptOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const triggerShake = (msg) => {
    setError(msg);
    setShaking(true);
    setPin('');
    setTimeout(() => setShaking(false), 420);
  };

  const handleBiometricUnlock = useCallback(async () => {
    if (mode !== 'unlock' || !biometricsEnabled || busy) return;
    setBiometricPromptOpen(true);
    setError('');
    try {
      const ok = await unlockWithBiometrics();
      if (ok) {
        onSuccess?.();
      }
    } catch {
      // User canceled or biometric failed — fall back to PIN keypad
    } finally {
      setBiometricPromptOpen(false);
    }
  }, [biometricsEnabled, busy, mode, onSuccess, unlockWithBiometrics]);

  // Auto-prompt biometrics on unlock screen when enabled
  useEffect(() => {
    if (mode === 'unlock' && biometricsEnabled) {
      const id = setTimeout(() => {
        handleBiometricUnlock();
      }, 220);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [mode, biometricsEnabled, handleBiometricUnlock]);

  const handleCompletePin = useCallback(
    async (completed) => {
      if (busy) return;
      setBusy(true);
      setError('');
      try {
        if (step === 'unlock') {
          const ok = await unlockWithPasscode(completed);
          if (ok) onSuccess?.();
          else triggerShake('Incorrect passcode. Try again.');
        } else if (step === 'disable') {
          const ok = await disablePasscode(completed);
          if (ok) onSuccess?.();
          else triggerShake('Incorrect passcode.');
        } else if (step === 'verify-old') {
          const ok = await unlockWithPasscode(completed);
          if (ok) {
            setPin('');
            setStep('new');
          } else {
            triggerShake('Incorrect current passcode.');
          }
        } else if (step === 'new') {
          setFirstPin(completed);
          setPin('');
          setStep('confirm');
        } else if (step === 'confirm') {
          if (completed !== firstPin) {
            setStep('new');
            setFirstPin('');
            triggerShake('Passcodes did not match. Try again.');
          } else {
            await setupPasscode(completed);
            onSuccess?.();
          }
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, disablePasscode, firstPin, onSuccess, setupPasscode, step, unlockWithPasscode],
  );

  const pressDigit = useCallback(
    (d) => {
      if (busy || pin.length >= 4) return;
      const next = pin + d;
      setPin(next);
      setError('');
      if (next.length === 4) {
        setTimeout(() => handleCompletePin(next), 90);
      }
    },
    [busy, handleCompletePin, pin],
  );

  const pressBackspace = useCallback(() => {
    if (busy) return;
    setPin((prev) => prev.slice(0, -1));
    setError('');
  }, [busy]);

  // Physical keyboard support for desktop testing
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key >= '0' && e.key <= '9') {
        pressDigit(e.key);
      } else if (e.key === 'Backspace') {
        pressBackspace();
      } else if (e.key === 'Escape' && onCancel) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel, pressBackspace, pressDigit]);

  const promptTitle =
    step === 'new'
      ? 'Create a 4-digit passcode'
      : step === 'confirm'
        ? 'Confirm your passcode'
        : step === 'verify-old'
          ? 'Enter current passcode'
          : step === 'disable'
            ? 'Enter passcode to disable'
            : 'Enter passcode to unlock';

  return (
    <div className="passcode-screen" role="dialog" aria-modal="true" aria-label={promptTitle}>
      <div className="passcode-topbar">
        {onCancel ? (
          <button type="button" className="passcode-cancel-btn" onClick={onCancel}>
            Cancel
          </button>
        ) : (
          <span />
        )}
      </div>

      <div className="passcode-body">
        <div className="passcode-badge" aria-hidden="true">
          {biometricPromptOpen ? (
            <FingerprintSvg className="passcode-badge-fp" />
          ) : (
            <div className="passcode-badge-lock">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                <path d="M17 9h-1V7a4 4 0 0 0-8 0v2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2Zm-7-2a2 2 0 1 1 4 0v2h-4V7Z" />
              </svg>
              <span className="passcode-badge-stars">••••</span>
            </div>
          )}
        </div>

        <h2 className="passcode-title">{promptTitle}</h2>

        <div className={`passcode-dots${shaking ? ' is-shaking' : ''}`} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`passcode-dot${pin.length > i ? ' is-filled' : ''}`} />
          ))}
        </div>

        <div className="passcode-error" role="alert">
          {error}
        </div>

        <div className="passcode-keypad">
          {DIGITS.map((d) => (
            <button
              key={d}
              type="button"
              className="passcode-key"
              onClick={() => pressDigit(d)}
            >
              {d}
            </button>
          ))}

          {mode === 'unlock' && biometricsEnabled ? (
            <button
              type="button"
              className="passcode-key passcode-key--icon"
              onClick={handleBiometricUnlock}
              aria-label="Unlock with biometrics"
            >
              <FingerprintSvg className="passcode-key-fp" />
            </button>
          ) : (
            <span className="passcode-key-spacer" />
          )}

          <button
            type="button"
            className="passcode-key"
            onClick={() => pressDigit('0')}
          >
            0
          </button>

          <button
            type="button"
            className="passcode-key passcode-key--icon"
            onClick={pressBackspace}
            aria-label="Backspace"
          >
            <svg viewBox="0 0 28 20" width="26" height="20" fill="currentColor">
              <path d="M9.5 1a2 2 0 0 0-1.56.75L1.4 9.37a1 1 0 0 0 0 1.26l6.54 7.62A2 2 0 0 0 9.5 19H25a2 2 0 0 0 2-2V3a2 2 0 0 0-2-2H9.5Zm11.2 12.3a1 1 0 0 1-1.4 1.4L16.5 11.9l-2.8 2.8a1 1 0 0 1-1.4-1.4l2.8-2.8-2.8-2.8a1 1 0 0 1 1.4-1.4l2.8 2.8 2.8-2.8a1 1 0 0 1 1.4 1.4l-2.8 2.8 2.8 2.8Z" />
            </svg>
          </button>
        </div>
      </div>

      {biometricPromptOpen && (
        <div className="passcode-bio-overlay" role="status" aria-live="polite">
          <div className="passcode-bio-card">
            <div className="passcode-bio-app">Money Manager</div>
            <div className="passcode-bio-sub">Use Biometric to unlock</div>
            <div className="passcode-bio-hint">Scan your fingerprint.</div>
            <div className="passcode-bio-icon-wrap">
              <FingerprintSvg className="passcode-bio-icon" />
            </div>
            <button
              type="button"
              className="passcode-bio-cancel"
              onClick={() => setBiometricPromptOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function FingerprintSvg({ className = '' }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={className}>
      <path d="M12 11a2 2 0 0 1 2 2c0 2.5-.5 4.5-1.5 6.5" />
      <path d="M8.5 11.5A3.5 3.5 0 0 1 15.5 11.5c0 3-.7 5.7-2 8" />
      <path d="M6 12a6 6 0 0 1 12 0c0 2.6-.5 5-1.4 7" />
      <path d="M4.2 10.5a8 8 0 0 1 15.6 0" />
      <path d="M7.5 16.5c.6-1.4 1-3 1-4.5" />
      <path d="M10.5 15.5c-.2 1.4-.6 2.7-1.2 3.8" />
    </svg>
  );
}
