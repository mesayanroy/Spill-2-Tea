import { CURTAINS, SKYLIGHTS, WALL_OUT, WINDOWS, ceilingHeight, type RoomId } from '@s2t/shared';
import type * as THREE from 'three';
import { Mesh, OUTER_HEIGHT } from './geometry';

/** How far a curtain reaches beyond its window. */
export const OVER = 0.28;
/** Frames, panes, curtain rods and skylights of the whole house. */
export function windowShapes(): Record<'frame' | 'clear' | 'frosted' | 'rods' | 'sky', THREE.BufferGeometry> {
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
}
