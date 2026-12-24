import { CURTAINS, SKYLIGHTS, WALL_OUT, WINDOWS, ceilingHeight, type RoomId } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { live } from '../world';
import { Mesh, OUTER_HEIGHT } from './geometry';
import { M } from './materials';

const OVER = 0.28;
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
  const geo = useMemo(() => {
    const frame = new Mesh(), clear = new Mesh(), frosted = new Mesh(), rods = new Mesh(), sky = new Mesh();
    for (const w of WINDOWS) {
      const a = w.centre - w.width / 2, b = w.centre + w.width / 2;
      const put = (m: Mesh, u0: number, u1: number, y0: number, y1: number, c0: number, c1: number) =>
        w.axis === 'x' ? m.box(w.wall + c0, y0, u0, w.wall + c1, y1, u1) : m.box(u0, y0, w.wall + c0, u1, y1, w.wall + c1);
      const f = 0.05, d = 0.035;
      put(frame, a, a + f, w.sill, w.head, -d, d); put(frame, b - f, b, w.sill, w.head, -d, d);
      put(frame, a + f, b - f, w.sill, w.sill + f, -d, d); put(frame, a + f, b - f, w.head - f, w.head, -d, d);
      if (w.width > 1.3) put(frame, w.centre - 0.02, w.centre + 0.02, w.sill + f, w.head - f, -d, d);
      if (w.head - w.sill > 2) put(frame, a + f, b - f, w.head - 0.75, w.head - 0.71, -d + 0.002, d - 0.002);
      put(w.frosted ? frosted : clear, a + f, b - f, w.sill + f, w.head - f, -0.004, 0.004);
      // The room lies on the side away from the garden.
      const inward = w.wall === 0 ? 1 : w.wall === 3.25 ? 1 : -1;
      const c = inward * (WALL_OUT / 2);
      put(frame, a - 0.06, b + 0.06, w.sill - 0.035, w.sill, Math.min(0, c + inward * 0.09), Math.max(0, c + inward * 0.09));
    }
    for (const c of CURTAINS) {
      const a = c.centre - c.width / 2 - OVER - 0.08, b = c.centre + c.width / 2 + OVER + 0.08, y = c.head + 0.16, off = c.wall + c.inward * (WALL_OUT / 2 + 0.09), t = 0.012;
      if (c.axis === 'x') rods.box(off - t, y - t, a, off + t, y + t, b); else rods.box(a, y - t, off - t, b, y + t, off + t);
    }
    for (const [room, list] of Object.entries(SKYLIGHTS)) for (const r of list!) {
      const y = Math.max(ceilingHeight(room as RoomId) + 0.3, OUTER_HEIGHT) + 0.06;
      sky.box(r[0], y, r[1], r[2], y + 0.01, r[3]);
      const mid = (r[0] + r[2]) / 2;
      frame.box(mid - 0.02, y - 0.03, r[1], mid + 0.02, y + 0.03, r[3]);
      for (const [x0, z0, x1, z1] of [[r[0] - 0.08, r[1] - 0.08, r[2] + 0.08, r[1]], [r[0] - 0.08, r[3], r[2] + 0.08, r[3] + 0.08], [r[0] - 0.08, r[1], r[0], r[3]], [r[2], r[1], r[2] + 0.08, r[3]]] as const)
        frame.box(x0, y - 0.1, z0, x1, y + 0.03, z1);
    }
    return { frame: frame.build(), clear: clear.build(), frosted: frosted.build(), rods: rods.build(), sky: sky.build() };
  }, []);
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
