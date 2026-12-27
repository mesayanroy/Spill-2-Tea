import { floorUnder, solidsNear, type Flat, type Plan, type Solid } from '@s2t/shared/city';

/** How wide somebody is, and the highest step they take without a thought. */
export const WIDE = 0.24, STEP = 0.45;
type Spot = { x: number; y: number; z: number };
const TALL = 1.6, PIECE = 0.1;

/** Walking in the city: a circle among upright boxes, on whatever floor there is. No physics engine, nothing but the plan. */
export class Ground {
  private list: Solid[] = []; private at = { x: 1e9, z: 1e9 };
  /** Things that come and go: cars, people at their places, the barrier at the airport. */
  readonly extra: Solid[] = [];
  constructor(readonly plan: Plan) {}
  floor(p: Spot, flats: readonly Flat[]): number { return floorUnder(this.plan, p, p.y, flats); }
  /** Moves somebody, along walls where there are any. Returns how far they really came. */
  move(p: Spot, dx: number, dz: number, flats: readonly Flat[]): number {
    if (Math.hypot(p.x - this.at.x, p.z - this.at.z) > 5) { this.at.x = p.x; this.at.z = p.z; solidsNear(this.plan, p, 9, this.list); }
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / PIECE)), from = { x: p.x, z: p.z };
    for (let k = 0; k < n; k++) {
      const q = { x: p.x + dx / n, y: p.y, z: p.z + dz / n }; this.out(q, p.y);
      let floor = floorUnder(this.plan, q, p.y, flats);
      if (floor - p.y > STEP || p.y - floor > STEP + 0.35) { // an edge: along it, if that is possible
        let done = false;
        for (const [ax, az] of [[dx / n, 0], [0, dz / n]] as const) { q.x = p.x + ax; q.z = p.z + az; this.out(q, p.y); floor = floorUnder(this.plan, q, p.y, flats); if (Math.abs(floor - p.y) <= STEP) { done = true; break; } }
        if (!done) break;
      }
      p.x = q.x; p.z = q.z; p.y = floor;
    }
    return Math.hypot(p.x - from.x, p.z - from.z);
  }
  private broad: Solid[] = []; private there = { x: 1e9, z: 1e9 };
  /** The same for a circle of any size, at any place: one of those that make up a vehicle. */
  push(q: Spot, y: number, wide: number): void { if (Math.hypot(q.x - this.there.x, q.z - this.there.z) > 12) { this.there.x = q.x; this.there.z = q.z; solidsNear(this.plan, q, 20, this.broad); } this.out(q, y, wide, this.broad); }
  /** How far one can see along a line before a wall, at most `far`. */
  clear(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): number {
    for (let d = 0.1; d < far; d += 0.1) { const a = x + dx * d, b = y + dy * d, c = z + dz * d; for (const s of this.list) if (a > s.x0 - 0.18 && a < s.x1 + 0.18 && c > s.z0 - 0.18 && c < s.z1 + 0.18 && b > s.y0 - 0.1 && b < s.y1 + 0.1) return d - 0.1; }
    return far;
  }
  /** Out of whatever it stands in, the shortest way. */
  private out(q: Spot, y: number, WIDTH = WIDE, near = this.list): void {
    for (let turn = 0; turn < 4; turn++) {
      let moved = false;
      for (const list of [near, this.extra]) for (const s of list) {
        if (s.y0 >= y + TALL || s.y1 <= y + STEP * 0.6 || q.x <= s.x0 - WIDTH || q.x >= s.x1 + WIDTH || q.z <= s.z0 - WIDTH || q.z >= s.z1 + WIDTH) continue;
        const nx = Math.min(s.x1, Math.max(s.x0, q.x)), nz = Math.min(s.z1, Math.max(s.z0, q.z)), ox = q.x - nx, oz = q.z - nz, d = Math.hypot(ox, oz);
        if (d >= WIDTH) continue;
        if (d > 1e-6) { q.x = nx + (ox / d) * WIDTH; q.z = nz + (oz / d) * WIDTH; }
        else { const l = q.x - s.x0, r = s.x1 - q.x, u = q.z - s.z0, v = s.z1 - q.z, m = Math.min(l, r, u, v); if (m === l) q.x = s.x0 - WIDTH; else if (m === r) q.x = s.x1 + WIDTH; else if (m === u) q.z = s.z0 - WIDTH; else q.z = s.z1 + WIDTH; }
        moved = true;
      }
      if (!moved) return;
    }
  }
}
