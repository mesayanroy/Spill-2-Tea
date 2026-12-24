import type { RectT } from './plan';

/**
 * Two flights lead down to one gym. The plan is flat, so the lower level lies south of the garden on the same map,
 * and halfway down a flight you carry on along its twin there. Both flights point the same way, so nothing turns.
 */
type Flight = { id: 'west' | 'east'; along: 'x' | 'z'; house: RectT; gym: RectT };
export const FLIGHTS: readonly Flight[] = [
  { id: 'west', along: 'z', house: [8, 18, 9.2, 21.5], gym: [11.5, 55, 12.7, 58.5] },
  { id: 'east', along: 'x', house: [28.6, 14.3, 31.25, 15.5], gym: [20, 60.3, 22.65, 61.5] },
];
export const SLOPE = 0.72, STEP = 0.25;
/** Metres down the flight, from its top edge, at which one level becomes the other. */
const CHANGE = 1.4, PAST = 0.22, SHADE = 0.75;
type P = { x: number; z: number };
const within = (r: RectT, p: P, by = 0) => p.x >= r[0] - by && p.x <= r[2] + by && p.z >= r[1] - by && p.z <= r[3] + by;
const down = (f: Flight, r: RectT, p: P) => (f.along === 'x' ? p.x - r[0] : p.z - r[1]);
const length = (f: Flight) => (f.along === 'x' ? f.house[2] - f.house[0] : f.house[3] - f.house[1]);

/** Height of the floor under a point. Zero everywhere but on the stairs. */
export function floorY(x: number, z: number): number {
  for (const f of FLIGHTS) {
    if (within(f.house, { x, z })) return -SLOPE * down(f, f.house, { x, z });
    if (within(f.gym, { x, z })) return SLOPE * (length(f) - down(f, f.gym, { x, z }));
  }
  return 0;
}
/** Where the next step leads when it changes level, or null. */
export function changeLevel(p: P): P | null {
  for (const f of FLIGHTS) {
    const dx = f.gym[0] - f.house[0], dz = f.gym[1] - f.house[1];
    if (within(f.house, p) && down(f, f.house, p) > CHANGE + PAST) return { x: p.x + dx, z: p.z + dz };
    if (within(f.gym, p) && down(f, f.gym, p) < CHANGE - PAST) return { x: p.x - dx, z: p.z - dz };
  }
  return null;
}
/** The same person, a moment later, on the other level. */
export function sameFlight(a: P, b: P): boolean {
  return FLIGHTS.some((f) => {
    const dx = f.gym[0] - f.house[0], dz = f.gym[1] - f.house[1];
    return ([[a, b], [b, a]] as const).some(([p, q]) => within(f.house, p, 0.05) && within(f.gym, q, 0.05) && Math.hypot(p.x + dx - q.x, p.z + dz - q.z) < 1.2);
  });
}
/** How dark it gets halfway, 0 to 1. */
export function stairShade(x: number, z: number): number {
  for (const f of FLIGHTS) for (const r of [f.house, f.gym]) if (within(r, { x, z })) { const k = Math.min(1, Math.max(0, 1 - Math.abs(down(f, r, { x, z }) - CHANGE) / SHADE)); return k * k * (3 - 2 * k); }
  return 0;
}
/** One cell on each level that belong together, for finding a way. */
export const LINKS: readonly (readonly [P, P])[] = FLIGHTS.map((f) => {
  const at = (r: RectT): P => (f.along === 'x' ? { x: r[0] + CHANGE, z: (r[1] + r[3]) / 2 } : { x: (r[0] + r[2]) / 2, z: r[1] + CHANGE });
  return [at(f.house), at(f.gym)];
});
/** Banisters: the open side of each flight, and the back of the stairs in the gym. */
export const BANISTERS: readonly { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }[] = FLIGHTS.flatMap((f) => {
  const t = 0.05, [h, g] = [f.house, f.gym], n = length(f) * SLOPE;
  return f.along === 'z'
    ? [{ x0: h[2] - t, x1: h[2], z0: h[1], z1: h[3], y0: 0, y1: 1 }, { x0: g[2] - t, x1: g[2], z0: g[1], z1: g[3], y0: 0, y1: n }, { x0: g[0], x1: g[2], z0: g[1], z1: g[1] + t, y0: 0, y1: n }]
    : [{ x0: h[0], x1: h[2], z0: h[1], z1: h[1] + t, y0: 0, y1: 1 }, { x0: g[0], x1: g[2], z0: g[1], z1: g[1] + t, y0: 0, y1: n }, { x0: g[0], x1: g[0] + t, z0: g[1], z1: g[3], y0: 0, y1: n }];
});
