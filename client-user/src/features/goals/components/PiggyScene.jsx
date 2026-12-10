import React, { useRef, useEffect, useMemo, useState, Suspense } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import Piggy from './Piggy';
import CoinPile from './CoinPile';
import SnowParticles from './SnowParticles';
import { getTheme } from '../themes';

const PRESET_TARGETS = {
  side: { yaw: 0, pitch: 0.14 },
  front: { yaw: -Math.PI / 2, pitch: 0.12 },
  back: { yaw: Math.PI / 2, pitch: 0.12 },
  top: { yaw: 0, pitch: 1.35 }, // clamped within [-1.3, 1.3] or 1.45 for top
};

function shortestAngleDiff(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function SparkleBurst({ burstKey, reducedMotion }) {
  const groupRef = useRef();
  const [active, setActive] = useState(false);
  const ageRef = useRef(0);

  const particles = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * Math.PI * 2;
      const speed = 1.4 + Math.random() * 1.4;
      return {
        vx: Math.cos(angle) * speed,
        vy: 1.2 + Math.random() * 1.5,
        vz: Math.sin(angle) * speed,
      };
    });
  }, []);

  useEffect(() => {
    if (!burstKey || reducedMotion) return;
    ageRef.current = 0;
    setActive(true);
  }, [burstKey, reducedMotion]);

  useFrame((_, delta) => {
    if (!active || !groupRef.current) return;
    ageRef.current += delta;
    if (ageRef.current > 0.75) {
      setActive(false);
      return;
    }
    const t = ageRef.current;
    groupRef.current.children.forEach((child, idx) => {
      const p = particles[idx];
      child.position.set(p.vx * t, 0.95 + p.vy * t - 2.6 * t * t, p.vz * t);
      const s = Math.max(0.01, 1 - t / 0.75);
      child.scale.setScalar(s);
    });
  });

  if (!active) return null;

  return (
    <group ref={groupRef}>
      {particles.map((_, idx) => (
        <mesh key={idx} position={[0, 0.95, 0]}>
          <octahedronGeometry args={[0.06, 0]} />
          <meshBasicMaterial color={idx % 2 === 0 ? '#facc15' : '#ec4899'} />
        </mesh>
      ))}
    </group>
  );
}

function SceneRig({
  themeId,
  viewMode,
  isFullscreen,
  coins,
  autoSpin,
  presetCommand,
  orbitDeltaRef,
  orbitVelRef,
  isDraggingOrbitRef,
  squashSignal,
  hopSignal,
  glowSignal,
  isHoldingCoin,
  isCoinNearSlot,
  shakeSignal,
  sparkleKey,
  cracked,
  reducedMotion,
  onCoinEntered,
  onSlotScreenPos,
}) {
  const rigRef = useRef();
  const yawRef = useRef(-0.55);
  const pitchRef = useRef(0.18);
  const tweenTargetRef = useRef(null);
  const lastPresetIdRef = useRef(0);
  const { camera, size } = useThree();
  const slotVec = useMemo(() => new THREE.Vector3(0, 1.15, 0), []);

  // Responsive camera distance so pig fits cleanly from 320px up (zoomed out slightly in fullscreen)
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    let dist;
    if (isFullscreen) {
      if (aspect < 0.75) {
        dist = Math.min(8.8, Math.max(7.4, 4.0 / Math.max(0.45, aspect)));
      } else if (aspect < 1.1) {
        dist = 7.0;
      } else {
        dist = 6.0;
      }
    } else {
      dist = aspect < 1.1 ? 6.2 : 5.1;
    }
    camera.position.set(0, 0.65, dist);
    camera.lookAt(0, -0.05, 0);
  }, [camera, size.width, size.height, isFullscreen]);

  useEffect(() => {
    if (presetCommand && presetCommand.id !== lastPresetIdRef.current) {
      lastPresetIdRef.current = presetCommand.id;
      const target = PRESET_TARGETS[presetCommand.name] || PRESET_TARGETS.side;
      tweenTargetRef.current = {
        yaw: target.yaw,
        pitch: presetCommand.name === 'top' ? 1.45 : target.pitch,
      };
    }
  }, [presetCommand]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    if (orbitDeltaRef.current.dyaw !== 0 || orbitDeltaRef.current.dpitch !== 0) {
      tweenTargetRef.current = null;
      yawRef.current += orbitDeltaRef.current.dyaw;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + orbitDeltaRef.current.dpitch,
        -1.3,
        1.3
      );
      orbitDeltaRef.current.dyaw = 0;
      orbitDeltaRef.current.dpitch = 0;
    } else if (!isDraggingOrbitRef.current) {
      if (tweenTargetRef.current) {
        const dy = shortestAngleDiff(yawRef.current, tweenTargetRef.current.yaw);
        const dp = tweenTargetRef.current.pitch - pitchRef.current;
        yawRef.current += dy * Math.min(1, dt * 8);
        pitchRef.current += dp * Math.min(1, dt * 8);
        if (Math.abs(dy) < 0.005 && Math.abs(dp) < 0.005) {
          tweenTargetRef.current = null;
        }
      } else if (autoSpin && !reducedMotion) {
        yawRef.current += 0.9 * dt;
      } else if (
        Math.abs(orbitVelRef.current.vyaw) > 0.0005 ||
        Math.abs(orbitVelRef.current.vpitch) > 0.0005
      ) {
        yawRef.current += orbitVelRef.current.vyaw * dt;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current + orbitVelRef.current.vpitch * dt,
          -1.3,
          1.3
        );
        orbitVelRef.current.vyaw *= Math.pow(0.06, dt);
        orbitVelRef.current.vpitch *= Math.pow(0.06, dt);
      }
    }

    if (rigRef.current) {
      rigRef.current.rotation.y = yawRef.current;
      rigRef.current.rotation.x = pitchRef.current;
    }

    // Project 3D slot position to stage screen coordinates
    if (rigRef.current && onSlotScreenPos) {
      slotVec.set(0, 1.15, 0);
      rigRef.current.localToWorld(slotVec);
      slotVec.project(camera);
      const sx = ((slotVec.x + 1) / 2) * size.width;
      const sy = ((-slotVec.y + 1) / 2) * size.height;
      onSlotScreenPos(sx, sy);
    }
  });

  return (
    <group ref={rigRef}>
      <Physics gravity={[0, -14, 0]}>
        <CoinPile
          coins={coins}
          shakeSignal={shakeSignal}
          hopSignal={hopSignal}
          cracked={cracked}
          viewMode={viewMode}
          onCoinEntered={onCoinEntered}
        />
      </Physics>
      <Piggy
        themeId={themeId}
        viewMode={viewMode}
        coinCount={coins.length}
        squashSignal={squashSignal}
        hopSignal={hopSignal}
        glowSignal={glowSignal}
        shakeSignal={shakeSignal}
        isHoldingCoin={isHoldingCoin}
        isCoinNearSlot={isCoinNearSlot}
        cracked={cracked}
        reducedMotion={reducedMotion}
      />
      <SparkleBurst burstKey={sparkleKey} reducedMotion={reducedMotion} />
    </group>
  );
}

export default function PiggyScene({
  themeId = 'classic',
  viewMode,
  isFullscreen = false,
  coins,
  autoSpin,
  onStopAutoSpin,
  presetCommand,
  squashSignal,
  hopSignal,
  glowSignal,
  isHoldingCoin,
  isCoinNearSlot,
  shakeSignal,
  sparkleKey,
  cracked,
  reducedMotion,
  isPaused,
  onTapPig,
  onCoinEntered,
  onSlotScreenPos,
  onWebGLError,
}) {
  const orbitDeltaRef = useRef({ dyaw: 0, dpitch: 0 });
  const orbitVelRef = useRef({ vyaw: 0, vpitch: 0 });
  const isDraggingOrbitRef = useRef(false);
  const pointerDownRef = useRef({ x: 0, y: 0, lastX: 0, lastY: 0, moved: 0 });

  const handlePointerDown = (e) => {
    isDraggingOrbitRef.current = true;
    orbitVelRef.current = { vyaw: 0, vpitch: 0 };
    pointerDownRef.current = {
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: 0,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDraggingOrbitRef.current) return;
    const dx = e.clientX - pointerDownRef.current.lastX;
    const dy = e.clientY - pointerDownRef.current.lastY;
    pointerDownRef.current.lastX = e.clientX;
    pointerDownRef.current.lastY = e.clientY;
    pointerDownRef.current.moved += Math.hypot(dx, dy);

    if (pointerDownRef.current.moved > 4 && autoSpin) {
      onStopAutoSpin?.();
    }

    const dyaw = dx * 0.011;
    const dpitch = dy * 0.009;
    orbitDeltaRef.current.dyaw += dyaw;
    orbitDeltaRef.current.dpitch += dpitch;
    orbitVelRef.current = { vyaw: dyaw * 30, vpitch: dpitch * 30 };
  };

  const handlePointerUp = () => {
    if (!isDraggingOrbitRef.current) return;
    isDraggingOrbitRef.current = false;
    if (pointerDownRef.current.moved < 6) {
      orbitVelRef.current = { vyaw: 0, vpitch: 0 };
      onTapPig?.();
    }
  };

  return (
    <div
      style={{ position: 'absolute', inset: 0 }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <Canvas
        dpr={[1, 2]}
        frameloop={isPaused ? 'never' : 'always'}
        camera={{ fov: 42, near: 0.1, far: 50, position: [0, 0.65, 5.2] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (ev) => {
            ev.preventDefault();
            onWebGLError?.();
          });
        }}
      >
        <ambientLight color="#ffffff" intensity={0.75} />
        <directionalLight position={[3, 5, 4]} intensity={0.9} color="#ffffff" />
        <pointLight position={[0, 0, 1.5]} intensity={0.8} distance={8} color="#ec4899" />

        <SnowParticles visible={Boolean(getTheme(themeId).snow)} reducedMotion={reducedMotion} />

        <Suspense fallback={null}>
          <SceneRig
            themeId={themeId}
            viewMode={viewMode}
            isFullscreen={isFullscreen}
            coins={coins}
            autoSpin={autoSpin}
            presetCommand={presetCommand}
            orbitDeltaRef={orbitDeltaRef}
            orbitVelRef={orbitVelRef}
            isDraggingOrbitRef={isDraggingOrbitRef}
            squashSignal={squashSignal}
            hopSignal={hopSignal}
            glowSignal={glowSignal}
            isHoldingCoin={isHoldingCoin}
            isCoinNearSlot={isCoinNearSlot}
            shakeSignal={shakeSignal}
            sparkleKey={sparkleKey}
            cracked={cracked}
            reducedMotion={reducedMotion}
            onCoinEntered={onCoinEntered}
            onSlotScreenPos={onSlotScreenPos}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
