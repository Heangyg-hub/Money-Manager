import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

export function SantaHat() {
  const { redMat, whiteMat, coneGeo, brimGeo, pomGeo } = useMemo(() => ({
    redMat: new THREE.MeshStandardMaterial({ color: '#d62828', roughness: 0.5 }),
    whiteMat: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }),
    coneGeo: new THREE.ConeGeometry(0.42, 0.8, 24),
    brimGeo: new THREE.TorusGeometry(0.42, 0.1, 14, 28),
    pomGeo: new THREE.SphereGeometry(0.13, 16, 16),
  }), []);

  useEffect(() => () => {
    redMat.dispose();
    whiteMat.dispose();
    coneGeo.dispose();
    brimGeo.dispose();
    pomGeo.dispose();
  }, [redMat, whiteMat, coneGeo, brimGeo, pomGeo]);

  return (
    <group position={[0.85, 0.95, 0]} rotation={[0, 0, -0.25]}>
      <mesh position={[0, 0.4, 0]} geometry={coneGeo} material={redMat} />
      <mesh rotation={[Math.PI / 2, 0, 0]} geometry={brimGeo} material={whiteMat} />
      <mesh position={[0, 0.82, 0]} geometry={pomGeo} material={whiteMat} />
    </group>
  );
}

export function Antlers() {
  const { antlerMat, mainGeo, branch1Geo, branch2Geo } = useMemo(() => ({
    antlerMat: new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.5 }),
    mainGeo: new THREE.CylinderGeometry(0.04, 0.055, 0.75, 12),
    branch1Geo: new THREE.CylinderGeometry(0.028, 0.036, 0.4, 10),
    branch2Geo: new THREE.CylinderGeometry(0.025, 0.032, 0.3, 10),
  }), []);

  useEffect(() => () => {
    antlerMat.dispose();
    mainGeo.dispose();
    branch1Geo.dispose();
    branch2Geo.dispose();
  }, [antlerMat, mainGeo, branch1Geo, branch2Geo]);

  return (
    <group>
      {[1, -1].map((s) => (
        <group key={s} position={[0.25, 1.0, 0.62 * s]} rotation={[0.5 * s, 0, 0]}>
          <mesh position={[0, 0.35, 0]} geometry={mainGeo} material={antlerMat} />
          <mesh position={[0.12, 0.46, 0]} rotation={[0, 0, -0.7]} geometry={branch1Geo} material={antlerMat} />
          <mesh position={[-0.1, 0.54, 0]} rotation={[0, 0, 0.7]} geometry={branch2Geo} material={antlerMat} />
        </group>
      ))}
    </group>
  );
}

export function RedNose() {
  const { noseMat, noseGeo } = useMemo(() => ({
    noseMat: new THREE.MeshStandardMaterial({
      color: '#e11d2e',
      emissive: '#880010',
      roughness: 0.5,
    }),
    noseGeo: new THREE.SphereGeometry(0.11, 16, 16),
  }), []);

  useEffect(() => () => {
    noseMat.dispose();
    noseGeo.dispose();
  }, [noseMat, noseGeo]);

  return <mesh position={[1.66, -0.02, 0]} geometry={noseGeo} material={noseMat} />;
}

export function SnowMound() {
  const { snowMat, snowGeo } = useMemo(() => ({
    snowMat: new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.5 }),
    snowGeo: new THREE.SphereGeometry(1, 28, 18),
  }), []);

  useEffect(() => () => {
    snowMat.dispose();
    snowGeo.dispose();
  }, [snowMat, snowGeo]);

  return (
    <mesh
      position={[0, -1.42, 0]}
      scale={[2.1, 0.22, 1.7]}
      geometry={snowGeo}
      material={snowMat}
    />
  );
}

const ACCESSORY_COMPONENTS = {
  santaHat: SantaHat,
  antlers: Antlers,
  redNose: RedNose,
  snowMound: SnowMound,
};

export default function PiggyAccessories({ accessories = [] }) {
  if (!accessories || accessories.length === 0) return null;
  return (
    <>
      {accessories.map((key) => {
        const Comp = ACCESSORY_COMPONENTS[key];
        return Comp ? <Comp key={key} /> : null;
      })}
    </>
  );
}
