import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { RigidBody, CylinderCollider, CuboidCollider, MeshCollider, useRapier } from '@react-three/rapier';

export function getCoinRadius(amount) {
  const n = Number(amount || 0);
  if (n >= 20) return 0.24;
  if (n >= 10) return 0.21;
  return 0.18;
}

const COIN_THICKNESS = 0.044;
const COIN_HALF_HEIGHT = COIN_THICKNESS / 2;

function createCoinTextures() {
  const size = 256;
  const half = size / 2;

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = size;
  faceCanvas.height = size;
  const fCtx = faceCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  const drawCoinArtwork = (logoImg = null) => {
    // 1. Metallic gold radial base
    const grad = fCtx.createRadialGradient(half * 0.78, half * 0.74, 10, half, half, half);
    grad.addColorStop(0, '#fef9c3');
    grad.addColorStop(0.35, '#fde047');
    grad.addColorStop(0.76, '#eab308');
    grad.addColorStop(0.92, '#ca8a04');
    grad.addColorStop(1, '#92400e');
    fCtx.fillStyle = grad;
    fCtx.fillRect(0, 0, size, size);

    // Bump base (flat recessed field)
    bCtx.fillStyle = '#808080';
    bCtx.fillRect(0, 0, size, size);

    // 2. Outer raised rim
    fCtx.beginPath();
    fCtx.arc(half, half, half - 10, 0, Math.PI * 2);
    fCtx.lineWidth = 14;
    fCtx.strokeStyle = '#ca8a04';
    fCtx.stroke();

    fCtx.beginPath();
    fCtx.arc(half, half, half - 16, 0, Math.PI * 2);
    fCtx.lineWidth = 2.5;
    fCtx.strokeStyle = 'rgba(254, 249, 195, 0.75)';
    fCtx.stroke();

    bCtx.beginPath();
    bCtx.arc(half, half, half - 10, 0, Math.PI * 2);
    bCtx.lineWidth = 14;
    bCtx.strokeStyle = '#ececec';
    bCtx.stroke();

    // 3. Inner dotted minted ring
    fCtx.save();
    fCtx.setLineDash([4, 7]);
    fCtx.beginPath();
    fCtx.arc(half, half, half - 28, 0, Math.PI * 2);
    fCtx.lineWidth = 3;
    fCtx.strokeStyle = 'rgba(146, 64, 14, 0.65)';
    fCtx.stroke();
    fCtx.restore();

    bCtx.save();
    bCtx.setLineDash([4, 7]);
    bCtx.beginPath();
    bCtx.arc(half, half, half - 28, 0, Math.PI * 2);
    bCtx.lineWidth = 3;
    bCtx.strokeStyle = '#d4d4d4';
    bCtx.stroke();
    bCtx.restore();

    // 4. Center medallion & system logo
    fCtx.beginPath();
    fCtx.arc(half, half, half - 46, 0, Math.PI * 2);
    fCtx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    fCtx.fill();
    fCtx.lineWidth = 2;
    fCtx.strokeStyle = 'rgba(161, 98, 7, 0.45)';
    fCtx.stroke();

    if (logoImg) {
      const logoSize = size * 0.52;
      const offset = (size - logoSize) / 2;
      fCtx.save();
      fCtx.globalAlpha = 0.92;
      fCtx.drawImage(logoImg, offset, offset, logoSize, logoSize);
      fCtx.restore();

      bCtx.save();
      bCtx.globalAlpha = 0.55;
      bCtx.drawImage(logoImg, offset, offset, logoSize, logoSize);
      bCtx.restore();
    } else {
      fCtx.fillStyle = '#92400e';
      fCtx.font = '900 72px system-ui, sans-serif';
      fCtx.textAlign = 'center';
      fCtx.textBaseline = 'middle';
      fCtx.fillText('$', half, half + 4);

      bCtx.fillStyle = '#e5e5e5';
      bCtx.font = '900 72px system-ui, sans-serif';
      bCtx.textAlign = 'center';
      bCtx.textBaseline = 'middle';
      bCtx.fillText('$', half, half + 4);
    }
  };

  drawCoinArtwork(null);

  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = 4;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      drawCoinArtwork(img);
      faceTex.needsUpdate = true;
      bumpTex.needsUpdate = true;
    };
    img.src = '/Logo_system/accounting.svg';
  }

  return { faceTex, bumpTex };
}

/**
 * Builds a leak-proof ellipsoid trimesh (semi-axes 1.14 x 0.74 x 0.74, inset by max coin radius
 * inside the 1.5 x 1.1 x 1.1 outer shell) with the top slot left open so coins never poke out.
 */
function buildPigBellyGeometry() {
  const sphere = new THREE.SphereGeometry(1, 24, 18);
  const nonIndexed = sphere.toNonIndexed();
  sphere.dispose();

  const pos = nonIndexed.getAttribute('position');
  const kept = [];

  for (let i = 0; i < pos.count; i += 3) {
    const ax = pos.getX(i) * 1.14;
    const ay = pos.getY(i) * 0.74;
    const az = pos.getZ(i) * 0.74;

    const bx = pos.getX(i + 1) * 1.14;
    const by = pos.getY(i + 1) * 0.74;
    const bz = pos.getZ(i + 1) * 0.74;

    const cx = pos.getX(i + 2) * 1.14;
    const cy = pos.getY(i + 2) * 0.74;
    const cz = pos.getZ(i + 2) * 0.74;

    const midX = (ax + bx + cx) / 3;
    const midY = (ay + by + cy) / 3;
    const midZ = (az + bz + cz) / 3;

    // Leave the top slot area open so dropped coins fall into the belly
    if (midY > 0.5 && Math.abs(midX) < 0.44 && Math.abs(midZ) < 0.24) {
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
  coinMaterials,
  registerBody,
  onEnteredSlot,
  isInitial,
  cracked,
  viewMode,
  activeUntilRef,
}) {
  const rbRef = useRef();
  const meshRef = useRef();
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
    if (meshRef.current) {
      meshRef.current.visible = viewMode !== 'solid' || cracked || !enteredRef.current;
    }
    const rb = rbRef.current;
    if (!rb || rb.isSleeping()) return;
    const pos = rb.translation();

    // Emergency escape guard & settle-to-sleep so coins never micro-jitter forever
    if (enteredRef.current && !cracked) {
      const now = performance.now();
      if (now > activeUntilRef.current) {
        const vel = rb.linvel();
        const ang = rb.angvel();
        const linSq = vel.x * vel.x + vel.y * vel.y + vel.z * vel.z;
        const angSq = ang.x * ang.x + ang.y * ang.y + ang.z * ang.z;
        if ((linSq < 0.04 && angSq < 0.12) || now > activeUntilRef.current + 900) {
          rb.setLinvel({ x: 0, y: 0, z: 0 }, false);
          rb.setAngvel({ x: 0, y: 0, z: 0 }, false);
          rb.sleep();
          return;
        }
      }

      const nx = pos.x / 1.16;
      const ny = pos.y / 0.76;
      const nz = pos.z / 0.76;
      const distSq = nx * nx + ny * ny + nz * nz;
      if (distSq > 1.15 || pos.y < -0.84 || pos.y > 0.78) {
        const inv = distSq > 0.0001 ? 0.94 / Math.sqrt(distSq) : 0;
        rb.setTranslation(
          {
            x: pos.x * inv,
            y: Math.min(0.55, Math.max(-0.66, pos.y * inv)),
            z: pos.z * inv,
          },
          true
        );
        const vel = rb.linvel();
        rb.setLinvel(
          { x: -vel.x * 0.15, y: -Math.abs(vel.y) * 0.15, z: -vel.z * 0.15 },
          true
        );
      }
      return;
    }

    if (pos.y < -0.9) {
      rb.setTranslation({ x: 0, y: -0.35, z: 0 }, true);
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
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
      friction={0.55}
      restitution={0.14}
      canSleep
      linearDamping={0.55}
      angularDamping={0.7}
    >
      <CylinderCollider args={[COIN_HALF_HEIGHT, radius]} />
      <mesh ref={meshRef} material={coinMaterials}>
        <cylinderGeometry args={[radius, radius, COIN_THICKNESS, 28]} />
      </mesh>
    </RigidBody>
  );
}

export default function CoinPile({
  coins,
  shakeSignal,
  hopSignal,
  cracked,
  viewMode = 'xray',
  onCoinEntered,
}) {
  const { world } = useRapier();
  const bodiesRef = useRef(new Map());
  const preSimmedRef = useRef(false);
  const lastShakeRef = useRef(shakeSignal);
  const lastHopRef = useRef(hopSignal);
  const activeUntilRef = useRef(typeof performance !== 'undefined' ? performance.now() + 1400 : 0);
  const [slotOpen, setSlotOpen] = React.useState(false);
  const prevCoinCountRef = useRef(coins.length);

  // Temporarily open the top lid only when a new coin is dropped
  useEffect(() => {
    if (coins.length > prevCoinCountRef.current) {
      const newest = coins[coins.length - 1];
      if (newest && !newest.isInitial) {
        activeUntilRef.current = performance.now() + 2000;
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
  const { faceTex, bumpTex, coinMaterials } = useMemo(() => {
    const { faceTex: fTex, bumpTex: bTex } = createCoinTextures();
    const rimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eab308'),
      metalness: 0.72,
      roughness: 0.28,
      envMapIntensity: 0,
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: fTex,
      bumpMap: bTex,
      bumpScale: 0.018,
      metalness: 0.58,
      roughness: 0.32,
      envMapIntensity: 0,
    });
    return {
      faceTex: fTex,
      bumpTex: bTex,
      coinMaterials: [rimMat, faceMat, faceMat],
    };
  }, []);

  useEffect(() => {
    return () => {
      bellyGeo.dispose();
      faceTex.dispose();
      bumpTex.dispose();
      coinMaterials[0].dispose();
      coinMaterials[1].dispose();
    };
  }, [bellyGeo, faceTex, bumpTex, coinMaterials]);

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
    activeUntilRef.current = performance.now() + 1800;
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
    activeUntilRef.current = performance.now() + 2000;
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
          <CuboidCollider args={[0.9, 0.1, 0.65]} position={[0, -0.84, 0]} />
          <CuboidCollider args={[0.12, 0.75, 0.7]} position={[1.18, 0, 0]} />
          <CuboidCollider args={[0.12, 0.75, 0.7]} position={[-1.18, 0, 0]} />
          <CuboidCollider args={[1.0, 0.75, 0.12]} position={[0, 0, 0.78]} />
          <CuboidCollider args={[1.0, 0.75, 0.12]} position={[0, 0, -0.78]} />
          {!slotOpen && <CuboidCollider args={[0.9, 0.1, 0.65]} position={[0, 0.8, 0]} />}
        </RigidBody>
      )}

      {coins.map((coin) => (
        <CoinBody
          key={coin.key}
          coin={coin}
          coinMaterials={coinMaterials}
          registerBody={registerBody}
          onEnteredSlot={onCoinEntered}
          isInitial={coin.isInitial}
          cracked={cracked}
          viewMode={viewMode}
          activeUntilRef={activeUntilRef}
        />
      ))}
    </>
  );
}
