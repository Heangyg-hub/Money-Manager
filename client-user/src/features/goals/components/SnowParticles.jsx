import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export default function SnowParticles({ visible = false, reducedMotion = false }) {
  const pointsRef = useRef();
  const count = reducedMotion ? 55 : 150;

  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7.0; // x: -3.5 .. 3.5
      positions[i * 3 + 1] = -2.5 + Math.random() * 5.5; // y: -2.5 .. 3.0
      positions[i * 3 + 2] = (Math.random() - 0.5) * 4.0; // z: -2 .. 2
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#ffffff',
      size: 0.07,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    return { geometry: geo, material: mat };
  }, [count]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame((state, delta) => {
    if (!visible || !pointsRef.current) return;
    const dt = Math.min(delta, 0.05);
    const time = state.clock.elapsedTime;
    const posAttr = geometry.getAttribute('position');
    const arr = posAttr.array;
    const fallSpeed = reducedMotion ? 0.18 : 0.5;
    const swayAmp = reducedMotion ? 0.0007 : 0.002;

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const iy = ix + 1;
      arr[iy] -= dt * fallSpeed;
      arr[ix] += Math.sin(time * 2 + i) * swayAmp;
      if (arr[iy] < -2.3) {
        arr[iy] = 3.0;
        arr[ix] = (Math.random() - 0.5) * 7.0;
      }
    }
    posAttr.needsUpdate = true;
  });

  return <points ref={pointsRef} visible={visible} geometry={geometry} material={material} />;
}
