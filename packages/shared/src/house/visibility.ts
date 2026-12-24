import { DOORS, OPEN_ROOMS, type Door, type RoomId } from './plan';

type V = readonly [number, number];
const cross = (a: V, b: V): number => a[0] * b[1] - a[1] * b[0];

/** Doors you can see through even when shut. */
export const seeThrough = (d: Door): boolean =>
  ['opening', 'glass_door', 'sliding_glass', 'glass_exit_door', 'garden_gate'].includes(d.kind);

/** Part of segment pq where cross(dir, point) * sign >= 0. */
function clip(p: V, q: V, dir: V, sign: 1 | -1): [V, V] | null {
  const a = cross(dir, p) * sign, b = cross(dir, q) * sign;
  if (a < 0 && b < 0) return null;
  if (a >= 0 && b >= 0) return [p, q];
  const t = a / (a - b);
  const m: V = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  return a >= 0 ? [p, m] : [m, q];
}

/**
 * Rooms seen from a point: the current one, and those visible through a chain of doorways.
 * View direction is (sin yaw, cos yaw). The view wedge is narrowed at every doorway.
 */
export function visibleRooms(start: RoomId, x: number, z: number, yaw: number, halfFov: number, isOpen: (d: Door) => boolean): Set<RoomId> {
  const seen = new Set<RoomId>([start]);
  const h = Math.min(halfFov, 1.5);
  const ray = (a: number): V => [Math.sin(a), Math.cos(a)];
  const visit = (room: RoomId, lo: V, hi: V, path: RoomId[]) => {
    if (path.length > 7) return;
    for (const d of DOORS) {
      const next = d.a === room ? d.b : d.b === room ? d.a : null;
      if (!next || next === 'OUT' || path.includes(next)) continue;
      if (!seeThrough(d) && !isOpen(d)) continue;
      const s = d.centre - d.width / 2, e = d.centre + d.width / 2;
      let p: V = d.axis === 'x' ? [d.wall - x, s - z] : [s - x, d.wall - z];
      let q: V = d.axis === 'x' ? [d.wall - x, e - z] : [e - x, d.wall - z];
      const gap = d.axis === 'x' ? Math.max(Math.abs(p[0]), s - z, z - e) : Math.max(Math.abs(p[1]), s - x, x - e);
      if (gap < 0.45) { seen.add(next); visit(next, lo, hi, [...path, next]); continue; } // standing in the doorway
      const c1 = clip(p, q, lo, -1);
      const c2 = c1 && clip(c1[0], c1[1], hi, 1);
      if (!c2) continue;
      [p, q] = c2;
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4) continue;
      seen.add(next);
      // cross(lo, v) <= 0 inside the wedge, because angles grow from +z towards +x
      if (cross(p, q) > 0) [p, q] = [q, p];
      visit(next, p, q, [...path, next]);
    }
  };
  visit(start, ray(yaw - h), ray(yaw + h), [start]);
  return seen;
}

/** Rooms worth drawing for someone standing in the garden. */
export function roomsFromOutside(): Set<RoomId> {
  const out = new Set<RoomId>(OPEN_ROOMS);
  for (const d of DOORS) if (d.a === 'OUT' && d.b !== 'OUT') out.add(d.b);
  for (const d of DOORS) if (seeThrough(d)) for (const [p, q] of [[d.a, d.b], [d.b, d.a]] as const)
    if (p !== 'OUT' && q !== 'OUT' && OPEN_ROOMS.has(p)) out.add(q);
  return out;
}
