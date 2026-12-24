import { floorY, lerpAngle, roomAt } from '@s2t/shared';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { prepare } from '../scene/Warmup';
import { get, useStore } from '../store';
import { live } from '../world';
import { Animal } from './Animal';

/** The pet both of them see. The server says where it is ten times a second, and this makes it smooth. */
export function Pet({ effects }: { effects: boolean }) {
  const pet = useStore((s) => s.pet), kind = pet?.kind, coat = pet?.coat, quality = useStore((s) => s.quality);
  const { gl, scene, camera } = useThree(), [animal, setAnimal] = useState<Animal | null>(null), shown = useRef(false), ball = useRef<THREE.Mesh>(null);
  const v = useMemo(() => ({ gaze: new THREE.Vector3(), at: new THREE.Vector3(), turn: 0 }), []), shells = !effects ? 0 : { high: 12, medium: 9, low: 5 }[quality];
  useEffect(() => {
    if (!kind || !coat) return;
    let mine: Animal | null = null, gone = false;
    Animal.load(kind, coat, Math.max(1, shells)).then(async (a) => {
      if (gone) { a.dispose(); return; }
      shown.current = !get().ready;
      if (!shown.current) await prepare(gl, a.root, camera, scene, effects).catch(() => {});
      if (gone) { a.dispose(); return; }
      mine = a; shown.current = true;
      a.root.position.set(live.pet.x, floorY(live.pet.x, live.pet.z), live.pet.z); a.root.rotation.y = live.pet.yaw;
      setAnimal(a);
    }).catch((e: unknown) => { console.error('the pet failed to load', e); });
    return () => { gone = true; mine?.dispose(); setAnimal(null); };
  }, [kind, coat, shells, gl, scene, camera, effects]);
  useFrame((_, raw) => {
    if (!animal) return;
    const p = live.pet, r = animal.root, dt = Math.min(raw, 0.1), k = 1 - Math.exp(-10 * dt);
    if (Math.hypot(p.x - r.position.x, p.z - r.position.z) > 2.5) r.position.set(p.x, 0, p.z);
    r.position.x += (p.x - r.position.x) * k; r.position.z += (p.z - r.position.z) * k; r.position.y = floorY(r.position.x, r.position.z);
    r.rotation.y = lerpAngle(r.rotation.y, p.yaw, k);
    r.updateMatrixWorld();
    const room = roomAt(r.position.x, r.position.z);
    r.visible = shown.current && (!room || live.visible.has(room));
    // It looks at whoever is closer.
    const near = [live.me, live.partner].filter((q) => q && Math.hypot(q.x - p.x, q.z - p.z) < 4.5).sort((a, b) => Math.hypot(a!.x - p.x, a!.z - p.z) - Math.hypot(b!.x - p.x, b!.z - p.z))[0];
    if (r.visible) animal.update(dt, { act: p.act, speed: p.speed, gaze: near ? v.gaze.set(near.x, floorY(near.x, near.z) + 1.45, near.z) : null });
    const b = ball.current;
    if (!b) return;
    const in_ = roomAt(p.bx, p.bz);
    b.visible = p.ball > 0 && (!in_ || live.visible.has(in_));
    if (p.ball === 2) animal.mouth.getWorldPosition(v.at); else v.at.set(p.bx, floorY(p.bx, p.bz) + 0.035, p.bz);
    const far = b.position.distanceTo(v.at);
    if (far > 6 || p.ball === 2) b.position.copy(v.at); else { b.position.lerp(v.at, 1 - Math.exp(-7 * dt)); b.position.y = v.at.y + Math.min(0.7, far * 0.3) * Math.abs(Math.sin(far * 2.2)); b.rotation.x += far * 0.6; }
  }, -1.7);
  return (
    <>
      {animal && <primitive object={animal.root} />}
      <mesh ref={ball} castShadow visible={false}><sphereGeometry args={[0.035, 18, 12]} /><meshStandardMaterial color="#c8503c" roughness={0.6} /></mesh>
    </>
  );
}
