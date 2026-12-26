import { CURTAINS, WALL_OUT } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { live } from '../world';
import { M } from './materials';
import { OVER, windowShapes } from './panes';

/** One pleated curtain panel from x = 0 to x = w, hanging from y = 0 down to -h. */
function curtain(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 48, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + w / 2, y = p.getY(i) - h / 2, drop = -y / h;
    const wave = Math.sin((x / w) * Math.PI * 14) * (0.028 + 0.014 * drop) + Math.sin((x / w) * 9 + 1) * 0.008;
    p.setXYZ(i, x + Math.sin(x * 40) * 0.004 * drop, y, wave);
  }
  g.computeVertexNormals();
  return g;
}

/** Two panels that hang at the sides and meet in the middle when drawn. */
function Drapes({ c }: { c: (typeof CURTAINS)[number] }) {
  const group = useRef<THREE.Group>(null), k = useRef(live.on.get(c.id) ? 1 : 0), full = c.width / 2 + OVER;
  const geometry = useMemo(() => curtain(full, c.head + 0.13), [c, full]);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.visible = live.room === null || live.visible.has(c.room);
    k.current += THREE.MathUtils.clamp((live.on.get(c.id) ? 1 : 0) - k.current, -dt / 1.4, dt / 1.4);
    const wide = (OVER + c.width * 0.17) / full, s = wide + (1.02 - wide) * THREE.MathUtils.smoothstep(k.current, 0, 1);
    g.children.forEach((m, i) => { m.scale.set(i ? -s : s, 1, 1.5 - 0.6 * s); });
  });
  const wall = c.wall + c.inward * (WALL_OUT / 2 + 0.09), at: [number, number, number] = c.axis === 'x' ? [wall, c.head + 0.148, c.centre] : [c.centre, c.head + 0.148, wall];
  return (
    <group ref={group} position={at} rotation-y={c.axis === 'x' ? Math.PI / 2 : 0}>
      {[-full, full].map((x) => <mesh key={x} position-x={x} geometry={geometry} material={M.linen} castShadow receiveShadow />)}
    </group>
  );
}

export function Windows() {
  const geo = useMemo(() => windowShapes(), []);
  return (
    <>
      <mesh geometry={geo.frame} material={M.trim} castShadow receiveShadow />
      <mesh geometry={geo.clear} material={M.glass} />
      <mesh geometry={geo.sky} material={M.glass} />
      <mesh geometry={geo.frosted} material={M.frosted} />
      <mesh geometry={geo.rods} material={M.brass} />
      {CURTAINS.map((c) => <Drapes key={c.id} c={c} />)}
    </>
  );
}
