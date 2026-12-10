import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { useGoal } from '../hooks/useGoal';
import { useDeposits, usePlaceDeposit } from '../hooks/useDeposits';
import { useThemes, useUnlockTheme, useSetGoalTheme } from '../hooks/useThemes';
import { getTheme, THEMES } from '../themes';
import PiggyScene from '../components/PiggyScene';
import CoinTray from '../components/CoinTray';
import ViewControls from '../components/ViewControls';
import ThemePicker from '../components/ThemePicker';
import {
  playCoinDropSound,
  playOinkSound,
  playRattleSound,
  playMilestoneSound,
  playJingleBellsSound,
} from '../lib/audio';

class WebGLErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function checkWebGLSupport() {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('webgl2'))
    );
  } catch {
    return false;
  }
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return undefined;
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);
  return reduced;
}

function getSolidFillLabel(count) {
  if (count <= 0) return 'Empty';
  if (count < 8) return 'Feels light';
  if (count < 18) return 'Feels heavy';
  return 'Stuffed full!';
}

export default function GoalPlayPage({
  goalId,
  symbol = '$',
  pushNotification,
  onBackToManage,
}) {
  const { data: goal, isLoading: goalLoading, isError: goalError } = useGoal(goalId);
  const { data: pendingDeposits = [] } = useDeposits(goalId, { placed: false });
  const {
    data: placedDeposits = [],
    isFetched: placedFetched,
  } = useDeposits(goalId, { placed: true, limit: 60 });
  const placeDeposit = usePlaceDeposit(goalId);
  const { data: themesData } = useThemes();
  const unlockThemeMutation = useUnlockTheme();
  const setGoalThemeMutation = useSetGoalTheme(goalId);

  const [optimisticThemeId, setOptimisticThemeId] = useState(null);
  const [previewThemeId, setPreviewThemeId] = useState(null);
  const [themeUnlockToast, setThemeUnlockToast] = useState(null);
  const previewTimerRef = useRef(null);

  useEffect(() => {
    setOptimisticThemeId(null);
    setPreviewThemeId(null);
    if (previewTimerRef.current) {
      clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
  }, [goalId]);

  useEffect(() => () => {
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
  }, []);

  const reducedMotion = usePrefersReducedMotion();
  const [webglFailed, setWebglFailed] = useState(() => !checkWebGLSupport());
  const [isTabHidden, setIsTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  // Visual / HUD state (updates on coin entry y < slot-line)
  const [hudOverride, setHudOverride] = useState(null);
  const [hiddenPendingIds, setHiddenPendingIds] = useState(() => new Set());
  const [simCoins, setSimCoins] = useState([]);
  const initializedGoalRef = useRef(null);

  const [viewMode, setViewMode] = useState('xray');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [presetCommand, setPresetCommand] = useState({ name: 'side', id: 0 });
  const [squashSignal, setSquashSignal] = useState(0);
  const [hopSignal, setHopSignal] = useState(0);
  const [glowSignal, setGlowSignal] = useState(0);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [sparkleKey, setSparkleKey] = useState(0);
  const [cracked, setCracked] = useState(false);

  const [floatLabels, setFloatLabels] = useState([]);
  const [milestoneBanner, setMilestoneBanner] = useState(null);
  const [goalReachedModal, setGoalReachedModal] = useState(false);
  const [dragIndicator, setDragIndicator] = useState({ active: false, nearSlot: false });

  const stageRef = useRef(null);
  const slotScreenPosRef = useRef({ x: 200, y: 90 });
  const [slotScreenPos, setSlotScreenPos] = useState({ x: 200, y: 90 });

  // Exit fullscreen on Escape & lock background scroll while fullscreen
  useEffect(() => {
    if (!isFullscreen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  // Track in-flight /place results keyed by depositId so landing waits for server response
  const pendingPlacementsRef = useRef(new Map());
  const enteredCoinsRef = useRef(new Set());

  useEffect(() => {
    const onVis = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Reset per-goal state when goalId changes
  useEffect(() => {
    initializedGoalRef.current = null;
    setHudOverride(null);
    setHiddenPendingIds(new Set());
    setSimCoins([]);
    setCracked(false);
    setMilestoneBanner(null);
    setGoalReachedModal(false);
    pendingPlacementsRef.current.clear();
    enteredCoinsRef.current.clear();
  }, [goalId]);

  // Spawn up to 60 most recent placed coins on initial load once placedDeposits has fetched
  useEffect(() => {
    if (!goalId || initializedGoalRef.current === goalId) return;
    if (!placedFetched) return;

    initializedGoalRef.current = goalId;
    const initial = placedDeposits.slice(0, 60).map((d) => ({
      key: `init-${d._id}`,
      depositId: d._id,
      amount: d.amount,
      isInitial: true,
      position: [
        (Math.random() - 0.5) * 1.1,
        -0.55 + Math.random() * 0.6,
        (Math.random() - 0.5) * 0.9,
      ],
      rotation: [
        (Math.random() - 0.5) * 0.8,
        Math.random() * Math.PI,
        (Math.random() - 0.5) * 0.8,
      ],
    }));
    setSimCoins(initial);
  }, [goalId, placedDeposits, placedFetched]);

  const visiblePendingCoins = useMemo(
    () => pendingDeposits.filter((c) => !hiddenPendingIds.has(c._id)),
    [pendingDeposits, hiddenPendingIds]
  );

  const activeGoal = hudOverride || goal;
  const targetAmount = Number(activeGoal?.targetAmount || 0);
  const savedDisplay = Number(
    activeGoal?.displaySaved ??
      Math.min(Number(activeGoal?.savedAmount || 0), targetAmount)
  );
  const points = Number(activeGoal?.points || 0);
  const streakDays = Number(activeGoal?.streak?.current || 0);
  const progressPct = Number(activeGoal?.progressPct || 0);
  const totalInsideCount = Math.max(simCoins.length, Number(activeGoal?.placedCount || 0));

  const applyServerLanding = useCallback(
    (depositId, amount, result, { skipSound = false } = {}) => {
      if (result?.goal) {
        setHudOverride(result.goal);
      }
      if (!skipSound) {
        setSquashSignal((s) => s + 1);
        setSparkleKey((k) => k + 1);
        playCoinDropSound();
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(30);
        }
      }

      const lid = `${depositId}-${Date.now()}`;
      setFloatLabels((prev) => [
        ...prev,
        {
          id: lid,
          text: `+${symbol}${amount}`,
          x: slotScreenPosRef.current.x,
          y: Math.max(40, slotScreenPosRef.current.y - 16),
        },
      ]);
      setTimeout(() => {
        setFloatLabels((prev) => prev.filter((item) => item.id !== lid));
      }, 1100);

      if (result?.milestoneHit) {
        const hit = result.milestoneHit;
        setMilestoneBanner(`🎉 Piggy is ${hit}% full!`);
        setGlowSignal((g) => g + 1);
        playMilestoneSound();
        if (!reducedMotion) {
          confetti({
            particleCount: hit === 100 ? 110 : 60,
            spread: 70,
            origin: { y: 0.55 },
          });
        }
        if (hit === 100) {
          setGoalReachedModal(true);
        }
      }

      if (Array.isArray(result?.newlyUnlocked) && result.newlyUnlocked.length > 0) {
        const firstId = result.newlyUnlocked[0];
        const unlockedTheme = THEMES[firstId];
        if (unlockedTheme) {
          setSparkleKey((k) => k + 1);
          setGlowSignal((g) => g + 1);
          setThemeUnlockToast({
            themeId: firstId,
            label: `Unlocked ${unlockedTheme.emoji} ${unlockedTheme.name} theme!`,
          });
          setTimeout(() => {
            setThemeUnlockToast((cur) => (cur?.themeId === firstId ? null : cur));
          }, 7000);
        }
      }
    },
    [reducedMotion, symbol]
  );

  const playThemeSwitchFeedback = useCallback((themeId) => {
    if (themeId === 'santa' || themeId === 'globe') {
      playJingleBellsSound();
    } else {
      playOinkSound();
    }
    setHopSignal((h) => h + 1);
    setGlowSignal((g) => g + 1);
  }, []);

  const handleSelectTheme = useCallback(
    (themeId) => {
      if (previewTimerRef.current) {
        clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      setPreviewThemeId(null);
      setOptimisticThemeId(themeId);
      playThemeSwitchFeedback(themeId);
      setGoalThemeMutation.mutate(themeId, {
        onError: (err) => {
          setOptimisticThemeId(null);
          pushNotification?.(err.message || 'Could not change theme', 'error');
        },
      });
    },
    [playThemeSwitchFeedback, setGoalThemeMutation, pushNotification]
  );

  const handlePreviewTheme = useCallback(
    (themeId) => {
      if (previewTimerRef.current) clearTimeout(previewTimerRef.current);
      setPreviewThemeId(themeId);
      playThemeSwitchFeedback(themeId);
      previewTimerRef.current = setTimeout(() => {
        setPreviewThemeId(null);
        previewTimerRef.current = null;
      }, 5000);
    },
    [playThemeSwitchFeedback]
  );

  const handleUnlockThemeWithPoints = useCallback(
    async (themeId) => {
      await unlockThemeMutation.mutateAsync(themeId);
      setSparkleKey((k) => k + 1);
      handleSelectTheme(themeId);
    },
    [unlockThemeMutation, handleSelectTheme]
  );

  const handleAcceptCoin = useCallback(
    (coin) => {
      const depositId = coin._id;
      // 1. Remove from tray immediately
      setHiddenPendingIds((prev) => {
        const next = new Set(prev);
        next.add(depositId);
        return next;
      });

      // If WebGL failed, place directly without 3D simulation
      if (webglFailed) {
        placeDeposit
          .mutateAsync({ depositId })
          .then((res) => {
            applyServerLanding(depositId, coin.amount, res);
          })
          .catch((err) => {
            setHiddenPendingIds((prev) => {
              const next = new Set(prev);
              next.delete(depositId);
              return next;
            });
            pushNotification?.(err.message || 'Failed to place coin', 'error');
          });
        return;
      }

      // 2. Spawn 3D coin above slot, vertical (edge-on), keeping max 70 coins
      const simKey = `drop-${depositId}-${Date.now()}`;
      setSimCoins((prev) => {
        const next = [
          ...prev,
          {
            key: simKey,
            depositId,
            amount: coin.amount,
            isInitial: false,
            position: [0, 2.05, 0],
            rotation: [Math.PI / 2, 0, (Math.random() - 0.5) * 0.25],
          },
        ];
        return next.length > 70 ? next.slice(next.length - 70) : next;
      });

      // 3. Call POST /place right away (optimistic)
      const promise = placeDeposit
        .mutateAsync({ depositId })
        .then((res) => {
          const entry = pendingPlacementsRef.current.get(depositId);
          if (entry) {
            entry.result = res;
            if (entry.entered) {
              pendingPlacementsRef.current.delete(depositId);
              applyServerLanding(depositId, coin.amount, res, { skipSound: entry.soundPlayed });
            }
          }
          return res;
        })
        .catch((err) => {
          pendingPlacementsRef.current.delete(depositId);
          // Poof: remove coin from simulation & restore to tray
          setSimCoins((prev) => prev.filter((c) => c.depositId !== depositId));
          setHiddenPendingIds((prev) => {
            const next = new Set(prev);
            next.delete(depositId);
            return next;
          });
          pushNotification?.(err.message || 'Failed to place coin', 'error');
        });

      pendingPlacementsRef.current.set(depositId, {
        entered: false,
        soundPlayed: false,
        result: null,
        amount: coin.amount,
        promise,
      });
    },
    [applyServerLanding, placeDeposit, pushNotification, webglFailed]
  );

  const handleCoinEntered = useCallback(
    (coin) => {
      const depositId = coin.depositId;
      if (enteredCoinsRef.current.has(depositId)) return;
      enteredCoinsRef.current.add(depositId);

      const entry = pendingPlacementsRef.current.get(depositId);
      if (!entry) return;
      entry.entered = true;

      if (!entry.soundPlayed) {
        entry.soundPlayed = true;
        setSquashSignal((s) => s + 1);
        setSparkleKey((k) => k + 1);
        playCoinDropSound();
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(30);
        }
      }

      if (entry.result) {
        pendingPlacementsRef.current.delete(depositId);
        applyServerLanding(depositId, entry.amount, entry.result, { skipSound: true });
      }
    },
    [applyServerLanding]
  );

  const handleSlotScreenPos = useCallback((sx, sy) => {
    slotScreenPosRef.current = { x: sx, y: sy };
    setSlotScreenPos((prev) =>
      Math.abs(prev.x - sx) > 2 || Math.abs(prev.y - sy) > 2 ? { x: sx, y: sy } : prev
    );
  }, []);

  const handleShake = useCallback(() => {
    if (cracked) return;
    setShakeSignal((s) => s + 1);
    setHopSignal((h) => h + 1);
    playRattleSound(totalInsideCount);
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([20, 35, 20]);
    }
  }, [cracked, totalInsideCount]);

  // ABA-style physical phone shake via DeviceMotionEvent (auto on Android, tap-permission on iOS)
  const [motionGranted, setMotionGranted] = useState(
    () =>
      typeof window !== 'undefined' &&
      'DeviceMotionEvent' in window &&
      typeof window.DeviceMotionEvent.requestPermission !== 'function'
  );
  const lastAccRef = useRef(null);
  const lastPhoneShakeRef = useRef(0);

  const ensureMotionPermission = useCallback(() => {
    if (
      typeof window !== 'undefined' &&
      'DeviceMotionEvent' in window &&
      typeof window.DeviceMotionEvent.requestPermission === 'function' &&
      !motionGranted
    ) {
      window.DeviceMotionEvent.requestPermission()
        .then((res) => {
          if (res === 'granted') setMotionGranted(true);
        })
        .catch(() => {});
    }
  }, [motionGranted]);

  useEffect(() => {
    if (!motionGranted || isTabHidden || cracked) return undefined;
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return undefined;

    const SHAKE_DELTA_THRESHOLD = 16;
    const SHAKE_COOLDOWN_MS = 750;

    const onDeviceMotion = (e) => {
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc || acc.x == null || acc.y == null || acc.z == null) return;

      const prev = lastAccRef.current;
      lastAccRef.current = { x: acc.x, y: acc.y, z: acc.z };
      if (!prev) return;

      const delta = Math.hypot(acc.x - prev.x, acc.y - prev.y, acc.z - prev.z);
      if (delta >= SHAKE_DELTA_THRESHOLD) {
        const now = Date.now();
        if (now - lastPhoneShakeRef.current >= SHAKE_COOLDOWN_MS) {
          lastPhoneShakeRef.current = now;
          handleShake();
        }
      }
    };

    window.addEventListener('devicemotion', onDeviceMotion, { passive: true });
    return () => {
      window.removeEventListener('devicemotion', onDeviceMotion);
      lastAccRef.current = null;
    };
  }, [motionGranted, isTabHidden, cracked, handleShake]);

  const handleShakeButtonClick = useCallback(() => {
    ensureMotionPermission();
    handleShake();
  }, [ensureMotionPermission, handleShake]);

  const handleTapPig = useCallback(() => {
    ensureMotionPermission();
    setHopSignal((h) => h + 1);
    playOinkSound();
  }, [ensureMotionPermission]);

  if (goalLoading) {
    return (
      <div className="play-page goals-shell">
        <div className="play-hud-card">Loading piggy bank...</div>
      </div>
    );
  }

  if (goalError || !activeGoal) {
    return (
      <div className="play-page goals-shell">
        <div className="goals-dialog" style={{ maxWidth: 480, margin: '24px auto' }}>
          <h3 style={{ marginTop: 0 }}>Goal not found</h3>
          <p style={{ color: 'var(--g-muted)' }}>
            We couldn&apos;t load this saving goal. Return to Manage to pick a goal.
          </p>
          <button type="button" className="goals-btn goals-btn-primary" onClick={onBackToManage}>
            Back to Manage
          </button>
        </div>
      </div>
    );
  }

  const webglFallbackCard = (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        textAlign: 'center',
        gap: 10,
      }}
    >
      <div style={{ fontSize: 42 }}>🐷</div>
      <div style={{ fontWeight: 700, fontSize: 16 }}>3D view unavailable on this device</div>
      <div style={{ fontSize: 13, color: 'var(--g-muted)', maxWidth: 320 }}>
        WebGL could not be initialized. You can still drop your waiting coins directly below.
      </div>
      {visiblePendingCoins[0] && (
        <button
          type="button"
          className="goals-btn goals-btn-primary"
          onClick={() => handleAcceptCoin(visiblePendingCoins[0])}
        >
          Add coin directly ({symbol}
          {visiblePendingCoins[0].amount})
        </button>
      )}
    </div>
  );

  const savedThemeId = optimisticThemeId || goal?.themeId || 'classic';
  const effectiveThemeId = previewThemeId || savedThemeId;
  const activeTheme = getTheme(effectiveThemeId);

  return (
    <div className="play-page goals-shell">
      {/* HUD */}
      <div className="play-hud-grid">
        <div className="play-hud-card">
          <div className="play-hud-label">Saved</div>
          <div className="play-hud-value">
            {savedDisplay.toLocaleString('en-US', { maximumFractionDigits: 2 })} {symbol}
          </div>
        </div>
        <div className="play-hud-card">
          <div className="play-hud-label">Target</div>
          <div className="play-hud-value">
            {targetAmount.toLocaleString('en-US', { maximumFractionDigits: 2 })} {symbol}
          </div>
        </div>
        <div className="play-hud-card">
          <div className="play-hud-label">Points</div>
          <div className="play-hud-value gold">{points.toLocaleString()}</div>
        </div>
        <div className="play-hud-card">
          <div className="play-hud-label">Streak</div>
          <div className="play-hud-value">
            🔥 {streakDays} {streakDays === 1 ? 'day' : 'days'}
          </div>
        </div>
        <div className="play-hud-card">
          <div className="play-hud-label">Coins waiting</div>
          <div className="play-hud-value">{visiblePendingCoins.length}</div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="play-progress-track" aria-label={`Goal progress ${progressPct.toFixed(1)}%`}>
        <div className="play-progress-fill" style={{ width: `${Math.min(100, progressPct)}%` }} />
      </div>

      {/* Milestone Banner */}
      <AnimatePresence>
        {milestoneBanner && (
          <motion.div
            className="play-milestone-banner"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
          >
            <span>{milestoneBanner}</span>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setMilestoneBanner(null)}
              aria-label="Dismiss milestone banner"
            >
              ✕
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3D Stage */}
      <div
        ref={stageRef}
        className={`play-stage ${isFullscreen ? 'is-fullscreen' : ''}`}
        style={{ background: activeTheme.bg }}
      >
        <div className="play-stage-label">
          {totalInsideCount} {totalInsideCount === 1 ? 'coin' : 'coins'} inside
        </div>

        {previewThemeId && (
          <div className="play-preview-badge" role="status" aria-live="polite">
            👀 Preview · {activeTheme.name}
          </div>
        )}

        <ViewControls
          viewMode={viewMode}
          onToggleViewMode={() => setViewMode((m) => (m === 'xray' ? 'solid' : 'xray'))}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => {
            setIsFullscreen((prev) => {
              const next = !prev;
              if (next) {
                setAutoSpin(false);
                setPresetCommand((p) => ({ name: 'front', id: p.id + 1 }));
              }
              return next;
            });
          }}
          autoSpin={autoSpin}
          onToggleSpin={() => setAutoSpin((s) => !s)}
          onShake={handleShakeButtonClick}
          shakeDisabled={cracked}
          onSelectPreset={(name) => {
            setAutoSpin(false);
            setPresetCommand((prev) => ({ name, id: prev.id + 1 }));
          }}
          reducedMotion={reducedMotion}
        />

        {dragIndicator.active && (
          <div
            className={`play-drop-ring ${dragIndicator.nearSlot ? 'hot' : ''}`}
            style={{ left: slotScreenPos.x, top: slotScreenPos.y }}
          />
        )}

        <AnimatePresence>
          {floatLabels.map((lbl) => (
            <motion.div
              key={lbl.id}
              className="play-float-label"
              initial={{ opacity: 1, left: lbl.x, top: lbl.y, scale: 0.9 }}
              animate={{ opacity: 0, top: lbl.y - 44, scale: 1.15 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.95 }}
            >
              {lbl.text}
            </motion.div>
          ))}
        </AnimatePresence>

        {webglFailed ? (
          webglFallbackCard
        ) : (
          <WebGLErrorBoundary fallback={webglFallbackCard}>
            <PiggyScene
              themeId={effectiveThemeId}
              viewMode={viewMode}
              isFullscreen={isFullscreen}
              coins={simCoins}
              autoSpin={autoSpin}
              onStopAutoSpin={() => setAutoSpin(false)}
              presetCommand={presetCommand}
              squashSignal={squashSignal}
              hopSignal={hopSignal}
              glowSignal={glowSignal}
              isHoldingCoin={dragIndicator.active}
              isCoinNearSlot={dragIndicator.nearSlot}
              shakeSignal={shakeSignal}
              sparkleKey={sparkleKey}
              cracked={cracked}
              reducedMotion={reducedMotion}
              isPaused={isTabHidden}
              onTapPig={handleTapPig}
              onCoinEntered={handleCoinEntered}
              onSlotScreenPos={handleSlotScreenPos}
              onWebGLError={() => setWebglFailed(true)}
            />
          </WebGLErrorBoundary>
        )}

        <CoinTray
          pendingCoins={visiblePendingCoins}
          symbol={symbol}
          slotScreenPos={slotScreenPos}
          stageRef={stageRef}
          onAcceptCoin={handleAcceptCoin}
          onDragStateChange={(active, nearSlot) => setDragIndicator({ active, nearSlot })}
        />
      </div>

      {/* Theme Picker */}
      <ThemePicker
        activeThemeId={savedThemeId}
        previewThemeId={previewThemeId}
        unlockedThemes={themesData?.unlockedThemes || ['classic']}
        userPoints={themesData?.points ?? points}
        userStreak={Math.max(themesData?.streak || 0, streakDays)}
        goalProgressPct={progressPct}
        goalSaved={savedDisplay}
        goalTarget={Number(activeGoal?.targetAmount || 0)}
        currencySymbol={symbol}
        isUnlocking={unlockThemeMutation.isPending}
        onSelectTheme={handleSelectTheme}
        onPreviewTheme={handlePreviewTheme}
        onUnlockWithPoints={handleUnlockThemeWithPoints}
      />

      {/* Newly Unlocked Theme Toast */}
      {themeUnlockToast && (
        <div className="goals-toast" role="status" aria-live="polite">
          <span>🎉 {themeUnlockToast.label}</span>
          <button
            type="button"
            className="goals-toast-link"
            onClick={() => {
              const id = themeUnlockToast.themeId;
              setThemeUnlockToast(null);
              handleSelectTheme(id);
            }}
          >
            Wear now
          </button>
        </div>
      )}

      {/* Bottom Controls */}
      {/* <div className="play-bottom-actions">
        <button
          type="button"
          className="goals-btn goals-btn-ghost"
          style={{ width: '100%' }}
          onClick={handleShakeButtonClick}
          disabled={cracked}
        >
          🫨 Shake phone or tap
        </button>
      </div> */}

      {/* Keyboard / Screen-reader accessible alternative to dragging */}
      {visiblePendingCoins.length > 0 && (
        <div className="play-a11y-list" aria-label="Waiting coins list">
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--g-muted)' }}>
            Waiting coins (keyboard &amp; screen-reader drop)
          </div>
          {visiblePendingCoins.map((coin) => (
            <div key={coin._id} className="play-a11y-row">
              <span>
                🪙 {symbol}
                {coin.amount} coin
              </span>
              <button
                type="button"
                className="goals-btn goals-btn-primary"
                style={{ padding: '5px 12px', fontSize: 12 }}
                onClick={() => handleAcceptCoin(coin)}
              >
                Drop in piggy
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Goal Reached Modal */}
      {goalReachedModal && (
        <div
          className="goals-dialog-overlay"
          onClick={(e) => e.target === e.currentTarget && setGoalReachedModal(false)}
        >
          <div className="goals-dialog" role="dialog" aria-modal="true" aria-labelledby="goal-reached-title">
            <div className="goals-dialog-header">
              <h2 id="goal-reached-title" className="goals-dialog-title">
                🎉 Goal Reached!
              </h2>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setGoalReachedModal(false)}
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>
            <p style={{ color: 'var(--g-muted)', fontSize: 14, marginTop: 0 }}>
              You hit 100% of <strong>{activeGoal.name}</strong>! Want to crack open the piggy bank and celebrate?
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="goals-btn goals-btn-ghost"
                onClick={() => setGoalReachedModal(false)}
              >
                Keep Piggy Intact
              </button>
              <button
                type="button"
                className="goals-btn goals-btn-primary"
                onClick={() => {
                  setCracked(true);
                  setGoalReachedModal(false);
                  playRattleSound(14);
                }}
              >
                🔨 Crack open
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
