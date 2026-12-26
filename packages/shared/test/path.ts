import { solidsNear, type Plan, type Solid } from '../src/city';

type P = { x: number; z: number };
const CELL = 0.5, TILE = 24;
/** The shortest way on foot past walls, fences and furniture, or null. Only the tests need it: players have their own eyes. */
export function footpath(plan: Plan, from: P, to: P, near = 0.8, spare = 45, r = 0.27): P[] | null {
  const tiles = new Map<string, Solid[]>(), solids = (x: number, z: number) => { const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = `${i},${j}`; let l = tiles.get(k); if (!l) { l = solidsNear(plan, { x: (i + 0.5) * TILE, z: (j + 0.5) * TILE }, TILE).filter((s) => s.y0 < 1.6 && s.y1 > 0.3); tiles.set(k, l); } return l; };
  const free = (x: number, z: number) => !solids(x, z).some((s) => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r);
  const clear = (a: P, b: P) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.12); for (let k = 0; k <= n; k++) if (!free(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return false; return true; };
  const x0 = Math.min(from.x, to.x) - spare, x1 = Math.max(from.x, to.x) + spare, z0 = Math.min(from.z, to.z) - spare, z1 = Math.max(from.z, to.z) + spare, W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL);
  // Cells are counted from where one stands, so that the first of them is certainly free.
  const ox = from.x - Math.floor((from.x - x0) / CELL) * CELL, oz = from.z - Math.floor((from.z - z0) / CELL) * CELL, at = (c: number): P => ({ x: ox + (c % W) * CELL, z: oz + Math.floor(c / W) * CELL }), start = Math.floor((from.z - z0) / CELL) * W + Math.floor((from.x - x0) / CELL);
  const cost = new Float32Array(W * H).fill(Infinity), came = new Int32Array(W * H).fill(-1), buckets: number[][] = [], put = (c: number, g: number) => { const q = at(c), f = Math.floor(g + Math.hypot(q.x - to.x, q.z - to.z) / CELL); (buckets[f] ??= []).push(c); };
  cost[start] = 0; put(start, 0);
  for (let f = 0; f < buckets.length; f++) for (let b = buckets[f]; b?.length;) {
    const c = b.pop()!, q = at(c), i = c % W, j = Math.floor(c / W);
    if (Math.hypot(q.x - to.x, q.z - to.z) < near) { const way = [q]; for (let k = came[c]!; k >= 0; k = came[k]!) way.push(at(k)); way.reverse(); const out = [way[0]!]; let a = 0; while (a < way.length - 1) { let e = Math.min(way.length - 1, a + 60); while (e > a + 1 && !clear(way[a]!, way[e]!)) e--; out.push(way[e]!); a = e; } return out; }
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const u = i + di, v = j + dj, n = v * W + u; if (u < 0 || v < 0 || u >= W || v >= H) continue; const g = cost[c]! + Math.hypot(di, dj); if (g >= cost[n]! - 1e-4) continue; const w = at(n); if (!free(w.x, w.z) || !free((w.x + q.x) / 2, (w.z + q.z) / 2)) continue; cost[n] = g; came[n] = c; const goal = Math.floor(g + Math.hypot(w.x - to.x, w.z - to.z) / CELL); if (goal <= f) { b.push(n); } else put(n, g); }
  }
  return null;
}
