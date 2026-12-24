import { SOLID_OBJECTS, footprint } from '../objects/objects';
import { HOUSE_SIZE, MAP_SIZE, roomAt, roomCentre, type RoomId } from './plan';
import { BANISTERS, LINKS } from './stairs';
import { WALLS, solidSpans } from './walls';

export type Point = { x: number; z: number };
export type Waypoint = Point & { room: RoomId | null };

const CELL = 0.15, EDGE = 3.4, CLEAR = 0.31; // a little more than the player's radius
const NX = Math.ceil((MAP_SIZE.x + EDGE * 2) / CELL), NZ = Math.ceil((MAP_SIZE.z + EDGE * 2) / CELL);
const px = (i: number) => -EDGE + (i + 0.5) * CELL;
const cell = (p: Point): [number, number] => [
  Math.min(NX - 1, Math.max(0, Math.floor((p.x + EDGE) / CELL))), Math.min(NZ - 1, Math.max(0, Math.floor((p.z + EDGE) / CELL)))];

/** Solid rectangles seen from above: walls, railings and furniture. */
function solids(): { x0: number; z0: number; x1: number; z1: number }[] {
  const walls = WALLS.flatMap((w) => solidSpans(w).map(([a, b]) => (w.axis === 'x'
    ? { x0: w.at - w.thickness / 2, x1: w.at + w.thickness / 2, z0: a, z1: b } : { x0: a, x1: b, z0: w.at - w.thickness / 2, z1: w.at + w.thickness / 2 })));
  return [...walls, ...BANISTERS, ...SOLID_OBJECTS.map(footprint)];
}
/** The garden ends at its hedge. Between it and the gym, which lies further south on the same map, is nothing. */
const inGarden = (x: number, z: number) => x > -EDGE && z > -EDGE && x < HOUSE_SIZE.x + EDGE && z < HOUSE_SIZE.z + EDGE;
let grid: Uint8Array | null = null;
/** 0 blocked, 1 inside, 2 in the garden. */
function floor(): Uint8Array {
  if (grid) return grid;
  grid = new Uint8Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) grid[j * NX + i] = roomAt(px(i), px(j)) ? 1 : inGarden(px(i), px(j)) ? 2 : 0;
  for (const s of solids()) {
    const [i0, j0] = cell({ x: s.x0 - CLEAR, z: s.z0 - CLEAR }), [i1, j1] = cell({ x: s.x1 + CLEAR, z: s.z1 + CLEAR });
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = Math.max(s.x0 - px(i), 0, px(i) - s.x1), dz = Math.max(s.z0 - px(j), 0, px(j) - s.z1);
      if (Math.hypot(dx, dz) < CLEAR) grid[j * NX + i] = 0;
    }
  }
  return grid;
}
export const isFree = (p: Point): boolean => { const [i, j] = cell(p); return floor()[j * NX + i] !== 0; };

/** The closest place to stand near a point. */
export function freeNear(p: Point): Point {
  if (isFree(p)) return p;
  const g = floor(), [ci, cj] = cell(p), want = roomAt(p.x, p.z);
  let best: Point | null = null, far = Infinity;
  for (let r = 1; r < 24 && (!best || r * CELL < far + CELL); r++)
    for (let j = Math.max(0, cj - r); j <= Math.min(NZ - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(NX - 1, ci + r); i++) {
      if (!g[j * NX + i]) continue;
      const q = { x: px(i), z: px(j) }, d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < far && roomAt(q.x, q.z) === want) { far = d; best = q; }
    }
  return best ?? p;
}

function clearLine(a: Point, b: Point): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL / 2));
  for (let k = 0; k <= n; k++) if (!isFree({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n })) return false;
  return true;
}

let latest: { s: number; prev: Int32Array } | null = null;
/** The cheapest way from one cell to every other. Kept for the next question from the same place. */
function searchFrom(s: number, until = -1): Int32Array {
  if (latest?.s === s) return latest.prev;
  const g = floor(), cost = new Float32Array(NX * NZ).fill(Infinity), prev = new Int32Array(NX * NZ).fill(-1);
  const heap: [number, number][] = [[0, s]]; // a plain binary heap of [cost, cell]
  const links = new Map(LINKS.flatMap(([p, q]) => { const [a, b] = [p, q].map((v) => { const [i, j] = cell(v); return j * NX + i; }) as [number, number]; return [[a, b], [b, a]] as const; }));
  const reached = (m: number, n: number, c: number) => {
    if (c >= cost[m]! - 1e-3) return;
    cost[m] = c; prev[m] = n;
    const item: [number, number] = [c, m];
    let k = heap.push(item) - 1;
    while (k > 0) { const p = (k - 1) >> 1; if (heap[p]![0] <= c) break; heap[k] = heap[p]!; k = p; }
    heap[k] = item;
  };
  cost[s] = 0;
  while (heap.length) {
    const [f, n] = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
        if (heap[c]![0] >= last[0]) break;
        heap[k] = heap[c]!; k = c;
      }
      heap[k] = last;
    }
    if (f > cost[n]! + 1e-3) continue;
    if (n === until) return prev; // found, and not kept: the rest is unknown
    const i = n % NX, j = (n - i) / NX;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = i + di, b = j + dj, m = b * NX + a;
      if ((!di && !dj) || a < 0 || b < 0 || a >= NX || b >= NZ || !g[m]) continue;
      if (di && dj && (!g[j * NX + a] || !g[b * NX + i])) continue; // no cutting corners
      reached(m, n, f + (di && dj ? Math.SQRT2 : 1) * (g[m] === 2 ? 5 : 1)); // stay indoors when there is a choice
    }
    const other = links.get(n);
    if (other !== undefined) reached(other, n, f + 90); // nobody takes the stairs unless they are going down there
  }
  latest = { s, prev };
  return prev;
}

/**
 * The way from one point to another around walls and furniture, as straight stretches. Empty when there is none.
 * `once` is for someone who asks from a new place each time: it looks no further than needed.
 */
export function findPath(from: Point, to: Point, once = false): Point[] {
  const start = freeNear(from), end = freeNear(to);
  if (once && Math.hypot(end.x - start.x, end.z - start.z) < 15 && clearLine(start, end)) return [end];
  const [si, sj] = cell(start), [ei, ej] = cell(end), s = sj * NX + si, e = ej * NX + ei;
  const prev = searchFrom(s, once ? e : -1);
  if (e !== s && prev[e] === -1) return [];
  const cells: Point[] = [end];
  for (let n = prev[e]!; n >= 0; n = prev[n]!) cells.unshift({ x: px(n % NX), z: px(Math.floor(n / NX)) });
  const out: Point[] = [];
  for (let k = 0; k < cells.length - 1;) { // pull the string tight
    let far = k + 1;
    for (let q = k + 2; q < cells.length && clearLine(cells[k]!, cells[q]!); q++) far = q;
    out.push(cells[far]!); k = far;
  }
  return out.length ? out : [end];
}

export const standingPlace = (room: RoomId): Point => { const [x, z] = roomCentre(room); return freeNear({ x, z }); };
/** Points to walk from the middle of one room to the middle of another. */
export const walkRoute = (from: RoomId, to: RoomId): Waypoint[] =>
  findPath(standingPlace(from), standingPlace(to)).map((p) => ({ ...p, room: roomAt(p.x, p.z) }));
