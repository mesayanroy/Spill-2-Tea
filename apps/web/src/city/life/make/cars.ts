import { add, baking, clamp, cross, curve, ease, GLOW, mix, mix3, PART, Shape, sub, unit, type Look, type V3 } from './shape';
import { ALLOY, CEILING, CHROME, DARK, GLASS, GLOSS, HEAD, LEFT, LENS, LINING, PAINT, PANE, PLASTIC, REVERSE, RIGHT, RUBBER, SEAT, SHIRT, SKIN, STEEL, TAIL, TYRE, WORDING } from './stuff';

type Pts = readonly (readonly [number, number])[];
/** 0 from close by, 1 across the street, 2 far away. */
export type Detail = 0 | 1 | 2;
export type Car = {
  L: number; W: number; wb: number; /** Nose to front axle. */ front: number;
  r: number; tyre: number; /** Radius of the wheel arch. */ arch: number;
  /** Lower edge of nose, sides and tail. */ low: readonly [number, number, number];
  /** Seen from above: depth and squareness of the corners at the nose and at the tail. */
  corners: readonly [number, number, number, number];
  /** Share of the full width along z. */ half: Pts;
  /** Height of the shoulder along z. */ edge: Pts;
  /** How far the skin stands out at each height: sides, nose, tail. */ side: Pts; nose: Pts; tail: Pts;
  /** The rounding of the shoulder: how high, how far in. */ roll: readonly [number, number];
  /** How much bonnet and boot are arched. */ crown: readonly [number, number];
  /** Along z: foot of the windscreen, front of the roof, rear of the roof, foot of the rear window. */ house: readonly [number, number, number, number];
  bow: readonly [number, number, number, number];
  /** Height of the roof along z, half its width at front and rear, its arch. */ roof: Pts; roofHalf: readonly [number, number]; roofCrown: number;
  /** Side windows: front edge below and above, rear edge below and above, along z. */ windows: readonly (readonly [number, number, number, number])[];
  rows?: readonly [number, number];
  wheel: 'alloy' | 'steel' | 'star'; cladding?: boolean; paint?: Look; roofPaint?: Look; pillars?: Look;
  /** Bodies that are one box from the floor to the roof: heights of their seams, windows cut into them, and which colour goes where. */
  /** How far a flat front or back leans away from upright at each height. */
  lean?: Pts; leanBack?: Pts;
  levels?: readonly number[]; panes?: readonly Pane[]; skin?: (z: number, y: number, ahead: number) => Look; lit?: boolean;
};
/** A window in the side (from z0 back to z1), or in nose or tail (half as wide as `x`). `only` puts it on one side. */
export type Pane = { on: 'side' | 'nose' | 'tail'; y0: number; y1: number; z0?: number; z1?: number; x?: number; only?: 'left' | 'right' };

const DEG = Math.PI / 180;
/** The skin of a car body below the windows as one function: `s` runs from the middle of the nose (0) round the corner (1), along the side (2) and round to the middle of the tail (3). */
export class Hull {
  readonly z1: number; readonly z2: number; readonly axles: readonly [number, number];
  private half; private edgeAt; private side; private nose; private tail; private power: readonly [number, number]; private lean; private leanBack; private depth: readonly [number, number];
  constructor(readonly c: Car) {
    this.half = curve(c.half); this.edgeAt = curve(c.edge); this.side = curve(c.side); this.nose = curve(c.nose); this.tail = curve(c.tail); this.lean = curve(c.lean ?? [[0, 0]]); this.leanBack = curve(c.leanBack ?? [[0, 0]]);
    this.depth = [c.corners[0], c.corners[2]]; this.power = [c.corners[1], c.corners[3]];
    this.z1 = c.L / 2 - this.depth[0]; this.z2 = -c.L / 2 + this.depth[1];
    this.axles = [c.L / 2 - c.front, c.L / 2 - c.front - c.wb];
  }
  edge = (z: number) => this.edgeAt(z);
  width = (z: number) => (this.half(z) * this.c.W) / 2;
  /** Where along the skin a point at this z of the side lies. */
  sz = (z: number) => 1 + (this.z1 - z) / (this.z1 - this.z2);
  /** Where along the skin a point this far from the middle lies, at the nose or at the tail. */
  sx = (x: number, end: 0 | 1 = 0) => { const w = this.width(end ? this.z2 : this.z1), a = Math.asin(clamp(x / w) ** (this.power[end] / 2)) / (90 * DEG); return end ? 3 - a : a; };
  plan(s: number): { x: number; z: number; nx: number; nz: number } {
    if (s > 1 && s < 2) { const z = mix(this.z1, this.z2, s - 1), e = 0.02, d = (this.width(z + e) - this.width(z - e)) / (2 * e), l = Math.hypot(1, d); return { x: this.width(z), z, nx: 1 / l, nz: -d / l }; }
    const end = s >= 2 ? 1 : 0, a = (end ? 3 - s : s) * 90 * DEG, n = this.power[end], d = this.depth[end], w = this.width(end ? this.z2 : this.z1), S = Math.sin(a) ** (2 / n), C = Math.max(0, Math.cos(a)) ** (2 / n);
    const nx = S ** (n - 1) / w, nz = C ** (n - 1) / d, l = Math.hypot(nx, nz), sign = end ? -1 : 1;
    return { x: w * S, z: sign > 0 ? this.z1 + d * C : this.z2 - d * C, nx: nx / l, nz: (sign * nz) / l };
  }
  /** Lower edge, with the wheel arches cut in. */
  low(s: number): number {
    const { nz, z } = this.plan(s), [a, b, c] = this.c.low, near = nz > 0 ? a : c, y = mix(mix(b, near, 0.75), near, nz * nz);
    if (s <= 1 || s >= 2) return y;
    for (const za of this.axles) { const d = Math.abs(z - za); if (d <= this.c.arch + 1e-6) return Math.max(y, this.c.r + Math.sqrt(Math.max(0, this.c.arch ** 2 - d * d))); }
    // Behind the rear wheel and before the front one the edge climbs slowly towards bumper height.
    const r = this.axles[1] - this.c.arch, f = this.axles[0] + this.c.arch;
    if (z < r && r > this.z2) return mix(b, c, 0.75 * ease(r - z, 0, r - this.z2)); if (z > f && f < this.z1) return mix(b, a, 0.75 * ease(z - f, 0, this.z1 - f));
    return b;
  }
  /** A point of the skin at height `y`, lifted by `off`. */
  at(s: number, y: number, off = 0): V3 {
    const p = this.plan(s), [rh, ri] = this.c.roll, top = this.edge(p.z), a = clamp((y - (top - rh)) / rh), fx = p.nx * p.nx, fz = p.nz * p.nz;
    let out = off - ri * (1 - Math.sqrt(Math.max(0, 1 - a * a))) + fx * this.side(y) + fz * (p.nz > 0 ? this.nose(y) : this.tail(y));
    if (s > 0.5 && s < 2.5) for (const za of this.axles) out += 0.014 * fx * Math.exp(-(((Math.hypot(p.z - za, y - this.c.r) - this.c.arch) / 0.05) ** 2)) * ease(y, 0.2, 0.4);
    const L = this.c.L / 2, slant = -this.lean(y) * ease(p.z, L - 1.4, L) + this.leanBack(y) * ease(-p.z, L - 1.4, L);
    return [p.x + p.nx * out, y, p.z + p.nz * out + slant];
  }
  /** The skin as it was built, with its flat faces: what lies on it must not dip below them. */
  private mesh: { s: readonly number[]; p: V3[][] } | null = null;
  on(s: number, y: number, off: number): V3 {
    const m = this.mesh; if (!m) return this.at(s, y, off);
    let i = 0; while (i < m.s.length - 2 && m.s[i + 1]! < s) i++;
    const f = clamp((s - m.s[i]!) / (m.s[i + 1]! - m.s[i]!)), A = m.p[i]!, B = m.p[i + 1]!, h = (j: number) => mix(A[j]![1], B[j]![1], f);
    let j = 0; while (j < A.length - 2 && h(j + 1) < y) j++;
    const t = clamp((y - h(j)) / Math.max(1e-6, h(j + 1) - h(j)), -0.5, 1.5), q = mix3(mix3(A[j]!, A[j + 1]!, t), mix3(B[j]!, B[j + 1]!, t), f), n = this.plan(s);
    return [q[0] + n.nx * off, y, q[2] + n.nz * off];
  }
  /** A sheet lying on the skin. */
  patch(k: Shape, s0: number, s1: number, lo: number | ((k: number) => number), hi: number | ((k: number) => number), nu: number | readonly number[], nv: number | readonly number[], off: number, look: Look | ((i: number, j: number) => Look | null), group?: number) {
    const f = (v: number | ((k: number) => number), t: number) => (typeof v === 'number' ? v : v(t)), cuts = (n: number | readonly number[]) => (typeof n === 'number' ? Array.from({ length: n + 1 }, (_, i) => i / n) : n), U = cuts(nu), V = cuts(nv);
    // Where the skin bends, the sheet bends too.
    const extra = (this.mesh?.s ?? []).map((q) => (q - s0) / (s1 - s0)).filter((q) => q > 0.01 && q < 0.99 && U.every((u) => Math.abs(u - q) > 0.02)), all = [...U.map((u, i) => ({ u, i })), ...extra.map((u) => ({ u, i: U.filter((v) => v < u).length - 1 }))].sort((a, b) => a.u - b.u);
    k.grid(all.length - 1, V.length - 1, (i, j) => { const u = all[i]!.u; return this.on(mix(s0, s1, u), mix(f(lo, u), f(hi, u), V[j]!), off); }, typeof look === 'function' ? (i, j) => look(all[i]!.i, j) : look, { from: [0, 0.5, 0], group });
  }
  /** Where the windows stand on the shoulder. */
  topX(z: number): number { return this.width(z) - this.c.roll[1] + this.side(this.edge(z)); }
  /** How far bonnet or boot rise above their edge, `f` of the way out. */
  private arch(f: number, z: number): number { const front = z > 0, c = this.c, near = front ? c.L / 2 - z : z + c.L / 2; return c.crown[front ? 0 : 1] * ease(near, 0.05, front ? 0.6 : 0.45) * (1 - f ** 2.6); }
  lid(x: number, z: number, xe: number): number { return this.edge(z) + this.arch(clamp(Math.abs(x) / Math.max(xe, 1e-3)), z); }

  build(k: Shape, detail: Detail) {
    const c = this.c, paint = c.paint ?? PAINT, [zF, zR] = this.axles, group = k.newGroup(), sill = c.cladding ? PLASTIC : paint;
    const cols: number[] = detail === 2 ? [0, 0.6, 1] : detail ? [0, 0.28, 0.55, 0.78, 1] : [0, 0.14, 0.28, 0.42, 0.57, 0.72, 0.88, 1];
    const n = detail === 2 ? 2 : detail ? 5 : 8, side: number[] = [];
    for (const za of [zF, zR]) { side.push(za + c.arch + 0.012); for (let i = 0; i <= n; i++) side.push(za + c.arch * Math.cos((i / n) * Math.PI)); side.push(za - c.arch - 0.012); }
    const mid = detail ? 1 : 4; for (let i = 1; i < mid; i++) side.push(mix(zF - c.arch - 0.012, zR + c.arch + 0.012, i / mid));
    if (!detail) for (const z of [this.z2 + 0.06]) if (z < zR - c.arch - 0.05) side.push(z);
    const panes = c.panes ?? [], span = (q: Pane): [number, number] => (q.on === 'side' ? [this.sz(q.z0!), this.sz(q.z1!)] : q.on === 'nose' ? [0, this.sx(q.x!)] : [3 - this.sx(q.x!), 3]);
    const marks = [...new Set(panes.flatMap(span).filter((s) => s > 0.001 && s < 2.999))], raw = [...cols, ...side.filter((z) => z < this.z1 - 0.01 && z > this.z2 + 0.01).map(this.sz), ...cols.map((s) => 3 - s)];
    const all = [...marks, ...raw.filter((s) => marks.every((m) => Math.abs(m - s) > (s > 1 && s < 2 ? 0.02 / (this.z1 - this.z2) : 0.03)))].sort((a, b) => a - b);
    const lower = detail === 2 ? [0, 0.55, 1] : detail ? [0, 0.12, 0.45, 1] : [0, 0.05, 0.16, 0.36, 0.64, 1], rolls = detail === 2 ? [90] : detail ? [40, 90] : [28, 58, 90], m = lower.length - 1;
    const levels = c.levels, L = levels?.length ?? 0;
    const y = (s: number, j: number) => {
      if (levels) { const top = this.edge(this.plan(s).z), lo = this.low(s), n = 2; return j === 0 ? lo : j <= n ? mix(lo, Math.max(lo, levels[0]!), j / (n + 1)) : j <= n + L ? Math.max(levels[j - n - 1]!, lo + 0.004 * j) : top - c.roll[0] + c.roll[0] * Math.sin(rolls[j - n - L - 1]! * DEG); }
      const top = this.edge(this.plan(s).z), lo = this.low(s), knee = Math.max(lo + 0.02, top - c.roll[0]); return j <= m ? mix(lo, knee, lower[j]!) : knee + (top - knee) * Math.sin(rolls[j - m - 1]! * DEG);
    };
    const J = (levels ? 2 + L : m) + rolls.length;
    this.mesh = { s: all, p: all.map((s) => Array.from({ length: J + 1 }, (_, j) => this.at(s, y(s, j)))) };
    const ring: V3[] = all.map((s) => this.at(s, y(s, J)));
    k.both(() => {
      const mine = panes.filter((q) => !q.only || (q.only === 'right') === k.right).map((q) => ({ q, s: span(q) }));
      const pane = (i: number, j: number) => { if (!mine.length) return false; const s = (all[i]! + all[i + 1]!) / 2, yy = (y(all[i]!, j) + y(all[i]!, j + 1)) / 2; return mine.some(({ q, s: [a, b] }) => s > a && s < b && yy > q.y0 && yy < q.y1); };
      const skin = (i: number, j: number) => { if (!c.skin) return paint; const s = (all[i]! + all[i + 1]!) / 2, p = this.plan(s); return c.skin(p.z, (y(s, j) + y(s, j + 1)) / 2, p.nz); };
      k.grid(all.length - 1, J, (i, j) => this.at(all[i]!, y(all[i]!, j)), (i, j) => (pane(i, j) ? (detail ? (c.lit ? { ...PANE, glow: GLOW.window } : PANE) : null) : c.cladding && j < 2 && all[i]! >= 0.9 && all[i]! < 2.1 ? sill : skin(i, j)), { group, from: [0, 0.6, 0] });
      if (!detail && mine.length) {
        k.grid(all.length - 1, J, (i, j) => this.at(all[i]!, y(all[i]!, j), -0.006), (i, j) => (pane(i, j) ? GLASS : null), { from: [0, 1.6, 0] });
        k.grid(all.length - 1, J, (i, j) => this.at(all[i]!, y(all[i]!, j), -0.05), (i, j) => (pane(i, j) || j < 1 || j >= J - rolls.length || y(all[i]!, j) < c.levels![0]! - 0.6 ? null : { ...CEILING, glow: c.lit ? GLOW.room : undefined }), { from: [0, 1.6, 0], flip: true });
        for (const { q, s: [a, b] } of mine) {
          const cuts = all.filter((s) => s >= a - 1e-6 && s <= b + 1e-6), nose = q.on === 'nose', order = q.on === 'tail' ? [...cuts].reverse() : cuts, at = (s: number, yy: number) => ({ p: this.on(s, yy, 0.002), corner: q.on === 'side' ? s === cuts[0] || s === cuts[cuts.length - 1] : s === (nose ? cuts[cuts.length - 1] : cuts[0]) });
          seal(k, [...order.map((s) => at(s, q.y0)), ...[...order].reverse().map((s) => at(s, q.y1))], 0.035, 0.09, [0, (q.y0 + q.y1) / 2, 0], q.on !== 'side');
        }
      }
      // The lips turn in, the wheel houses are dark.
      if (detail < 2) k.grid(all.length - 1, 1, (i, j) => { const s = all[i]!, p = this.at(s, y(s, 0)), q = this.plan(s); return j ? add(p, [q.nx * -0.05, 0.004, q.nz * -0.05]) : p; }, c.cladding ? PLASTIC : paint, { from: [0, 3, 0], flip: false });
      for (const za of [zF, zR]) {
        if (Math.abs(za) > c.L / 2) continue;
        const xo = this.width(za) - 0.03, xi = xo - c.tyre - 0.1, h = detail === 2 ? 3 : 8;
        const arc = (i: number): [number, number] => { const a = (i / h) * Math.PI; return [za + (c.arch + 0.004) * Math.cos(a), c.r + (c.arch + 0.004) * Math.sin(a)]; };
        if (detail < 2) k.grid(h, 1, (i, j) => { const [z, yy] = arc(i); return [j ? xi : xo, yy, z]; }, DARK, { from: [xo, c.r, za], flip: true });
        k.poly([[za + c.arch, this.c.low[1]], ...Array.from({ length: h + 1 }, (_, i) => arc(i)), [za - c.arch, this.c.low[1]]], (z, yy) => [xi, yy, z], DARK, { from: [xi - 1, c.r, za] });
      }
      // Bonnet, boot and what lies under the windows' feet: strips from the edge to the middle.
      const across = detail === 2 ? [1, 0] : detail ? [1, 0.55, 0] : [1, 0.88, 0.66, 0.36, 0];
      for (const [from, to] of [[0, c.house[0] - c.bow[0] - 0.03], [1, c.house[3] + c.bow[3] + 0.03]] as const) {
        const rows = (from ? [...ring].reverse() : ring).filter((p) => (from ? p[2] < to - 0.02 : p[2] > to + 0.02)); if (rows.length < 2) continue;
        const x = this.topX(to); rows.push([x, this.edge(to), to]);
        k.grid(rows.length - 1, across.length - 1, (i, j) => { const p = rows[i]!, f = across[j]!; return [p[0] * f, p[1] + this.arch(f, p[2]), p[2]]; }, paint, { group, from: [0, 0, from ? -c.L / 3 : c.L / 3] });
      }
    });
    // Underneath.
    const yb = c.low[1] + 0.03, x = c.W / 2 - 0.12;
    k.quad([-x, yb, c.L / 2 - 0.2], [-x, yb, -c.L / 2 + 0.2], [x, yb, -c.L / 2 + 0.2], [x, yb, c.L / 2 - 0.2], DARK, { from: [0, 3, 0] });
  }

  /** Everything above the shoulder: roof, posts and windows. Returns the glass sheets' looks as holes near by, as dark panes far away. */
  house(k: Shape, detail: Detail) {
    const c = this.c, [cowl, header, back, foot] = c.house, [b0, b1, b2, b3] = c.bow, paint = c.pillars ?? c.paint ?? PAINT, roofPaint = c.roofPaint ?? c.paint ?? PAINT, roofY = curve(c.roof), group = k.newGroup();
    const half = curve([[back, c.roofHalf[1]], [header, c.roofHalf[0]]]), lift = (x: number, z: number) => roofY(z) + c.roofCrown * (1 - clamp(Math.abs(x) / half(z)) ** 2.4);
    const [v0, v1] = c.rows ?? [0.07, 0.9], rows = detail === 2 ? [0, 1] : detail ? [0, v0, v1, 1] : [0, v0, (v0 + v1) / 2, v1, 1], V = rows.length - 1;
    type Col = { b: V3; t: V3; bulge: V3; win: number };
    const cols: Col[] = [], fr = detail === 2 ? [0, 1] : detail ? [0, 0.9, 1] : [0, 0.32, 0.62, 0.92, 1];
    const post = (zb: number, zt: number, win: number) => { cols.push({ b: [this.topX(zb), this.edge(zb), zb], t: [half(zt), roofY(zt), zt], bulge: [0.022, 0, 0], win }); };
    const end = (f: number, front: boolean, win: number) => {
      const zb = front ? cowl - b0 * f * f : foot + b3 * f * f, zt = front ? header - b1 * f * f : back + b2 * f * f, X = this.topX(front ? cowl - b0 : foot + b3), x0 = X * f, x1 = half(zt) * f;
      cols.push({ b: [x0, this.lid(x0, zb, X), zb], t: [x1, lift(x1, zt), zt], bulge: [f > 0.95 ? 0.012 : 0, 0.012, front ? 0.03 : -0.03], win });
    };
    // Column i starts window `win` when it is positive, or solid skin when it is 0.
    fr.forEach((f, i) => { end(f, true, f < fr[fr.length - 2]! || (detail === 2 && !i) ? 1 : 0); });
    c.windows.forEach(([bf, tf, br, tr], i) => { const n = detail ? 1 : Math.max(1, Math.round((bf - br) / 0.42)); for (let m = 0; m < n; m++) post(mix(bf, br, m / n), mix(tf, tr, m / n), 2 + i); post(br, tr, 0); });
    [...fr].reverse().forEach((f, i) => { end(f, false, i && f > 0 ? 9 : detail === 2 && f === 1 ? 9 : 0); });
    const at = (i: number, j: number, inn = 0): V3 => { const q = cols[i]!, v = rows[j]!, u = 4 * v * (1 - v), p = mix3(q.b, q.t, v), n = unit([q.bulge[0] * 40 + (q.win === 1 || q.win === 9 ? 0 : 1), 0.2, q.bulge[2] * 40]); return add([p[0] + q.bulge[0] * u, p[1] + q.bulge[1] * u, p[2] + q.bulge[2] * u], n, -inn); };
    const inWin = (i: number, j: number) => cols[i]!.win > 0 && (detail === 2 || (j >= 1 && j < V - 1)), mid: V3 = [0, c.edge[0]![1], (header + back) / 2];
    k.both(() => {
      k.grid(cols.length - 1, V, (i, j) => at(i, j), (i, j) => (inWin(i, j) ? (detail ? PANE : null) : c.windows.length > 1 && cols[i - 1]?.win && cols[i + 1]?.win && i > fr.length && i < cols.length - fr.length - 2 && j && j < V - 1 ? GLOSS : paint), { group, from: mid });
      if (!detail) k.grid(cols.length - 1, V, (i, j) => at(i, j, 0.006), (i, j) => (inWin(i, j) ? GLASS : null), { from: mid });
      const g = [1, 0.8, 0.45, 0], across = detail === 2 ? [1, 0] : g, tops = cols.map((q) => q.t);
      k.grid(tops.length - 1, across.length - 1, (i, j) => { const p = tops[i]!, x = p[0] * across[j]!; return [x, lift(x, p[2]), p[2]]; }, roofPaint, { group, from: mid });
      if (detail) return;
      // Inside of the roof, the posts and the doors.
      k.grid(tops.length - 1, 2, (i, j) => { const p = tops[i]!, x = p[0] * (1 - j / 2) * 0.97; return [x, lift(x, p[2]) - 0.035, clamp(p[2], back + 0.03, header - 0.03)]; }, CEILING, { from: mid, flip: true });
      k.grid(cols.length - 1, V, (i, j) => at(i, j, 0.03), (i, j) => (inWin(i, j) ? null : LINING), { from: mid, flip: true });
      // Black seals round off the corners of every window.
      const runs: [number, number][] = []; cols.forEach((q, i) => { if (q.win > 0 && cols[i - 1]?.win !== q.win) { let e = i; while (cols[e]?.win === q.win) e++; runs.push([i, e]); } });
      for (const [a, e] of runs) {
        // Windows across the car start at its middle and go out to their one corner, and back.
        const across = a === 0 || e === cols.length - 1, order = Array.from({ length: e - a + 1 }, (_, i) => (e === cols.length - 1 ? e - i : a + i)), far = order[order.length - 1]!, loop: { p: V3; corner: boolean }[] = [];
        const add2 = (i: number, j: number) => { loop.push({ p: at(i, j, 0.003), corner: (j === 1 || j === V - 1) && (i === far || (!across && i === order[0])) }); };
        for (const i of order) add2(i, 1);
        for (let j = 2; j < V - 1; j++) add2(far, j);
        for (const i of [...order].reverse()) add2(i, V - 1);
        if (!across) for (let j = V - 2; j > 1; j--) add2(order[0]!, j);
        seal(k, loop, 0.016, 0.05, mid, across);
      }
    });
  }
}

/** A black band along the edge of a window, inside of it, with round corners. Half windows leave out the side at the middle of the car. */
export function seal(k: Shape, loop: { p: V3; corner: boolean }[], width: number, round: number, from: V3, open = false) {
  const n = loop.length, c = loop.reduce<V3>((s, q) => add(s, q.p, 1 / n), [0, 0, 0]), outer: V3[] = [], inner: V3[] = [];
  const toward = (p: V3, a: V3, b: V3): V3 => { const along = unit(sub(b, a)), to = sub(c, p), d = to[0] * along[0] + to[1] * along[1] + to[2] * along[2]; return unit(add(to, along, -d)); };
  loop.forEach((q, i) => {
    const a = loop[(i + n - 1) % n]!.p, b = loop[(i + 1) % n]!.p;
    if (!q.corner) { const mid = open && Math.abs(q.p[0]) < 1e-4; outer.push(q.p); inner.push(mid ? add(q.p, [0, q.p[1] < c[1] ? width : -width, 0]) : add(q.p, toward(q.p, a, b), width)); return; }
    const d1 = unit(sub(a, q.p)), d2 = unit(sub(b, q.p)), o = add(add(q.p, d1, round + width), d2, round + width), S = 4;
    for (let s = 0; s <= S; s++) { const t = (s / S) * 90 * DEG, e = add(add(o, d2, -round * Math.cos(t)), d1, -round * Math.sin(t)); outer.push(s < S / 2 ? add(q.p, d1, (round + width) * (1 - (2 * s) / S)) : add(q.p, d2, (round + width) * ((2 * s) / S - 1))); inner.push(e); }
  });
  const N = outer.length;
  k.grid(open ? N - 1 : N, 1, (i, j) => (j ? inner : outer)[i % N]!, RUBBER, { from });
}

/** A wheel at its place. `part` is which one it is. */
export function wheel(k: Shape, part: number, x: number, y: number, z: number, r: number, t: number, kind: Car['wheel'] | 'bus', detail: Detail) {
  k.as(part, () => k.at([x, y, z], [0, 0, 0], () => {
    const n = detail === 2 ? 7 : detail ? 10 : 18, rim = r * (kind === 'bus' ? 0.56 : kind === 'steel' ? 0.6 : 0.68);
    if (detail === 2) { k.turned([[t / 2, 0], [t / 2 - 0.01, r], [-t / 2, r]], n, TYRE); return; }
    k.turned(detail ? [[t / 2 - 0.006, rim], [t / 2, r * 0.94], [t / 2 - 0.02, r], [-t / 2, r]] : [[t / 2 - 0.008, rim], [t / 2, r * 0.86], [t / 2 - 0.022, r], [-t / 2 + 0.02, r]], n, TYRE);
    const face = t / 2 - 0.02;
    if (kind === 'steel' || kind === 'bus') {
      const deep = kind === 'bus' ? 0.09 : 0.03;
      k.turned([[face - deep, 0], [face - deep, rim * 0.55], [face - deep * 0.6, rim * 0.72], [face - deep, rim * 0.86], [face + 0.004, rim * 0.96], [t / 2 - 0.008, rim]], n, kind === 'bus' ? STEEL : { ...CHROME, c: '#b9bbb9', rough: 0.3, metal: 0.7 });
      k.turned(kind === 'bus' ? [[face - 0.02, 0], [face - 0.025, rim * 0.22], [face - deep, rim * 0.3]] : [[face + 0.035, 0], [face + 0.028, rim * 0.25], [face + 0.008, rim * 0.46], [face - 0.03, rim * 0.52]], detail ? 8 : 14, kind === 'bus' ? STEEL : CHROME);
      if (kind === 'bus' && !detail) for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; k.box(0.03, 0.03, 0.03, [face - deep + 0.012, Math.sin(a) * rim * 0.42, Math.cos(a) * rim * 0.42], STEEL); }
      return;
    }
    if (detail) { k.turned([[face - 0.02, 0], [face - 0.005, rim * 0.9], [t / 2 - 0.006, rim]], n, (j) => (j === 0 ? { ...ALLOY, c: '#7c8085' } : ALLOY)); return; }
    k.turned([[face - 0.09, 0], [face - 0.09, rim * 0.9], [t / 2 - 0.008, rim]], n, (j) => (j === 0 ? DARK : ALLOY));
    k.turned([[face - 0.075, rim * 0.3], [face - 0.075, rim * 0.72]], 12, { ...STEEL, c: '#55585c' });
    const spokes = kind === 'star' ? 10 : 5;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2 + 0.3, d: V3 = [0, Math.sin(a), Math.cos(a)], q: V3 = [0, Math.cos(a), -Math.sin(a)], w0 = (kind === 'star' ? 0.14 : 0.24) * rim, w1 = (kind === 'star' ? 0.1 : 0.19) * rim;
      const P = (rad: number, w: number, xx: number): V3 => [xx, d[1] * rad + q[1] * w, d[2] * rad + q[2] * w], g = k.newGroup();
      const prof: [number, number, number][] = [[rim * 0.12, w0, face - 0.002], [rim * 0.97, w1, face - 0.004]];
      k.grid(1, 3, (u, v) => { const [rad, w, xx] = prof[u]!; return P(rad, [-w / 2 - 0.006, -w / 2, w / 2, w / 2 + 0.006][v]!, v === 0 || v === 3 ? xx - 0.035 : xx); }, ALLOY, { from: [-1, 0, 0], group: g });
    }
    k.turned([[face + 0.012, 0], [face + 0.008, rim * 0.13], [face - 0.02, rim * 0.19]], 8, { ...ALLOY, c: '#8d9196' });
  }));
}

/** A front seat, or a bench if it is wide. `y` is the top of the cushion, `z` its middle. */
export function seat(k: Shape, w: number, y: number, x: number, z: number, look: Look = SEAT, o: { heads?: readonly number[]; high?: number; lean?: number; deep?: number } = {}) {
  const high = o.high ?? 0.56, deep = o.deep ?? 0.5, lean = o.lean ?? -0.24;
  k.box(w, 0.15, deep, [x, y - 0.075, z], look, 0.05);
  k.at([x, y - 0.02, z - deep / 2 + 0.03], [lean, 0, 0], () => { k.box(w, high, 0.13, [0, high / 2, 0], look, 0.05, 'B'); for (const h of o.heads ?? [0]) { k.box(Math.min(0.26, w * 0.7), 0.17, 0.1, [h, high + 0.11, 0], look, 0.04);  } });
}
/** Hands off: a plain dark person at the wheel, for when nobody can tell. */
export function dummy(k: Shape, x: number, y: number, z: number, detail: Detail) {
  const sides = 6;
  if (detail === 2) { k.box(0.38, 0.6, 0.2, [x, y + 0.3, z - 0.05], SHIRT, 0, 'B'); k.box(0.17, 0.24, 0.19, [x, y + 0.75, z - 0.03], SKIN, 0, 'B'); return; }
  k.pipe([[x, y, z], [x, y + 0.28, z - 0.05], [x, y + 0.5, z - 0.08], [x, y + 0.6, z - 0.06]], (t) => mix(0.17, 0.1, t * t), SHIRT, sides);
  k.pipe([[x, y + 0.6, z - 0.05], [x, y + 0.68, z - 0.03], [x, y + 0.78, z - 0.03], [x, y + 0.86, z - 0.04]], (t) => [0.06, 0.09, 0.1, 0.05][Math.round(t * 3)]!, SKIN, sides);
  k.pipe([[x, y + 0.03, z], [x, y + 0.06, z + 0.4]], 0.13, { ...SHIRT, c: '#23252b' }, 5);
}
/** A steering wheel facing a driver who looks along +z. */
export function helm(k: Shape, x: number, y: number, z: number, r: number, tilt: number, look: Look = PLASTIC) {
  k.at([x, y, z], [tilt, 0, 0], () => {
    const n = 16, ring = Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
    k.pipe(ring, 0.014, look, 5, false); k.box(0.12, 0.09, 0.03, [0, 0, 0.01], look, 0.012); k.box(r * 1.9, 0.035, 0.014, [0, 0, 0.004], look); k.box(0.035, r, 0.014, [0, -r / 2, 0.004], look);
    k.rod([0, 0, 0], [0, -0.02, 0.3], 0.022, look, 6);
  });
}
/** A number plate facing +z, or -z when turned. */
export function plate(k: Shape, p: V3, turn = 0, yellow = false, tilt = 0) {
  k.at(p, [tilt, turn, 0], () => { k.airy(() => {
    k.box(0.5, 0.12, 0.012, [0, 0, 0], yellow ? { c: '#e3b21c', rough: 0.4 } : WORDING, 0, 'K');
    const Z = 0.0075, H = 0.042, word = (x0: number, x1: number, w: 'state' | 'stateYellow') => { k.quad([x0, -H, Z], [x1, -H, Z], [x1, H, Z], [x0, H, Z], WORDING, { word: w }); };
    word(-0.235, -0.045, yellow ? 'stateYellow' : 'state');
    for (let d = 0; d < 4; d++) k.as(PART.digit + d, () => { digit(k, -0.03 + d * 0.065, Z, H, yellow); });
  }); });
}
function digit(k: Shape, x: number, z: number, h: number, yellow: boolean) {
  // One cell of the row of ten: the shader moves it to the right number.
  const cell = 48 / 1024, u0 = 8 / 1024 + 0.001, y0 = (yellow ? 88 : 8) / 1024 + 0.001, y1 = (yellow ? 160 : 80) / 1024 - 0.001, w = 0.06, g = k.newGroup();
  const a: V3 = [x, -h, z], b: V3 = [x + w, -h, z], c: V3 = [x + w, h, z], d: V3 = [x, h, z], u1 = u0 + cell - 0.002;
  k.tri(a, b, c, WORDING, g, [u0, y1, u1, y1, u1, y0]); k.tri(a, c, d, WORDING, g, [u0, y1, u1, y0, u0, y0]);
}
/** A round lamp in a chrome ring, looking along `n`. */
export function roundLamp(k: Shape, p: V3, n: V3, r: number, look: Look, detail: Detail, deep = 0.05, ring: Look = CHROME) {
  const f = unit(n), side = unit(cross([0, 1, 0], f)), up = cross(f, side), N = detail === 2 ? 5 : detail ? 8 : 14, g = k.newGroup();
  const prof: [number, number][] = detail === 2 ? [[r, 0], [0, 0.02]] : [[r * 1.12, -deep], [r * 1.12, 0], [r * 0.94, 0.012]], dome: [number, number][] = [[r * 0.94, 0.008], [r * 0.6, 0.026], [0, 0.034]];
  const P = (i: number, [a, h]: readonly [number, number]): V3 => { const q = (i / N) * Math.PI * 2; return add(add(add(p, side, Math.cos(q) * a), up, Math.sin(q) * a), f, h); };
  k.grid(N, prof.length - 1, (i, j) => P(i, prof[j]!), detail === 2 ? look : ring, { from: add(p, f, -1), group: g });
  if (detail < 2) k.grid(N, 2, (i, j) => P(i, dome[j]!), look, { from: add(p, f, -1) });
}
/** Outside mirror on a door. */
export function mirror(k: Shape, p: V3, look: Look, w = 0.19, h = 0.12) {
  k.box(w, h, 0.09, add(p, [w / 2 + 0.05, 0.05, 0]), look, 0.035); k.box(0.09, 0.03, 0.04, add(p, [0.03, 0.005, 0]), PLASTIC);
  k.quad(add(p, [0.07, 0.01, -0.048]), add(p, [w + 0.03, 0.01, -0.048]), add(p, [w + 0.03, 0.09, -0.048]), add(p, [0.07, 0.09, -0.048]), CHROME, { from: add(p, [0.1, 0.05, 1]) });
}
/** The parts every closed car has: floor, seats, dashboard, wheel. */
export function inside(k: Shape, h: Hull, o: { floor: number; seat: number; frontZ: number; rearZ: number; dash: number; x?: number; helm?: number; look?: Look }) {
  if (baking.cabin) return;
  const c = h.c, w = c.W / 2 - 0.13, top = h.edge(o.dash) - 0.01, [cowl, , , foot] = c.house, x = o.x ?? 0.36, look = o.look ?? SEAT;
  k.quad([-w, o.floor, cowl], [w, o.floor, cowl], [w, o.floor, foot], [-w, o.floor, foot], LINING, { from: [0, 0, 0] });
  k.both(() => {
    k.grid(3, 1, (i, j) => { const z = mix(cowl - c.bow[0] - 0.06, foot + 0.1, i / 3); return [h.width(z) - c.roll[1] - 0.035, j ? h.edge(z) + 0.004 : o.floor, z]; }, LINING, { from: [0, 0.6, (cowl + foot) / 2], flip: true });
    k.grid(6, 1, (i, j) => { const z = mix(cowl - c.bow[0] - 0.02, foot + c.bow[3] + 0.04, i / 6), e = h.topX(z); return [j ? e - 0.03 : e + (i % 6 ? 0.012 : 0), h.edge(z) + 0.003, z]; }, PLASTIC, { from: [0, 0, 0] });
    seat(k, 0.5, o.seat, x, o.frontZ, look);
  });
  seat(k, Math.min(1.3, w * 1.75), o.seat + 0.03, 0, o.rearZ, look, { heads: [-0.38, 0.38] });
  k.quad([-w, h.edge(foot) - 0.03, o.rearZ - 0.2], [w, h.edge(foot) - 0.03, o.rearZ - 0.2], [w, h.edge(foot) - 0.03, foot - 0.1], [-w, h.edge(foot) - 0.03, foot - 0.1], LINING, { from: [0, 0, 0] });
  // Dashboard: a soft edge towards the seats.
  const D: [number, number][] = [[top, cowl - 0.02], [top - 0.005, o.dash + 0.12], [top - 0.05, o.dash + 0.02], [top - 0.2, o.dash], [top - 0.34, o.dash + 0.1], [o.floor, o.dash + 0.2]];
  k.grid(5, 6, (i, j) => { const x = mix(-w, w, j / 6), f = (x / w) ** 2, z = i ? D[i]![1] : D[0]![1] - c.bow[0] * f; return [x, i ? D[i]![0] : Math.min(top, h.lid(x, z, h.topX(z)) - 0.015), z]; }, PLASTIC, { from: [0, top - 0.25, cowl + 0.3] });
  k.box(0.32, 0.11, 0.14, [-x, top + 0.005, o.dash + 0.1], PLASTIC, 0.03); k.box(0.24, 0.13, 0.02, [0, top - 0.09, o.dash + 0.005], GLOSS);
  k.box(0.2, 0.22, 0.75, [0, o.floor + 0.11, o.frontZ + 0.2], PLASTIC, 0.03);
  helm(k, -x, top - 0.02, o.dash - 0.12, 0.185, o.helm ?? 0.42);
}
/** Lamps that wrap round a corner of the nose: dark housing, bright eyes, a light bar and the indicator. */
export function headlamp(k: Shape, h: Hull, s0: number, s1: number, lo: (t: number) => number, hi: (t: number) => number, detail: Detail, eyes: readonly number[] = [0.3, 0.62], blink: Look | null = null) {
  const at = (t: number, v: number, off: number) => h.on(mix(s0, s1, t), mix(lo(t), hi(t), v), off), flash = blink ?? { ...LENS, c: '#8b8078', rough: 0.15, glow: k.right ? RIGHT.glow : LEFT.glow };
  if (detail === 2) { h.patch(k, s0, s1, lo, hi, 1, 1, 0.012, HEAD); return; }
  const bezel = { ...LENS, c: '#3a4045', rough: 0.1, metal: 0.6 };
  h.patch(k, s0, s1, lo, hi, [0, 0.04, 0.2, 0.42, 0.62, 0.8, 0.96, 1], [0, 0.1, 0.8, 0.93, 1], 0.009, (i, j) => (i === 0 || i === 6 || j === 0 || j === 3 ? GLOSS : j === 2 ? HEAD : i === 5 ? flash : bezel));
  for (const t of eyes) {
    const c = at(t, 0.44, 0.014), a = at(t + 0.02, 0.44, 0.014), b = at(t, 0.8, 0.014), size = Math.hypot(...sub(b, c)) * 1.2, u = unit(sub(a, c)), n = unit(cross(u, unit(sub(b, c)))), v = cross(n, u), N = detail ? 6 : 9, g = k.newGroup(), g2 = k.newGroup();
    const P = (i: number, rad: number, z: number): V3 => { const q = (i / N) * Math.PI * 2; return add(add(add(c, u, Math.cos(q) * rad), v, Math.sin(q) * rad), n, z); };
    k.grid(N, 1, (i, j) => P(i, j ? size * 0.74 : size, j ? 0.002 : -0.003), CHROME, { group: g, from: add(c, n, -1) });
    k.grid(N, 1, (i, j) => P(i, j ? 0 : size * 0.74, j ? 0.006 : 0.002), HEAD, { group: g2, from: add(c, n, -1) });
  }
}
/** Red lamps round a corner of the tail: red above, indicator and reversing lamp below. */
export function taillamp(k: Shape, h: Hull, s0: number, s1: number, lo: (t: number) => number, hi: (t: number) => number, detail: Detail) {
  if (detail === 2) { h.patch(k, s0, s1, lo, hi, 1, 1, 0.012, TAIL); return; }
  const dull = { ...TAIL, c: '#5d0c0f', glow: undefined }, flash = k.right ? RIGHT : LEFT;
  h.patch(k, s0, s1, lo, hi, [0, 0.04, 0.27, 0.5, 0.74, 0.96, 1], [0, 0.06, 0.3, 0.38, 0.62, 0.7, 0.94, 1], 0.01, (i, j) => (i === 0 || i === 5 || j === 0 || j === 6 ? GLOSS : j === 1 ? (i < 3 ? flash : REVERSE) : j === 2 || j === 4 ? dull : TAIL));
}
/** A dark mouth with slats or a mesh between them. */
export function grille(k: Shape, h: Hull, x: number, lo: (t: number) => number, hi: (t: number) => number, detail: Detail, bars: number, trim: Look | null = CHROME, bar: Look = PLASTIC) {
  const s1 = h.sx(x), n = detail === 2 ? 1 : detail ? 2 : 5;
  const deep: Look = { c: '#0a0b0c', rough: 0.5 }, cuts = [0, 0.09]; if (detail < 1) for (let i = 1; i <= bars; i++) cuts.push(i / (bars + 1) + 0.02, i / (bars + 1) + 0.08); cuts.push(0.91, 1);
  h.patch(k, 0, s1, lo, hi, detail === 2 ? 1 : [...Array.from({ length: n + 1 }, (_, i) => (0.965 * i) / n), 1], detail === 2 ? 1 : cuts, 0.01, (i, j) => (detail === 2 ? deep : trim && (i === n || j === 0 || j === cuts.length - 2) ? trim : j % 2 ? deep : j && j < cuts.length - 2 ? bar : deep));
}
export const handle = (k: Shape, h: Hull, z: number, y: number, look: Look) => k.airy(() => { const p = h.on(h.sz(z), y, 0); k.box(0.03, 0.026, 0.18, [p[0] + 0.02, y, z], look, 0.01); k.box(0.01, 0.036, 0.11, [p[0] + 0.002, y - 0.012, z], GLOSS, 0); });
export { ease };
