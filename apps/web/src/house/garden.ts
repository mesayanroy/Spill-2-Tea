import { HOUSE_SIZE, RAILING_HEIGHT, WALLS, solidSpans } from '@s2t/shared';
import type * as THREE from 'three';
import { GARDEN_RECT, HOLES, Mesh, slab } from './geometry';

/** Balcony railings, garden wall, gate, path and grass. The city shows the same ones, with its gate open. */
export function gardenShapes(closed = true): Record<'grass' | 'rail' | 'top' | 'wall' | 'cope' | 'path', THREE.BufferGeometry> {
  const rail = new Mesh(), top = new Mesh(), wall = new Mesh(), cope = new Mesh();
  for (const w of WALLS) if (w.kind === 'railing') for (const [a, b] of solidSpans(w)) {
    const put = (m: Mesh, u0: number, u1: number, y0: number, y1: number, h: number) =>
      w.axis === 'x' ? m.box(w.at - h, y0, u0, w.at + h, y1, u1) : m.box(u0, y0, w.at - h, u1, y1, w.at + h);
    put(top, a, b, RAILING_HEIGHT - 0.04, RAILING_HEIGHT, 0.035);
    put(rail, a, b, 0.08, 0.11, 0.012);
    const n = Math.max(1, Math.round((b - a) / 0.115));
    for (let i = 0; i <= n; i++) {
      const u = a + ((b - a) * i) / n, post = i % 14 === 0 || i === n;
      put(rail, u - (post ? 0.02 : 0.007), u + (post ? 0.02 : 0.007), post ? 0 : 0.11, RAILING_HEIGHT - 0.04, post ? 0.02 : 0.007);
    }
  }
  const [x0, z0, x1, z1] = GARDEN_RECT, t = 0.15, H = 2.3;
  const gate = 1.7; // opening in front of the front door
  const parts = [[x0 - t, z0 - t, x1 + t, z0], [x0 - t, z0, x0, z1], [x1, z0, x1 + t, z1], [x0 - t, z1, 41 - gate, z1 + t], [41 + gate, z1, x1 + t, z1 + t]] as const;
  for (const [a, b, c, d] of parts) { wall.box(a, -0.1, b, c, H, d); cope.box(a - 0.04, H, b - 0.04, c + 0.04, H + 0.07, d + 0.04); }
  if (closed) for (let x = 41 - gate; x <= 41 + gate + 1e-6; x += 0.17) rail.box(x - 0.011, 0.08, z1 + t / 2 - 0.011, x + 0.011, 1.9 + 0.15 * Math.cos(((x - 41) / gate) * 1.5), z1 + t / 2 + 0.011);
  if (closed) for (const y of [0.12, 1.0, 1.75]) rail.box(41 - gate, y, z1 + t / 2 - 0.018, 41 + gate, y + 0.035, z1 + t / 2 + 0.018);
  const path = new Mesh();
  path.box(40.2, -0.05, HOUSE_SIZE.z + 0.12, 41.8, 0.004, z1);
  const grass = new Mesh();
  slab(grass, GARDEN_RECT, -0.03, true, HOLES); // open where stairs go down
  return { grass: grass.build(), rail: rail.build(), top: top.build(), wall: wall.build(), cope: cope.build(), path: path.build() };
}
