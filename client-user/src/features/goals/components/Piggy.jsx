import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getTheme } from '../themes';
import PiggyAccessories from './PiggyAccessories';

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
  uniform vec3 uGlassDark;
  uniform vec3 uGlassLight;
  uniform vec3 uSolidBase;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  void main() {
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDirW);
    vec3 L = normalize(vec3(0.4, 0.8, 0.6));

    float d = dot(N, L) * 0.5 + 0.5;
    vec3 glassCol = mix(uGlassDark, uGlassLight, d);

    float sp = gl_FrontFacing ? pow(max(dot(reflect(-L, N), V), 0.0), 50.0) : 0.0;
    glassCol = mix(glassCol, vec3(1.0), clamp(sp, 0.0, 1.0));
    glassCol += vec3(0.35, 0.25, 0.05) * uGlow;

    float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.5);
    float xrayAlpha = clamp(0.12 + fresnel * 0.3 + (1.0 - d) * 0.12 + sp * 0.7 + uGlow * 0.15, 0.0, 1.0);

    vec3 solidCol = uSolidBase * (0.45 + 0.55 * max(dot(N, L), 0.0)) + vec3(sp * 0.7) + vec3(0.35, 0.25, 0.05) * uGlow;

    vec3 col = mix(glassCol, solidCol, uSolidMix);
    float alpha = mix(xrayAlpha, 1.0, uSolidMix);
    gl_FragColor = vec4(col, alpha);
  }
`;

export default function Piggy({
  themeId = 'classic',
  viewMode = 'xray',
  coinCount = 0,
  squashSignal = 0,
  hopSignal = 0,
  glowSignal = 0,
  shakeSignal = 0,
  isHoldingCoin = false,
  isCoinNearSlot = false,
  cracked = false,
  reducedMotion = false,
}) {
  const theme = getTheme(themeId);
  const initialThemeRef = useRef(theme);
  const targetDarkRef = useRef(new THREE.Vector3(...theme.glassDark));
  const targetLightRef = useRef(new THREE.Vector3(...theme.glassLight));
  const targetSolidRef = useRef(new THREE.Color(theme.solid));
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
  const shakeTimerRef = useRef(0);

  const lastSquashRef = useRef(squashSignal);
  const lastHopRef = useRef(hopSignal);
  const lastGlowRef = useRef(glowSignal);
  const lastShakeRef = useRef(shakeSignal);
  const isFrontSolidRef = useRef(viewMode === 'solid');

  const xrayMaterial = useMemo(() => {
    const init = initialThemeRef.current;
    const solidCol = new THREE.Color(init.solid);
    return new THREE.ShaderMaterial({
      uniforms: {
        uGlow: { value: 0 },
        uSolidMix: { value: 0 },
        uGlassDark: { value: new THREE.Vector3(...init.glassDark) },
        uGlassLight: { value: new THREE.Vector3(...init.glassLight) },
        uSolidBase: { value: new THREE.Vector3(solidCol.r, solidCol.g, solidCol.b) },
      },
      vertexShader: FRESNEL_VERTEX,
      fragmentShader: FRESNEL_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
    });
  }, []);

  const solidMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(initialThemeRef.current.solid),
        roughness: 0.3,
        metalness: 0.05,
        emissive: new THREE.Color(initialThemeRef.current.solid),
        emissiveIntensity: 0,
      }),
    []
  );

  useEffect(() => {
    targetDarkRef.current.set(...theme.glassDark);
    targetLightRef.current.set(...theme.glassLight);
    targetSolidRef.current.set(theme.solid);
    if (reducedMotion) {
      xrayMaterial.uniforms.uGlassDark.value.copy(targetDarkRef.current);
      xrayMaterial.uniforms.uGlassLight.value.copy(targetLightRef.current);
      xrayMaterial.uniforms.uSolidBase.value.set(
        targetSolidRef.current.r,
        targetSolidRef.current.g,
        targetSolidRef.current.b
      );
      solidMaterial.color.copy(targetSolidRef.current);
      solidMaterial.emissive.copy(targetSolidRef.current);
    }
  }, [theme, reducedMotion, xrayMaterial, solidMaterial]);

  const darkMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color('#1a0a12'),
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
        color: new THREE.Color('#e3b30b'),
        metalness: 0.3,
        roughness: 0.3,
        emissive: new THREE.Color(0.4, 0.28, 0),
        emissiveIntensity: 0,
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

  useEffect(() => {
    if (shakeSignal !== lastShakeRef.current) {
      lastShakeRef.current = shakeSignal;
      shakeTimerRef.current = reducedMotion ? 0.18 : 0.48;
      happyTimerRef.current = 1.0;
    }
  }, [shakeSignal, reducedMotion]);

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

    // Smooth ~400ms color transition between themes (zero per-frame allocations)
    const colorLerp = reducedMotion ? 1 : Math.min(1, dt * 8.5);
    xrayMaterial.uniforms.uGlassDark.value.lerp(targetDarkRef.current, colorLerp);
    xrayMaterial.uniforms.uGlassLight.value.lerp(targetLightRef.current, colorLerp);
    solidMaterial.color.lerp(targetSolidRef.current, colorLerp);
    solidMaterial.emissive.lerp(targetSolidRef.current, colorLerp);
    xrayMaterial.uniforms.uSolidBase.value.set(
      solidMaterial.color.r,
      solidMaterial.color.g,
      solidMaterial.color.b
    );

    // Glow decay
    if (glowRef.current > 0.001) {
      glowRef.current = Math.max(0, glowRef.current - dt * 0.9);
    }
    xrayMaterial.uniforms.uGlow.value = glowRef.current;
    solidMaterial.emissiveIntensity = glowRef.current * 0.55;

    if (shakeTimerRef.current > 0) {
      shakeTimerRef.current = Math.max(0, shakeTimerRef.current - dt);
    }

    if (rootRef.current) {
      const base = scaleRef.current;
      const shakeProgress = shakeTimerRef.current / 0.48;
      const shakeEnv = shakeProgress * shakeProgress;
      const shakeWave = shakeTimerRef.current > 0 ? Math.sin(t * 42) * shakeEnv : 0;
      rootRef.current.position.x = shakeWave * (reducedMotion ? 0.025 : 0.095);
      rootRef.current.position.y = idleFloat + hopYRef.current;
      rootRef.current.rotation.z = shakeWave * (reducedMotion ? 0.03 : 0.12);
      rootRef.current.scale.set(
        base * (1 + sq * 0.65),
        base * (1 - sq),
        base * (1 + sq * 0.65)
      );

      const shouldBeSolid = viewMode === 'solid';
      xrayMaterial.uniforms.uSolidMix.value = shouldBeSolid ? 1 : 0;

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
      const targetEmissive = isCoinNearSlot
        ? 1.0
        : isHoldingCoin
          ? 0.45
          : glowRef.current * 0.85;
      haloMaterial.emissiveIntensity = THREE.MathUtils.lerp(
        haloMaterial.emissiveIntensity,
        targetEmissive,
        Math.min(1, dt * 10)
      );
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
      {/* Theme accessories rendered inside pig group so they rotate & bounce with the pig */}
      <PiggyAccessories accessories={theme.accessories} />
    </group>
  );
}
