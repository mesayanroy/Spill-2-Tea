import { WALLS, solidSpans } from '../house/walls';
import { floorY, sameFlight } from '../house/stairs';
import { JUMP, SPRINT_SPEED } from './protocol';

type P = { x: number; z: number };
const SLACK = 0.3; // metres of wall end that may be clipped, for a diagonal step through a doorway

const SPANS = WALLS.flatMap((w) => solidSpans(w).map(([from, to]) => ({ axis: w.axis, at: w.at, from: from + SLACK, to: to - SLACK })))
  .filter((s) => s.to > s.from);

/** Whether the straight step from a to b goes through a solid wall. */
export function crossesWall(a: P, b: P): boolean {
  return SPANS.some((s) => {
    const [a0, b0, a1, b1] = s.axis === 'x' ? [a.x, b.x, a.z, b.z] : [a.z, b.z, a.x, b.x];
    if ((a0 - s.at) * (b0 - s.at) >= 0) return false;
    const c = a1 + (b1 - a1) * ((s.at - a0) / (b0 - a0));
    return c > s.from && c < s.to;
  });
}

/** A loose check: the two players trust each other, so this only stops nonsense. */
export function moveAllowed(a: P, b: P, seconds: number): boolean {
  if (sameFlight(a, b)) return true;
  const limit = SPRINT_SPEED * 1.35 * Math.min(Math.max(seconds, 0), 5) + 0.6;
  return Math.hypot(b.x - a.x, b.z - a.z) <= limit && !crossesWall(a, b);
}

/** Feet are on the floor, or as high above it as a jump goes. */
export const heightAllowed = (p: P, y: number): number => { const floor = floorY(p.x, p.z); return Math.min(floor + JUMP.height + 0.1, Math.max(floor, y)); };
