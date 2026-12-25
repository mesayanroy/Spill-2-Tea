import { floorY, roomAt } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import { follow, guide } from '../player/guide';
import { get } from '../store';
import { live } from '../world';

const MANY = 11, GAP = 0.8, FIRST = 1.0, UP = 0.032;
/** Arrows on the floor towards the pin, and the pin itself. */
export function Arrows() {
  const all = useMemo(() => {
    const s = new THREE.Shape([[0, 0.19], [0.2, -0.02], [0.2, -0.17], [0, 0.03], [-0.2, -0.17], [-0.2, -0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
    const flat = (c: string, opacity: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    const arrows = new THREE.InstancedMesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), flat('#ff8200', 0.95), MANY);
    arrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage); arrows.frustumCulled = false;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 40).rotateX(-Math.PI / 2), flat('#d94f64', 0.9));
    const pin = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.028, 0.055], [0.075, 0.155], [0.092, 0.215], [0.083, 0.265], [0.05, 0.3], [0, 0.312]].map(([x, y]) => new THREE.Vector2(x, y)), 28), new THREE.MeshStandardMaterial({ color: '#d94f64', emissive: '#d94f64', emissiveIntensity: 0.45, roughness: 0.35 }));
    return { arrows, ring, pin, m: new THREE.Matrix4(), q: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), size: new THREE.Vector3() };
  }, []);
  useFrame(({ clock }) => {
    follow(performance.now());
    const { goal } = get(), { arrows, ring, pin, m, q, a, b, up, size } = all, t = clock.elapsedTime, on = !!goal && guide.path.length > 0 && !live.seat.me && !live.pair;
    arrows.visible = on;
    let n = 0;
    if (on) { // along the way from where I stand, drifting towards the goal
      let at: { x: number; z: number } = live.me, want = FIRST + (t * 0.75) % GAP, done = 0;
      for (const p of guide.path) {
        const d = Math.hypot(p.x - at.x, p.z - at.z);
        if (d > 15) break; // the other level begins here
        for (; want < done + d && n < MANY; want += GAP) {
          const k = (want - done) / d, x = at.x + (p.x - at.x) * k, z = at.z + (p.z - at.z) * k, dx = (p.x - at.x) / d, dz = (p.z - at.z) / d;
          a.set(dx, floorY(x + dx * 0.1, z + dz * 0.1) - floorY(x - dx * 0.1, z - dz * 0.1), dz); a.y *= 5; a.normalize();
          q.setFromUnitVectors(b.set(0, 0, 1), b.clone().set(dx, 0, dz)); if (Math.abs(a.y) > 0.01) q.premultiply(new THREE.Quaternion().setFromUnitVectors(b.set(dx, 0, dz), a));
          if (dz < -0.9999) q.setFromAxisAngle(up, Math.PI);
          const near = Math.min(1, Math.max(0, (want - FIRST) / 0.5)), end = Math.min(1, Math.max(0, (FIRST + GAP * (MANY - 0.4) - want) / 1.6));
          m.compose(b.set(x, floorY(x, z) + UP, z), q, size.setScalar(near * end)); arrows.setMatrixAt(n++, m);
        }
        done += d; at = p;
      }
      arrows.instanceMatrix.needsUpdate = true;
    }
    arrows.count = n;
    const room = goal && !goal.partner ? roomAt(goal.x, goal.z) : null;
    ring.visible = pin.visible = !!room && live.visible.has(room);
    if (ring.visible && goal) { const y = floorY(goal.x, goal.z); ring.position.set(goal.x, y + UP, goal.z); ring.scale.setScalar(1 + 0.16 * Math.sin(t * 2.6)); pin.position.set(goal.x, y + 0.5 + 0.05 * Math.sin(t * 2.6), goal.z); pin.rotation.y = t; }
  });
  return <><primitive object={all.arrows} /><primitive object={all.ring} /><primitive object={all.pin} /></>;
}
