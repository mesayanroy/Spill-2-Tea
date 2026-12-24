import type { PetKind } from '@s2t/shared';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Animal } from '../pet/Animal';

/** The pet in every pose, side by side. /dev/pet?kind=cat&coat=ginger&view=side */
const q = new URLSearchParams(location.search), kind = (q.get('kind') ?? 'dog') as PetKind, coat = q.get('coat') ?? (kind === 'cat' ? 'ginger' : 'honey');
const ACTS = (q.get('acts') ?? 'idle,walk,run,sit,sleep,beg,play,eat,confused').split(',');
function One({ act, at }: { act: string; at: [number, number, number] }) {
  const [animal, set] = useState<Animal | null>(null);
  useEffect(() => { void Animal.load(kind, coat, 10).then(set); }, []);
  const spin = q.get('view') === 'side' ? 1.2 : q.get('view') === 'back' ? 2.6 : 0.5;
  useFrame((_, dt) => { animal?.update(Math.min(dt, 0.05), { act: act === 'run' ? 'walk' : act, speed: act === 'walk' ? 1 : act === 'run' ? 2.7 : 0, gaze: act === 'sit' ? new THREE.Vector3(0, 1.4, 5) : null }); });
  return animal ? <primitive object={animal.root} position={at} rotation={[0, spin, 0]} /> : null;
}
export function PetLab() {
  const near = Number(q.get('near') ?? 1), n = Math.min(5, ACTS.length), gap = kind === 'cat' ? 0.62 : 1;
  useEffect(() => { const t = setTimeout(() => { Object.assign(window, { shotReady: 1 }); }, 5000); return () => { clearTimeout(t); }; }, []);
  return (
    <Canvas shadows camera={{ position: [0, gap * (0.45 + 0.65 * near), gap * (0.4 + 3.4 * near)], fov: 40 }} onCreated={({ camera }) => { camera.lookAt(0, gap * 0.33, gap * 0.5 * near); }}>
      <color attach="background" args={['#cfc4b4']} />
      <hemisphereLight args={['#ffffff', '#a08a70', 1.6]} />
      <directionalLight position={[3, 5, 4]} intensity={2.4} castShadow shadow-mapSize={[2048, 2048]} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial color="#b99a78" /></mesh>
      {ACTS.map((a, i) => <One key={a} act={a} at={[((i % n) - (n - 1) / 2) * gap, 0, Math.floor(i / n) * gap * 1.5]} />)}
    </Canvas>
  );
}
