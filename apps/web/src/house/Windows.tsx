import { SKYLIGHTS, WALL_OUT, WINDOWS, ceilingHeight, type RoomId } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { live } from '../world';
import { Mesh, OUTER_HEIGHT } from './geometry';
import { M } from './materials';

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

function Cloth({ room, geometry }: { room: RoomId; geometry: THREE.BufferGeometry }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => { if (ref.current) ref.current.visible = live.room === null || live.visible.has(room); });
  return <mesh ref={ref} geometry={geometry} material={M.linen} castShadow receiveShadow />;
}

export function Windows() {
  const geo = useMemo(() => {
    const frame = new Mesh(), clear = new Mesh(), frosted = new Mesh(), rods = new Mesh(), sky = new Mesh();
    const cloth = new Map<RoomId, THREE.BufferGeometry[]>();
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
      if (!w.curtains) continue;
      const top = w.head + 0.16, off = inward * (WALL_OUT / 2 + 0.09), over = 0.28;
      put(rods, a - over - 0.08, b + over + 0.08, top - 0.012, top + 0.012, off - 0.012, off + 0.012);
      const cw = over + w.width * 0.17, h = top - 0.03;
      for (const u of [a - over, b + over - cw]) {
        const x0 = w.axis === 'x' ? w.wall + off : u, z0 = w.axis === 'x' ? u + cw : w.wall + off;
        cloth.set(w.room, [...(cloth.get(w.room) ?? []), curtain(cw, h).rotateY(w.axis === 'x' ? Math.PI / 2 : 0).translate(x0, top - 0.012, z0)]);
      }
    }
    for (const [room, list] of Object.entries(SKYLIGHTS)) for (const r of list!) {
      const y = Math.max(ceilingHeight(room as RoomId) + 0.3, OUTER_HEIGHT) + 0.06;
      sky.box(r[0], y, r[1], r[2], y + 0.01, r[3]);
      const mid = (r[0] + r[2]) / 2;
      frame.box(mid - 0.02, y - 0.03, r[1], mid + 0.02, y + 0.03, r[3]);
      for (const [x0, z0, x1, z1] of [[r[0] - 0.08, r[1] - 0.08, r[2] + 0.08, r[1]], [r[0] - 0.08, r[3], r[2] + 0.08, r[3] + 0.08], [r[0] - 0.08, r[1], r[0], r[3]], [r[2], r[1], r[2] + 0.08, r[3]]] as const)
        frame.box(x0, y - 0.1, z0, x1, y + 0.03, z1);
    }
    return { frame: frame.build(), clear: clear.build(), frosted: frosted.build(), rods: rods.build(), sky: sky.build(), cloth: [...cloth].map(([room, g]) => [room, mergeGeometries(g)] as const) };
  }, []);
  return (
    <>
      <mesh geometry={geo.frame} material={M.trim} castShadow receiveShadow />
      <mesh geometry={geo.clear} material={M.glass} />
      <mesh geometry={geo.sky} material={M.glass} />
      <mesh geometry={geo.frosted} material={M.frosted} />
      <mesh geometry={geo.rods} material={M.brass} />
      {geo.cloth.map(([room, g]) => <Cloth key={room} room={room} geometry={g} />)}
    </>
  );
}
