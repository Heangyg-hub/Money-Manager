import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CylinderCollider, CuboidCollider, MeshCollider, useRapier } from '@react-three/rapier';

export function getCoinRadius(amount) {
  const n = Number(amount || 0);
  if (n >= 20) return 0.34;
  if (n >= 10) return 0.30;
  return 0.26;
}

/**
 * Builds a leak-proof ellipsoid trimesh (semi-axes 1.32 x 0.92 x 0.92, inset inside 1.5 x 1.1 x 1.1)
 * with the top slot left open and double-sided winding so coins never tunnel out.
 */
function buildPigBellyGeometry() {
  const sphere = new THREE.SphereGeometry(1, 24, 18);
  const nonIndexed = sphere.toNonIndexed();
  sphere.dispose();

  const pos = nonIndexed.getAttribute('position');
  const kept = [];

  for (let i = 0; i < pos.count; i += 3) {
    const ax = pos.getX(i) * 1.32;
    const ay = pos.getY(i) * 0.92;
    const az = pos.getZ(i) * 0.92;

    const bx = pos.getX(i + 1) * 1.32;
    const by = pos.getY(i + 1) * 0.92;
    const bz = pos.getZ(i + 1) * 0.92;

    const cx = pos.getX(i + 2) * 1.32;
    const cy = pos.getY(i + 2) * 0.92;
    const cz = pos.getZ(i + 2) * 0.92;

    const midX = (ax + bx + cx) / 3;
    const midY = (ay + by + cy) / 3;
    const midZ = (az + bz + cz) / 3;

    // Leave the top slot area open so dropped coins fall into the belly
    if (midY > 0.65 && Math.abs(midX) < 0.46 && Math.abs(midZ) < 0.24) {
      continue;
    }

    // Inward winding (a, c, b) only so Rapier normals point cleanly inward
    kept.push(ax, ay, az, cx, cy, cz, bx, by, bz);
  }

  nonIndexed.dispose();
  const belly = new THREE.BufferGeometry();
  belly.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  belly.computeVertexNormals();
  return belly;
}

function CoinBody({
  coin,
  goldMaterial,
  registerBody,
  onEnteredSlot,
  isInitial,
  cracked,
}) {
  const rbRef = useRef();
  const enteredRef = useRef(Boolean(isInitial));
  const radius = getCoinRadius(coin.amount);

  useEffect(() => {
    const rb = rbRef.current;
    if (!rb) return undefined;
    registerBody(coin.key, rb);

    if (!isInitial) {
      // Spawn vertical (edge-on) with slight downward velocity and plane spin
      rb.setLinvel({ x: (Math.random() - 0.5) * 0.4, y: -3.2, z: (Math.random() - 0.5) * 0.2 }, true);
      rb.setAngvel({ x: 0, y: 0, z: (Math.random() - 0.5) * 8 }, true);
    }

    return () => registerBody(coin.key, null);
  }, [coin.key, isInitial, registerBody]);

  useFrame(() => {
    if (!rbRef.current) return;
    const pos = rbRef.current.translation();

    // Once a coin is inside the pig (and not cracked open), keep it contained inside the belly
    if (enteredRef.current && !cracked) {
      const nx = pos.x / 1.38;
      const ny = pos.y / 0.98;
      const nz = pos.z / 0.98;
      const distSq = nx * nx + ny * ny + nz * nz;
      if (distSq > 1.0 || pos.y < -1.05 || pos.y > 0.85) {
        const inv = distSq > 0.0001 ? 0.78 / Math.sqrt(distSq) : 0;
        rbRef.current.setTranslation(
          {
            x: pos.x * inv,
            y: Math.min(0.45, Math.max(-0.55, pos.y * inv)),
            z: pos.z * inv,
          },
          true
        );
        const vel = rbRef.current.linvel();
        rbRef.current.setLinvel(
          { x: -vel.x * 0.3, y: -Math.abs(vel.y) * 0.3, z: -vel.z * 0.3 },
          true
        );
      }
      return;
    }

    if (pos.y < -1.1) {
      rbRef.current.setTranslation({ x: 0, y: -0.45, z: 0 }, true);
      rbRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
      return;
    }

    if (pos.y < 0.88) {
      enteredRef.current = true;
      onEnteredSlot?.(coin);
    }
  });

  return (
    <RigidBody
      ref={rbRef}
      position={coin.position}
      rotation={coin.rotation}
      colliders={false}
      ccd
      friction={0.35}
      restitution={0.35}
      canSleep
      linearDamping={0.25}
      angularDamping={0.25}
    >
      <CylinderCollider args={[0.03, radius]} />
      <mesh material={goldMaterial}>
        <cylinderGeometry args={[radius, radius, 0.06, 24]} />
      </mesh>
    </RigidBody>
  );
}

export default function CoinPile({
  coins,
  shakeSignal,
  hopSignal,
  cracked,
  onCoinEntered,
}) {
  const { world } = useRapier();
  const bodiesRef = useRef(new Map());
  const preSimmedRef = useRef(false);
  const lastShakeRef = useRef(shakeSignal);
  const lastHopRef = useRef(hopSignal);
  const [slotOpen, setSlotOpen] = React.useState(false);
  const prevCoinCountRef = useRef(coins.length);

  // Temporarily open the top lid only when a new coin is dropped
  useEffect(() => {
    if (coins.length > prevCoinCountRef.current) {
      const newest = coins[coins.length - 1];
      if (newest && !newest.isInitial) {
        setSlotOpen(true);
        const t = setTimeout(() => setSlotOpen(false), 1100);
        prevCoinCountRef.current = coins.length;
        return () => clearTimeout(t);
      }
    }
    prevCoinCountRef.current = coins.length;
    return undefined;
  }, [coins]);

  const bellyGeo = useMemo(() => buildPigBellyGeometry(), []);
  const goldMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#facc15'),
        metalness: 0.6,
        roughness: 0.35,
        envMapIntensity: 0,
      }),
    []
  );

  useEffect(() => {
    return () => {
      bellyGeo.dispose();
      goldMaterial.dispose();
    };
  }, [bellyGeo, goldMaterial]);

  const registerBody = React.useCallback((key, body) => {
    if (body) bodiesRef.current.set(key, body);
    else bodiesRef.current.delete(key);
  }, []);

  // Pre-simulate ~1.5s once initial coins mount so the pile starts settled
  useEffect(() => {
    if (preSimmedRef.current || coins.length === 0) return;
    const hasInitial = coins.some((c) => c.isInitial);
    if (!hasInitial) return;
    preSimmedRef.current = true;
    const id = requestAnimationFrame(() => {
      try {
        for (let i = 0; i < 90; i++) {
          world.step();
        }
      } catch {
        // Ignore if world not ready
      }
    });
    return () => cancelAnimationFrame(id);
  }, [coins, world]);

  // Tap jiggle impulse
  useEffect(() => {
    if (hopSignal === lastHopRef.current) return;
    lastHopRef.current = hopSignal;
    bodiesRef.current.forEach((rb) => {
      try {
        rb.wakeUp();
        rb.applyImpulse(
          {
            x: (Math.random() - 0.5) * 0.06,
            y: 0.06 + Math.random() * 0.06,
            z: (Math.random() - 0.5) * 0.06,
          },
          true
        );
      } catch {
        // Ignore disposed bodies
      }
    });
  }, [hopSignal]);

  // Shake impulse
  useEffect(() => {
    if (shakeSignal === lastShakeRef.current) return;
    lastShakeRef.current = shakeSignal;
    bodiesRef.current.forEach((rb) => {
      try {
        rb.wakeUp();
        rb.applyImpulse(
          {
            x: (Math.random() - 0.5) * 0.2,
            y: 0.14 + Math.random() * 0.16,
            z: (Math.random() - 0.5) * 0.2,
          },
          true
        );
      } catch {
        // Ignore disposed bodies
      }
    });
  }, [shakeSignal]);

  // Crack open: scatter coins outward
  useEffect(() => {
    if (!cracked) return;
    bodiesRef.current.forEach((rb) => {
      try {
        rb.wakeUp();
        rb.applyImpulse(
          {
            x: (Math.random() - 0.5) * 1.4,
            y: 0.8 + Math.random() * 0.8,
            z: (Math.random() - 0.5) * 1.4,
          },
          true
        );
      } catch {
        // Ignore
      }
    });
  }, [cracked]);

  return (
    <>
      {!cracked && (
        <RigidBody type="fixed" colliders={false} friction={0.4} restitution={0.2}>
          <MeshCollider type="trimesh">
            <mesh geometry={bellyGeo} visible={false} />
          </MeshCollider>
          {/* Solid safety cage inside the belly so coins never escape */}
          <CuboidCollider args={[1.1, 0.1, 0.8]} position={[0, -0.84, 0]} />
          <CuboidCollider args={[0.12, 0.9, 0.85]} position={[1.34, 0, 0]} />
          <CuboidCollider args={[0.12, 0.9, 0.85]} position={[-1.34, 0, 0]} />
          <CuboidCollider args={[1.2, 0.9, 0.12]} position={[0, 0, 0.94]} />
          <CuboidCollider args={[1.2, 0.9, 0.12]} position={[0, 0, -0.94]} />
          {!slotOpen && <CuboidCollider args={[1.1, 0.1, 0.8]} position={[0, 0.94, 0]} />}
        </RigidBody>
      )}

      {coins.map((coin) => (
        <CoinBody
          key={coin.key}
          coin={coin}
          goldMaterial={goldMaterial}
          registerBody={registerBody}
          onEnteredSlot={onCoinEntered}
          isInitial={coin.isInitial}
          cracked={cracked}
        />
      ))}
    </>
  );
}
