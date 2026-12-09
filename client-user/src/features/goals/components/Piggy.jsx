import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

const FRESNEL_VERTEX = `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRESNEL_FRAGMENT = `
  uniform float uGlow;
  uniform float uSolidMix;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 v = normalize(vViewDirW);
    float ndotv = abs(dot(n, v));
    float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.4);
    vec3 lightDir = normalize(vec3(0.35, 0.85, 0.55));
    vec3 halfDir = normalize(v + lightDir);
    float spec = pow(max(dot(n, halfDir), 0.0), 42.0) * 0.42;
    vec3 pink = vec3(0.92, 0.34, 0.62);
    vec3 rimPink = vec3(0.96, 0.62, 0.82);
    vec3 xrayCol = mix(pink, rimPink, fresnel * 0.7) + vec3(spec) + vec3(0.35, 0.25, 0.05) * uGlow;
    float diffuse = 0.45 + 0.55 * max(dot(n, lightDir), 0.0);
    vec3 solidCol = pink * diffuse + vec3(spec * 0.65) + vec3(0.35, 0.25, 0.05) * uGlow;
    vec3 col = mix(xrayCol, solidCol, uSolidMix);
    float xrayAlpha = clamp(0.14 + fresnel * 0.48 + spec * 0.3 + uGlow * 0.25, 0.0, 0.92);
    float alpha = mix(xrayAlpha, 1.0, uSolidMix);
    gl_FragColor = vec4(col, alpha);
  }
`;

export default function Piggy({
  viewMode = 'xray',
  coinCount = 0,
  squashSignal = 0,
  hopSignal = 0,
  glowSignal = 0,
  isHoldingCoin = false,
  isCoinNearSlot = false,
  cracked = false,
  reducedMotion = false,
}) {
  const rootRef = useRef();
  const leftHalfRef = useRef();
  const rightHalfRef = useRef();
  const earLeftRef = useRef();
  const earRightRef = useRef();
  const eyeLeftRef = useRef();
  const eyeRightRef = useRef();
  const haloRef = useRef();
  const lidLeftRef = useRef();
  const lidRightRef = useRef();
  const lidOpenRef = useRef(0);

  const squashVelRef = useRef(0);
  const squashAmtRef = useRef(0);
  const hopVelRef = useRef(0);
  const hopYRef = useRef(0);
  const glowRef = useRef(0);
  const scaleRef = useRef(1);
  const crackProgressRef = useRef(0);
  const happyTimerRef = useRef(0);
  const blinkTimerRef = useRef(2.4);

  const lastSquashRef = useRef(squashSignal);
  const lastHopRef = useRef(hopSignal);
  const lastGlowRef = useRef(glowSignal);
  const isFrontSolidRef = useRef(viewMode === 'solid');

  const frontVecs = useMemo(
    () => ({
      worldQuat: new THREE.Quaternion(),
      worldPos: new THREE.Vector3(),
      frontDir: new THREE.Vector3(),
      toCam: new THREE.Vector3(),
    }),
    []
  );

  const xrayMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uGlow: { value: 0 }, uSolidMix: { value: 0 } },
        vertexShader: FRESNEL_VERTEX,
        fragmentShader: FRESNEL_FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  );

  const solidMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ec4899'),
        roughness: 0.24,
        metalness: 0.12,
        emissive: new THREE.Color('#ec4899'),
        emissiveIntensity: 0.04,
      }),
    []
  );

  const darkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#14110d'),
        roughness: 0.6,
        metalness: 0.2,
      }),
    []
  );

  const slotMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#090705'),
        roughness: 0.9,
      }),
    []
  );

  const haloMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#facc15'),
        emissive: new THREE.Color('#f59e0b'),
        emissiveIntensity: 0.28,
        metalness: 0.65,
        roughness: 0.22,
      }),
    []
  );

  useEffect(() => {
    return () => {
      xrayMaterial.dispose();
      solidMaterial.dispose();
      darkMaterial.dispose();
      slotMaterial.dispose();
      haloMaterial.dispose();
    };
  }, [xrayMaterial, solidMaterial, darkMaterial, slotMaterial, haloMaterial]);

  useEffect(() => {
    if (squashSignal !== lastSquashRef.current) {
      lastSquashRef.current = squashSignal;
      squashAmtRef.current = reducedMotion ? 0.06 : 0.18;
      squashVelRef.current = 0;
      happyTimerRef.current = 1.3;
    }
  }, [squashSignal, reducedMotion]);

  useEffect(() => {
    if (hopSignal !== lastHopRef.current) {
      lastHopRef.current = hopSignal;
      // Bounce via squash-and-stretch so the pig stays aligned with the coins inside
      squashAmtRef.current = reducedMotion ? 0.05 : 0.16;
      happyTimerRef.current = 1.1;
    }
  }, [hopSignal, reducedMotion]);

  useEffect(() => {
    if (glowSignal !== lastGlowRef.current) {
      lastGlowRef.current = glowSignal;
      glowRef.current = 1.0;
    }
  }, [glowSignal]);

  const activeBodyMat = viewMode === 'xray' ? xrayMaterial : solidMaterial;

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;

    // Subtle idle float (kept tiny so coins stay visually centered inside)
    const idleFloat = reducedMotion ? 0 : Math.sin(t * 1.8) * 0.012;

    // Hop spring
    if (hopYRef.current > 0 || hopVelRef.current !== 0) {
      hopVelRef.current -= 16 * dt;
      hopYRef.current += hopVelRef.current * dt;
      if (hopYRef.current <= 0) {
        hopYRef.current = 0;
        hopVelRef.current = 0;
      }
    }

    // Squash & stretch decay
    squashAmtRef.current += (-squashAmtRef.current * 14) * dt;
    const sq = squashAmtRef.current;

    // Solid mode fill scale (+14% max)
    const targetFillScale = viewMode === 'solid' ? 1 + 0.14 * Math.min(1, coinCount / 30) : 1;
    scaleRef.current = THREE.MathUtils.lerp(scaleRef.current, targetFillScale, Math.min(1, dt * 5));

    // Glow decay
    if (glowRef.current > 0.001) {
      glowRef.current = Math.max(0, glowRef.current - dt * 0.9);
    }
    xrayMaterial.uniforms.uGlow.value = glowRef.current;
    solidMaterial.emissiveIntensity = 0.04 + glowRef.current * 0.65;

    if (rootRef.current) {
      const base = scaleRef.current;
      rootRef.current.position.y = idleFloat + hopYRef.current;
      rootRef.current.scale.set(
        base * (1 + sq * 0.65),
        base * (1 - sq),
        base * (1 + sq * 0.65)
      );

      // Show full solid pig (no x-ray) when viewing the front face side
      rootRef.current.getWorldQuaternion(frontVecs.worldQuat);
      frontVecs.frontDir.set(1, 0, 0).applyQuaternion(frontVecs.worldQuat).normalize();
      rootRef.current.getWorldPosition(frontVecs.worldPos);
      frontVecs.toCam.subVectors(state.camera.position, frontVecs.worldPos).normalize();
      const frontDot = frontVecs.frontDir.dot(frontVecs.toCam);

      const shouldBeSolid = viewMode === 'solid' || frontDot >= 0.82;
      xrayMaterial.uniforms.uSolidMix.value =
        viewMode === 'solid' ? 1 : THREE.MathUtils.smoothstep(frontDot, 0.62, 0.82);

      if (shouldBeSolid !== isFrontSolidRef.current) {
        isFrontSolidRef.current = shouldBeSolid;
        const nextMat = shouldBeSolid ? solidMaterial : xrayMaterial;
        const nextOrder = shouldBeSolid ? 0 : 2;
        rootRef.current.traverse((obj) => {
          if (obj.isMesh && obj.userData?.piggyBody) {
            obj.material = nextMat;
            obj.renderOrder = nextOrder;
          }
        });
      }
    }

    // Ear wiggle
    if (!reducedMotion) {
      if (earLeftRef.current) earLeftRef.current.rotation.z = -0.22 + Math.sin(t * 2.4) * 0.07;
      if (earRightRef.current) earRightRef.current.rotation.z = -0.22 - Math.sin(t * 2.4 + 0.4) * 0.07;
    }

    // Eye blink & action bounce animation
    if (happyTimerRef.current > 0) {
      happyTimerRef.current = Math.max(0, happyTimerRef.current - dt);
    }
    blinkTimerRef.current -= dt;
    if (blinkTimerRef.current <= -0.14) {
      blinkTimerRef.current = 2.6 + Math.random() * 1.8;
    }
    const isBlinking = !reducedMotion && blinkTimerRef.current < 0;
    const isHappy = happyTimerRef.current > 0;
    const eyeScaleY = isBlinking ? 0.18 : isHappy ? 1.25 + Math.sin(t * 16) * 0.12 : 1;
    const eyeScaleXZ = isHappy ? 1.18 : isCoinNearSlot ? 1.22 : 1;
    if (eyeLeftRef.current && eyeRightRef.current) {
      eyeLeftRef.current.scale.set(eyeScaleXZ, eyeScaleY, eyeScaleXZ);
      eyeRightRef.current.scale.set(eyeScaleXZ, eyeScaleY, eyeScaleXZ);
    }

    // Slot collar glow & animated shutter lid (opens while holding/dragging a coin)
    const targetOpen = isHoldingCoin || isCoinNearSlot ? 1 : 0;
    lidOpenRef.current = THREE.MathUtils.lerp(lidOpenRef.current, targetOpen, Math.min(1, dt * 10));
    if (lidLeftRef.current && lidRightRef.current) {
      lidLeftRef.current.position.z = -0.032 - lidOpenRef.current * 0.075;
      lidRightRef.current.position.z = 0.032 + lidOpenRef.current * 0.075;
      lidLeftRef.current.scale.z = Math.max(0.05, 1 - lidOpenRef.current * 0.75);
      lidRightRef.current.scale.z = Math.max(0.05, 1 - lidOpenRef.current * 0.75);
    }
    if (haloRef.current) {
      const targetHaloScale = isCoinNearSlot ? 1.08 : isHoldingCoin ? 1.03 : 1;
      haloRef.current.scale.setScalar(
        THREE.MathUtils.lerp(haloRef.current.scale.x, targetHaloScale, Math.min(1, dt * 8))
      );
      haloMaterial.emissiveIntensity = isCoinNearSlot
        ? 0.65
        : isHoldingCoin
          ? 0.42
          : 0.22 + glowRef.current * 0.5;
    }

    // Crack open animation
    const targetCrack = cracked ? 1 : 0;
    crackProgressRef.current = THREE.MathUtils.lerp(crackProgressRef.current, targetCrack, Math.min(1, dt * 4));
    const cp = crackProgressRef.current;
    if (leftHalfRef.current && rightHalfRef.current) {
      leftHalfRef.current.position.z = -cp * 0.55;
      leftHalfRef.current.rotation.x = -cp * 0.25;
      rightHalfRef.current.position.z = cp * 0.55;
      rightHalfRef.current.rotation.x = cp * 0.25;
    }
  });

  const renderOrder = viewMode === 'xray' ? 2 : 0;

  return (
    <group ref={rootRef}>
      {/* Left/Right split groups for crack-open animation */}
      <group ref={leftHalfRef}>
        {/* Main ellipsoid body */}
        <mesh
          scale={[1.5, 1.1, 1.1]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <sphereGeometry args={[1, 36, 28]} />
        </mesh>

        {/* Left Ear */}
        <mesh
          ref={earLeftRef}
          position={[0.68, 0.96, -0.42]}
          rotation={[0.24, 0, -0.22]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <coneGeometry args={[0.25, 0.46, 20]} />
        </mesh>

        {/* Left Legs */}
        <mesh
          position={[0.68, -0.96, -0.44]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <cylinderGeometry args={[0.19, 0.17, 0.38, 20]} />
        </mesh>
        <mesh
          position={[-0.68, -0.96, -0.44]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <cylinderGeometry args={[0.19, 0.17, 0.38, 20]} />
        </mesh>

        {/* Left Eye (curved happy ^ arch or wide excited when coin near slot) */}
        <group ref={eyeLeftRef} position={[1.32, 0.34, -0.44]} rotation={[0, Math.PI / 2 + 0.45, 0]}>
          {isCoinNearSlot ? (
            <mesh material={darkMaterial}>
              <sphereGeometry args={[0.085, 14, 14]} />
            </mesh>
          ) : (
            <mesh material={darkMaterial}>
              <torusGeometry args={[0.085, 0.024, 10, 20, Math.PI]} />
            </mesh>
          )}
        </group>
      </group>

      <group ref={rightHalfRef}>
        {/* Right Ear */}
        <mesh
          ref={earRightRef}
          position={[0.68, 0.96, 0.42]}
          rotation={[-0.24, 0, -0.22]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <coneGeometry args={[0.25, 0.46, 20]} />
        </mesh>

        {/* Right Legs */}
        <mesh
          position={[0.68, -0.96, 0.44]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <cylinderGeometry args={[0.19, 0.17, 0.38, 20]} />
        </mesh>
        <mesh
          position={[-0.68, -0.96, 0.44]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <cylinderGeometry args={[0.19, 0.17, 0.38, 20]} />
        </mesh>

        {/* Right Eye (curved happy ^ arch or wide excited when coin near slot) */}
        <group ref={eyeRightRef} position={[1.32, 0.34, 0.44]} rotation={[0, Math.PI / 2 - 0.45, 0]}>
          {isCoinNearSlot ? (
            <mesh material={darkMaterial}>
              <sphereGeometry args={[0.085, 14, 14]} />
            </mesh>
          ) : (
            <mesh material={darkMaterial}>
              <torusGeometry args={[0.085, 0.024, 10, 20, Math.PI]} />
            </mesh>
          )}
        </group>

        {/* Snout + 2 nostril dots */}
        <mesh
          position={[1.38, -0.12, 0]}
          rotation={[0, 0, Math.PI / 2]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <cylinderGeometry args={[0.38, 0.41, 0.26, 28]} />
        </mesh>
        <mesh position={[1.52, -0.08, -0.11]} material={darkMaterial}>
          <sphereGeometry args={[0.052, 12, 12]} />
        </mesh>
        <mesh position={[1.52, -0.08, 0.11]} material={darkMaterial}>
          <sphereGeometry args={[0.052, 12, 12]} />
        </mesh>

        {/* Curly partial torus tail */}
        <mesh
          position={[-1.54, 0.24, 0]}
          rotation={[0, Math.PI / 2, 0.3]}
          material={activeBodyMat}
          renderOrder={renderOrder}
          userData={{ piggyBody: true }}
        >
          <torusGeometry args={[0.2, 0.042, 12, 24, Math.PI * 1.45]} />
        </mesh>

        {/* Seated realistic Coin-Slot Collar + Animated Shutter Lid on top */}
        <group ref={haloRef} position={[0, 1.09, 0]}>
          {/* Golden oval bezel seated flush into the pig's curved back */}
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1.35, 0.55, 0.72]} material={haloMaterial}>
            <torusGeometry args={[0.32, 0.052, 16, 40]} />
          </mesh>
          {/* Dark recessed coin slot mouth */}
          <mesh position={[0, 0.015, 0]} material={slotMaterial}>
            <boxGeometry args={[0.64, 0.045, 0.13]} />
          </mesh>
          {/* Animated shutter flaps (closed when idle, slide open while holding a coin) */}
          <mesh ref={lidLeftRef} position={[0, 0.042, -0.032]} material={haloMaterial}>
            <boxGeometry args={[0.62, 0.018, 0.064]} />
          </mesh>
          <mesh ref={lidRightRef} position={[0, 0.042, 0.032]} material={haloMaterial}>
            <boxGeometry args={[0.62, 0.018, 0.064]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
