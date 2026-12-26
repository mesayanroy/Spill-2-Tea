import { Vector3 } from 'three';

export type V3 = [number, number, number];
/** Which bones hold a lump: one, or two with the share of the second. */
export type Hold = number | readonly [number, number, number];
type Lump = { f: (x: number, y: number, z: number) => number; hold: Hold; k: number; tag: number; cut: boolean; soft: number; /** Nothing of it is outside this ball. */ c: V3; r: number };
export type Skin = { position: Float32Array; normal: Float32Array; shade: Float32Array; tag: Uint8Array; joints: Uint8Array; weights: Float32Array; index: Uint32Array };

const smooth = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/**
 * Bodies made of lumps that melt into one another, like clay: balls and limbs, laid down one after the other.
 * `skin` takes a smooth surface off them, with the shade in its hollows and the bones that move it.
 * Lumps off the middle are put on both sides; `other` names the bone on the right for one on the left.
 */
export class Clay {
  private readonly lumps: Lump[] = [];
  constructor(private readonly other: (bone: number) => number) {}
  /** How softly the next lumps melt into those before, and what they are for whoever paints. */
  k = 0.05; tag = 0;

  private lay(f: Lump['f'], hold: Hold, c: V3, r: number, soft: number, cut: boolean): void {
    this.lumps.push({ f, hold, k: this.k, tag: this.tag, cut, soft, c, r });
    if (c[0] === 0) return;
    this.lumps.push({ f: (x, y, z) => f(-x, y, z), hold: typeof hold === 'number' ? this.other(hold) : [this.other(hold[0]), this.other(hold[1]), hold[2]], k: this.k, tag: this.tag, cut, soft, c: [-c[0], c[1], c[2]], r });
  }
  /** An egg. `turn` are angles about x, then y, then z. */
  ball(hold: Hold, c: V3, r: V3, turn: V3 = [0, 0, 0], cut = false): this {
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(turn[0]), Math.sin(turn[0]), Math.cos(turn[1]), Math.sin(turn[1]), Math.cos(turn[2]), Math.sin(turn[2])], least = Math.min(...r);
    this.lay((x0, y0, z0) => {
      let x = x0 - c[0], y = y0 - c[1], z = z0 - c[2], t: number;
      t = x * cz + y * sz; y = -x * sz + y * cz; x = t; t = x * cy - z * sy; z = x * sy + z * cy; x = t; t = y * cx + z * sx; z = -y * sx + z * cx; y = t;
      const a = Math.hypot(x / r[0], y / r[1], z / r[2]), b = Math.hypot(x / (r[0] * r[0]), y / (r[1] * r[1]), z / (r[2] * r[2]));
      return b < 1e-6 ? -least : (a * (a - 1)) / b;
    }, hold, c, Math.max(...r), least * 0.55, cut);
    return this;
  }
  /** From one point to another, from one thickness to another. `flat` squeezes it from side to side, `thin` from front to back. */
  limb(hold: Hold, a: V3, b: V3, ra: number, rb: number, flat = 1, thin = 1): this {
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, m: V3 = [a[0] === 0 && b[0] === 0 ? 0 : (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    this.lay((x, y, z) => {
      const px = x - a[0], py = y - a[1], pz = z - a[2], t = Math.min(1, Math.max(0, (px * d[0] + py * d[1] + pz * d[2]) / len));
      return (Math.hypot((px - d[0] * t) / flat, py - d[1] * t, (pz - d[2] * t) / thin) - (ra + (rb - ra) * t)) * Math.min(1, flat * 1.6, thin * 1.6);
    }, hold, m, Math.sqrt(len) / 2 + Math.max(ra, rb) * Math.max(1, flat, thin), Math.max(ra, rb) * 0.45, false);
    return this;
  }
  /** Several limbs in a row, each on its own bone. */
  chain(holds: readonly Hold[], points: readonly V3[], radii: readonly number[], flat = 1): this {
    holds.forEach((h, i) => { this.limb(h, points[i]!, points[i + 1]!, radii[i]!, radii[i + 1]!, flat); });
    return this;
  }

  /** A smooth curve through all points, such as a tail or a horn: each stretch on its own bone, or all of it on one. */
  curve(holds: readonly number[] | number, points: readonly V3[], radii: readonly number[], fine = 4): this {
    const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))]!, spot = (i: number, t: number) => at(i).map((p, a) => { const [o, q, r] = [at(i - 1)[a]!, at(i + 1)[a]!, at(i + 2)[a]!]; return 0.5 * (2 * p + (q - o) * t + (2 * o - 5 * p + 4 * q - r) * t * t + (3 * p - o - 3 * q + r) * t ** 3); }) as V3;
    for (let i = 0; i < points.length - 1; i++) for (let j = 0; j < fine; j++) { const [t0, t1] = [j / fine, (j + 1) / fine], r = (t: number) => radii[i]! + (radii[i + 1]! - radii[i]!) * t; this.limb(typeof holds === 'number' ? holds : holds[i]!, spot(i, t0), j === fine - 1 ? at(i + 1) : spot(i, t1), r(t0), r(t1)); }
    return this;
  }

  private at(list: readonly Lump[], x: number, y: number, z: number): number {
    let d = 1e3;
    for (const l of list) { const f = l.f(x, y, z); d = l.cut ? -smooth(-d, f, l.k) : smooth(d, f, l.k); }
    return d;
  }

  /** The surface, in cells of `cell` metres. Nothing is below the ground. */
  skin(cell: number): Skin {
    const { lumps } = this, lo = [0, 1, 2].map((a) => Math.min(...lumps.map((l) => l.c[a]! - l.r)) - cell * 3) as V3, hi = [0, 1, 2].map((a) => Math.max(...lumps.map((l) => l.c[a]! + l.r)) + cell * 3) as V3; lo[1] = Math.max(lo[1], -cell * 2);
    const B = 8, n = [0, 1, 2].map((a) => Math.ceil((hi[a]! - lo[a]!) / cell / B) * B + 1) as V3, [nx, ny, nz] = n, field = new Float32Array(nx * ny * nz).fill(1), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i, near: Lump[][] = [], reach = cell * B * 0.87;
    // Only the blocks the surface runs through are looked at closely, and there only the lumps that are near.
    for (let bk = 0; bk < nz - 1; bk += B) for (let bj = 0; bj < ny - 1; bj += B) for (let bi = 0; bi < nx - 1; bi += B) {
      const c: V3 = [lo[0] + (bi + B / 2) * cell, lo[1] + (bj + B / 2) * cell, lo[2] + (bk + B / 2) * cell], list = lumps.filter((l) => Math.hypot(c[0] - l.c[0], c[1] - l.c[1], c[2] - l.c[2]) < l.r + reach + l.k + cell * 2), mid = list.some((l) => !l.cut) ? this.at(list, ...c) : 1;
      near.push(list);
      for (let k = bk; k <= bk + B; k++) for (let j = bj; j <= bj + B; j++) for (let i = bi; i <= bi + B; i++) field[at(i, j, k)] = Math.abs(mid) > reach * 2.2 || !list.length ? Math.sign(mid) : Math.max(this.at(list, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell), -(lo[1] + j * cell));
    }
    const nbx = (nx - 1) / B, nby = (ny - 1) / B, nbz = (nz - 1) / B, around = (x: number, y: number, z: number) => { const f = (v: number, a: 0 | 1 | 2, m: number) => Math.min(m - 1, Math.max(0, Math.floor((v - lo[a]) / cell / B))); return near[(f(z, 2, nbz) * nby + f(y, 1, nby)) * nbx + f(x, 0, nbx)]!; };
    const solid = (x: number, y: number, z: number) => Math.max(this.at(around(x, y, z), x, y, z), -y);
    // One corner in every cell the surface runs through, and a face for every edge it cuts.
    const id = new Int32Array(nx * ny * nz).fill(-1), p: number[] = [], tri: number[] = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const v = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!); if (v.every((f) => f > 0) || v.every((f) => f <= 0)) continue;
      let [x, y, z, s] = [0, 0, 0, 0];
      for (const [a, b] of E) { const [fa, fb] = [v[a]!, v[b]!]; if (fa > 0 === fb > 0) continue; const t = fa / (fa - fb); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; s++; }
      id[at(i, j, k)] = p.length / 3; p.push(lo[0] + (i + x / s) * cell, lo[1] + (j + y / s) * cell, lo[2] + (k + z / s) * cell);
    }
    const face = (a: number, b: number, c: number, d: number, turn: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (turn) tri.push(a, c, b, a, d, c); else tri.push(a, b, c, a, c, d); };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const f = field[at(i, j, k)]! <= 0;
      if (f !== field[at(i + 1, j, k)]! <= 0) face(id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!, !f);
      if (f !== field[at(i, j + 1, k)]! <= 0) face(id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!, !f);
      if (f !== field[at(i, j, k + 1)]! <= 0) face(id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!, !f);
    }
    // Every corner exactly onto the surface, then all there is to know there.
    const count = p.length / 3, position = new Float32Array(p), normal = new Float32Array(count * 3), shade = new Float32Array(count), tag = new Uint8Array(count), joints = new Uint8Array(count * 4), weights = new Float32Array(count * 4), g = new Vector3(), e = cell * 0.6, size = Math.max(hi[1] - lo[1], 0.05);
    for (let i = 0; i < count; i++) {
      let [x, y, z] = [position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!];
      for (let r = 0; r < 3; r++) {
        g.set(solid(x + e, y, z) - solid(x - e, y, z), solid(x, y + e, z) - solid(x, y - e, z), solid(x, y, z + e) - solid(x, y, z - e)).multiplyScalar(1 / (2 * e));
        if (r < 2) { const d = solid(x, y, z) / Math.max(0.25, g.lengthSq()), m = cell * 0.7, by = Math.min(m, Math.max(-m, d)); x -= g.x * by; y -= g.y * by; z -= g.z * by; }
      }
      g.normalize(); g.toArray(normal, i * 3); position.set([x, y, z], i * 3);
      let dark = 0; for (let s = 1; s <= 5; s++) { const h = size * 0.022 * s; dark += Math.max(0, h - solid(x + g.x * h, y + g.y * h, z + g.z * h)) / (h * 2 ** s); } shade[i] = Math.max(0.25, 1 - dark * 1.15);
      const list = around(x, y, z).filter((l) => !l.cut), far = list.map((l) => l.f(x, y, z)), least = Math.min(...far), share = new Map<number, number>();
      tag[i] = list[far.indexOf(least)]!.tag;
      list.forEach((l, q) => { const w = Math.exp(-(far[q]! - least) / l.soft); if (w < 0.02) return; if (typeof l.hold === 'number') share.set(l.hold, (share.get(l.hold) ?? 0) + w); else { const [a, b, s] = l.hold; share.set(a, (share.get(a) ?? 0) + w * (1 - s)); share.set(b, (share.get(b) ?? 0) + w * s); } });
      const best = [...share].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = best.reduce((a, [, w]) => a + w, 0); best.forEach(([j, w], q) => { joints[i * 4 + q] = j; weights[i * 4 + q] = w / sum; });
    }
    return { position, normal, shade, tag, joints, weights, index: new Uint32Array(tri) };
  }
}
