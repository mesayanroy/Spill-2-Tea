import { FACE, HOME_CITY, HOME_PLOT, LAMP_EVERY, PAVE, ROAD, STYLES, airportOf, dice, sidesOf, thingsOf, type Block, type Part, type Plan, type Rect } from '@s2t/shared/city';
import type { Masses } from './masses';
import { hillAt } from './special';

/** The city is cut into pieces of this many blocks each way. A piece is what is drawn or left out as a whole. */
export const PIECE = 8;
/** Kinds of ground. The shader paints them. */
export const G = { street: 0, pavement: 1, grass: 2, yard: 3, path: 4, runway: 5, stone: 6, junction: 7, kerb: 8, field: 9, water: 10, wall: 11, hill: 12 } as const;
export type Ground = { position: Float32Array; normal: Int8Array; run: Float32Array; kind: Uint8Array; index: Uint32Array; sphere: [number, number, number, number] };
/** x, y, z, size, turn, tone for each. */
export type Greens = { trees: Float32Array; bushes: Float32Array };
export type Piece = { pi: number; pj: number; box: [number, number, number, number]; masses: Masses[]; ground: Ground; greens: Greens };

export class GroundMaker {
  private p: number[] = []; private n: number[] = []; private r: number[] = []; private k: number[] = []; private i: number[] = [];
  /** A level rectangle. `run` tells the corners' places across and along the street. */
  flat(x0: number, z0: number, x1: number, z1: number, y: number, kind: number, o: { across?: (x: number, z: number) => number; along?: (x: number, z: number) => number; ends?: [number, number]; half?: number; lamps?: number } = {}): void {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    const b = this.p.length / 3; for (const [x, z] of [[x0, z1], [x1, z1], [x1, z0], [x0, z0]] as const) { this.p.push(x, y, z); this.n.push(0, 127, 0, 0); this.r.push(o.across?.(x, z) ?? x, o.along?.(x, z) ?? z, o.ends?.[0] ?? 0, o.ends?.[1] ?? 0); this.k.push(kind, Math.round((o.half ?? 0) * 8), o.lamps ?? 0, 0); }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  /** An upright strip from a to b, seen from its right-hand side when walking from a to b. */
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, kind: number): void {
    const b = this.p.length / 3, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l; for (const [x, y, z, a] of [[ax, y0, az, 0], [bx, y0, bz, l], [bx, y1, bz, l], [ax, y1, az, 0]] as const) { this.p.push(x, y, z); this.n.push(Math.round(nx * 127), 0, Math.round(nz * 127), 0); this.r.push(a, y, 0, 0); this.k.push(kind, 0, 0, 0); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  /** Hills: a grid bent by a height, with every corner looking the way the slope does. */
  grid(x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, high: (x: number, z: number) => number, kind: number): void {
    const b = this.p.length / 3, dx = (x1 - x0) / nx, dz = (z1 - z0) / nz; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * dx, z = z0 + j * dz, e = 30, sx = (high(x + e, z) - high(x - e, z)) / (2 * e), sz = (high(x, z + e) - high(x, z - e)) / (2 * e), l = Math.hypot(sx, 1, sz); this.p.push(x, high(x, z) - 0.3, z); this.n.push(Math.round((-sx / l) * 127), Math.round(127 / l), Math.round((-sz / l) * 127), 0); this.r.push(x, z, 0, 0); this.k.push(kind, 0, 0, 0); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = b + j * (nx + 1) + i; this.i.push(q, q + nx + 1, q + nx + 2, q, q + nx + 2, q + 1); }
  }
  bake(): Ground {
    let [x0, x1, z0, z1] = [1e9, -1e9, 1e9, -1e9]; for (let q = 0; q < this.p.length; q += 3) { x0 = Math.min(x0, this.p[q]!); x1 = Math.max(x1, this.p[q]!); z0 = Math.min(z0, this.p[q + 2]!); z1 = Math.max(z1, this.p[q + 2]!); }
    return { position: Float32Array.from(this.p), normal: Int8Array.from(this.n), run: Float32Array.from(this.r), kind: Uint8Array.from(this.k), index: Uint32Array.from(this.i), sphere: [(x0 + x1) / 2, 0, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 2] };
  }
}
export const WATER = -1.5;
const root = (c: number, s: number) => { const v = ((c >> s) & 255) / 255; return Math.round(255 * Math.sqrt(v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); };

function masses(blocks: readonly Block[]): Masses[] {
  const lists: Record<Masses['shape'], { q: Part; key: string }[]> = { box: [], hip: [], dome: [], drum: [] };
  for (const b of blocks) for (const o of b.buildings) for (const q of o.parts) lists[q.shape].push({ q, key: o.id });
  return (Object.keys(lists) as Masses['shape'][]).filter((s) => lists[s].length).map((shape): Masses => {
    // What makes the outline of the city comes first, so that far pieces can stop after it.
    const small = ({ q }: { q: Part }) => (q.filler ? 1 : 0) + (q.style === 'plain' && q.shape === 'box' ? 2 : 0), list = lists[shape].sort((a, b) => small(a) - small(b)), n = list.length, main = list.filter((l) => small(l) < 2).length;
    const o: Masses = { shape, a: new Float32Array(n * 4), b: new Float32Array(n * 4), paint: new Uint8Array(n * 4), trim: new Uint8Array(n * 4), main, count: n, sphere: [0, 0, 0, 1], of: {} };
    let [x0, x1, z0, z1, top] = [1e9, -1e9, 1e9, -1e9, 0];
    list.forEach(({ q, key }, k) => {
      o.a.set([q.x0, q.y0, q.z0, STYLES.indexOf(q.style) + 16 * q.front + 64 * (q.filler ? 1 : 0)], k * 4); o.b.set([q.x1 - q.x0, q.y1 - q.y0, q.z1 - q.z0, q.seed % 2048], k * 4);
      o.paint.set([root(q.paint, 16), root(q.paint, 8), root(q.paint, 0), Math.round((q.floor / 8) * 255)], k * 4); o.trim.set([root(q.trim, 16), root(q.trim, 8), root(q.trim, 0), 0], k * 4);
      x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); z0 = Math.min(z0, q.z0); z1 = Math.max(z1, q.z1); top = Math.max(top, q.y1); (o.of[key] ??= []).push(k);
    });
    o.sphere = [(x0 + x1) / 2, top / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, top, z1 - z0) / 2]; return o;
  });
}

const GREEN: ReadonlySet<string> = new Set(['green', 'park', 'homes', 'fields', 'airport']);
function ground(p: Plan, i0: number, i1: number, j0: number, j1: number, blocks: readonly Block[]): Ground {
  const m = new GroundMaker(), port = airportOf(p.city.id);
  for (const b of blocks) {
    const same = (di: number, dj: number) => !!b.area && p.areaAt(b.i + di, b.j + dj) === b.area, [S, E, N, W] = b.sides;
    // Pieces of one large garden or lake reach out to the middle of the streets that are not there.
    const r: Rect = { x0: same(-1, 0) ? W.at : b.x0, x1: same(1, 0) ? E.at : b.x1, z0: same(0, -1) ? N.at : b.z0, z1: same(0, 1) ? S.at : b.z1 }, water = b.use === 'river' || b.use === 'lake';
    if (water) {
      const out = b.use === 'river'; // the river runs on beyond the edge of the map
      if (out) { if (b.j === 0) r.z0 = -9000; if (b.j === p.zs.length - 2) r.z1 = 9000; }
      m.flat(r.x0, r.z0, r.x1, r.z1, WATER, G.water);
      if (!same(-1, 0)) m.wall(r.x0, r.z1, r.x0, r.z0, WATER - 1, PAVE, G.wall); if (!same(1, 0)) m.wall(r.x1, r.z0, r.x1, r.z1, WATER - 1, PAVE, G.wall); if (!same(0, -1) && !out) m.wall(r.x0, r.z0, r.x1, r.z0, WATER - 1, PAVE, G.wall); if (!same(0, 1) && !out) m.wall(r.x1, r.z1, r.x0, r.z1, WATER - 1, PAVE, G.wall);
    } else if (b.use === 'airport' && port) {
      // Grass around runway, taxiway and apron, cut so that nothing lies on top of anything else.
      const cut = (y0: number, y1: number, x0: number, x1: number, kind: number) => ({ y0, y1, x0, x1, kind }), T = port.terminal, zones = [cut(port.runway.z0, port.runway.z1, port.runway.x0, port.runway.x1, G.runway), cut(port.taxiway - 14, port.taxiway + 14, port.runway.x0, port.runway.x1, G.runway), cut(port.runway.z1, port.taxiway - 14, port.runway.x0 + 100, port.runway.x0 + 170, G.runway), cut(port.runway.z1, port.taxiway - 14, port.runway.x1 - 170, port.runway.x1 - 100, G.runway), cut(port.taxiway + 14, T.z0, T.x0 - 170, T.x1 + 210, G.runway), cut(T.z0, port.z, T.x0 - 60, T.x1 + 90, G.yard)];
      const zs = [r.z0, r.z1, ...zones.flatMap((z) => [z.y0, z.y1])].filter((z) => z >= r.z0 && z <= r.z1).sort((a, c) => a - c), xs = [r.x0, r.x1, ...zones.flatMap((z) => [z.x0, z.x1])].filter((x) => x >= r.x0 && x <= r.x1).sort((a, c) => a - c);
      for (let a = 0; a < xs.length - 1; a++) for (let c = 0; c < zs.length - 1; c++) { const cx = (xs[a]! + xs[a + 1]!) / 2, cz = (zs[c]! + zs[c + 1]!) / 2, on = zones.find((z) => cx > z.x0 && cx < z.x1 && cz > z.y0 && cz < z.y1), R = port.runway, main = on === zones[0]; m.flat(xs[a]!, zs[c]!, xs[a + 1]!, zs[c + 1]!, on?.kind === G.runway ? ROAD : PAVE, on?.kind ?? G.grass, main ? { across: (_, z) => z - (R.z0 + R.z1) / 2, along: (x) => x, ends: [R.x0, R.x1], half: 22 } : {}); }
    } else {
      const base = b.use === 'square' ? G.stone : b.use === 'fields' ? G.field : GREEN.has(b.use) ? G.grass : G.yard;
      if (b.use === 'green' || b.use === 'park') { // two crossing paths in every garden
        const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = 1.7; for (const [a, c] of [[r.x0, cx - w], [cx + w, r.x1]] as const) { m.flat(a, r.z0, c, cz - w, PAVE, base); m.flat(a, cz + w, c, r.z1, PAVE, base); m.flat(a, cz - w, c, cz + w, PAVE, G.path); } m.flat(cx - w, r.z0, cx + w, r.z1, PAVE, G.path);
      } else if (b.use === 'homes' && p.city.id === HOME_CITY && b.i === p.centre.i && b.j === p.centre.j) { const h = HOME_PLOT; m.flat(r.x0, r.z0, r.x1, h.z0, PAVE, base); m.flat(r.x0, h.z0, h.x0, r.z1, PAVE, base); m.flat(h.x1, h.z0, r.x1, r.z1, PAVE, base); m.flat(h.x0, h.z0, h.x1, h.z1, -0.03, G.grass); m.flat(h.x0, h.z1, h.x1, r.z1, PAVE, G.pavement); } else m.flat(r.x0, r.z0, r.x1, r.z1, PAVE, base);
    }
    for (const s of sidesOf(p, b)) {
      if (!s.open || (b.use === 'river' && s.front % 2 === 0)) continue;
      const w = s.walk, corner = s.front % 2 === 0, [a0, a1] = corner ? [s.from - b.sides[3].walk, s.to + b.sides[1].walk] : [s.from, s.to], p0 = s.at(a0, w), p1 = s.at(a1, 0), X0 = Math.min(p0.x, p1.x), X1 = Math.max(p0.x, p1.x), Z0 = Math.min(p0.z, p1.z), Z1 = Math.max(p0.z, p1.z), edge = s.at(0, 0);
      m.flat(X0, Z0, X1, Z1, PAVE, G.pavement, { across: corner ? (_, z) => Math.abs(z - edge.z) : (x) => Math.abs(x - edge.x), along: corner ? (x) => x : (_, z) => z, ends: [s.from + 5, s.to - 5], half: w, lamps: 1 });
      const k0 = s.at(corner ? a0 : s.from - b.sides[2].walk, 0), k1 = s.at(corner ? a1 : s.to + b.sides[0].walk, 0); if (s.front === 0 || s.front === 3) m.wall(k0.x, k0.z, k1.x, k1.z, ROAD, PAVE, G.kerb); else m.wall(k1.x, k1.z, k0.x, k0.z, ROAD, PAVE, G.kerb);
    }
  }
  // Streets: every stretch belongs to the piece in which it begins, and so does every crossing.
  const { xs, zs } = p, lastI = xs.length - 1, lastJ = zs.length - 1;
  for (let k = i0; k <= Math.min(i1, lastI); k++) for (let s = j0; s < Math.min(j1, lastJ); s++) { if ((k === i1 && i1 !== lastI)) continue; const seg = p.segment(0, k, s); if (!seg) continue; const l = xs[k]!, a = zs[s]!, b = zs[s + 1]!; m.flat(l.at - l.half, a.at + a.half, l.at + l.half, b.at - b.half, ROAD, G.street, { across: (x) => x - l.at, along: (_, z) => z, ends: [a.at + a.half, b.at - b.half], half: l.half, lamps: 1 }); }
  for (let k = j0; k <= Math.min(j1, lastJ); k++) for (let s = i0; s < Math.min(i1, lastI); s++) {
    if (k === j1 && j1 !== lastJ) continue; const seg = p.segment(1, k, s); if (!seg) continue; const l = zs[k]!, a = xs[s]!, b = xs[s + 1]!, y = ROAD;
    m.flat(a.at + a.half, l.at - l.half, b.at - b.half, l.at + l.half, y, G.street, { across: (_, z) => z - l.at, along: (x) => x, ends: [a.at + a.half, b.at - b.half], half: l.half, lamps: 1 });
    if (seg === 'bridge') { const x0 = a.at + a.half + a.walk, x1 = b.at - b.half - b.walk; for (const q of [-1, 1]) { const o = l.at + q * l.half, e = l.at + q * (l.half + 2.6); m.flat(x0, Math.min(o, e), x1, Math.max(o, e), PAVE, G.pavement, { across: (_, z) => Math.abs(z - o), along: (x) => x, ends: [x0, x1], half: 2.6, lamps: 1 }); if (q < 0) { m.wall(x0, o, x1, o, ROAD, PAVE, G.kerb); m.wall(x1, e, x0, e, -0.9, PAVE, G.wall); } else { m.wall(x1, o, x0, o, ROAD, PAVE, G.kerb); m.wall(x0, e, x1, e, -0.9, PAVE, G.wall); } } }
  }
  for (let i = i0; i <= Math.min(i1, lastI); i++) for (let j = j0; j <= Math.min(j1, lastJ); j++) {
    if ((i === i1 && i1 !== lastI) || (j === j1 && j1 !== lastJ)) continue;
    const any = p.segment(0, i, j) || p.segment(0, i, j - 1) || p.segment(1, j, i) || p.segment(1, j, i - 1); if (!any) continue;
    const x = xs[i]!, z = zs[j]!; m.flat(x.at - x.half, z.at - z.half, x.at + x.half, z.at + z.half, ROAD, G.junction, { ends: [x.at, z.at] });
  }
  return m.bake();
}
/** Land beyond the last street: fields, as far as one can see. */
export function outskirts(p: Plan): Ground {
  const m = new GroundMaker(), h = p.city.half + 9.5, F = 9500; if (p.city.hills > 0.3) { const N = 26, high = (x: number, z: number) => hillAt(p, x, z), n = Math.round((2 * h) / 260); m.grid(-F, -F, F, -h, Math.round((2 * F) / 260), N, high, G.hill); m.grid(-F, h, F, F, Math.round((2 * F) / 260), N, high, G.hill); m.grid(-F, -h, -h, h, N, n, high, G.hill); m.grid(h, -h, F, h, N, n, high, G.hill); return m.bake(); }
  const river = p.areas.find((a) => a.kind === 'river'), cut = river ? [river.x0, river.x1] : null;
  for (const [z0, z1] of [[-F, -h], [h, F]] as const) if (cut) { m.flat(-F, z0, cut[0]!, z1, -0.2, G.field); m.flat(cut[1]!, z0, F, z1, -0.2, G.field); } else m.flat(-F, z0, F, z1, -0.2, G.field);
  m.flat(-F, -h, -h, h, -0.2, G.field); m.flat(h, -h, F, h, -0.2, G.field); return m.bake();
}
export function pieceOf(p: Plan, pi: number, pj: number): Piece {
  const NI = p.xs.length - 1, NJ = p.zs.length - 1, i0 = pi * PIECE, j0 = pj * PIECE, i1 = Math.min(NI, i0 + PIECE), j1 = Math.min(NJ, j0 + PIECE), blocks: Block[] = [];
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) blocks.push(p.block(i, j));
  const trees: number[] = [], bushes: number[] = [];
  for (const b of blocks) for (const t of thingsOf(p, b)) if (t.kind === 'tree') trees.push(t.x, 0, t.z, t.size, t.yaw, t.tone); else if (t.kind === 'bush') bushes.push(t.x, 0, t.z, t.size, t.yaw, t.tone);
  return { pi, pj, box: [p.xs[i0]!.at, p.zs[j0]!.at, p.xs[i1]!.at, p.zs[j1]!.at], masses: masses(blocks), ground: ground(p, i0, i1, j0, j1, blocks), greens: { trees: Float32Array.from(trees), bushes: Float32Array.from(bushes) } };
}
void [FACE, LAMP_EVERY, dice];
