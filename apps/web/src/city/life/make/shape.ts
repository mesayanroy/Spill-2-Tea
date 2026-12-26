import * as THREE from 'three';
import { WORDS, WORDS_SIZE, type Word } from '../words';

export type V3 = readonly [number, number, number];
/** What lights up, see `vehicles.ts`. */
export const GLOW = { none: 0, head: 1, tail: 2, window: 3, sign: 4, room: 5, beaconA: 6, beaconB: 7, board: 8, left: 9, right: 10, strobe: 11, flash: 12, green: 13, red: 14, lamp: 15 } as const;
/** Parts that move by themselves. 1 to 6 are wheels, 9 to 12 are the four digits of the number plate. */
export const PART = { still: 0, wheel: 1, bars: 7, fan: 8, digit: 9 } as const;
/** `paint` is how much of the vehicle's own colour it takes. */
export type Look = { c: string; paint?: number; rough?: number; metal?: number; glow?: number; glass?: boolean };
/** Set while a cabin is baked: then the plain insides are left out, `cabins.ts` puts better ones there. */
export const baking = { cabin: false };
type Tri = { p: [number, number, number]; uv: [number, number, number, number, number, number]; look: number; part: number; group: number; airy: boolean };
export type Baked = { position: Float32Array; normal: Float32Array; tint: Uint8Array; surf: Uint8Array; uv: Float32Array; index: Uint32Array };
type GridOptions = { group?: number; from?: V3; flip?: boolean; word?: Word; /** Turns the writing upside down or to the side. */ spin?: 0 | 1 | 2 | 3; /** Writes from the other end, for the second side of a pair. */ backwards?: boolean };

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
export const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const ease = (v: number, a: number, b: number): number => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

/** A smooth curve through points, which never overshoots them. */
export function curve(points: readonly (readonly [number, number])[]): (x: number) => number {
  const n = points.length, x = points.map((p) => p[0]), y = points.map((p) => p[1]);
  if (n === 1) return () => y[0]!;
  const d = Array.from({ length: n - 1 }, (_, i) => (y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]!));
  const m = x.map((_, i) => (i === 0 ? d[0]! : i === n - 1 ? d[n - 2]! : d[i - 1]! * d[i]! <= 0 ? 0 : (2 * d[i - 1]! * d[i]!) / (d[i - 1]! + d[i]!)));
  return (v) => {
    if (v <= x[0]!) return y[0]!;
    if (v >= x[n - 1]!) return y[n - 1]!;
    let i = 0; while (v > x[i + 1]!) i++;
    const h = x[i + 1]! - x[i]!, t = (v - x[i]!) / h, t2 = t * t, t3 = t2 * t;
    return y[i]! * (2 * t3 - 3 * t2 + 1) + m[i]! * h * (t3 - 2 * t2 + t) + y[i + 1]! * (3 * t2 - 2 * t3) + m[i + 1]! * h * (t3 - t2);
  };
}

/** Collects triangles. Faces of one group that share a corner are shaded as one smooth skin. */
export class Shape {
  private points: V3[] = [];
  private tris: Tri[] = [];
  private looks: Look[] = [];
  private known = new Map<string, number>();
  private group = 1;
  private frame: THREE.Matrix4 | null = null;
  private mirrored = false;
  private part = 0;
  private thin = false;
  readonly gaps: { side: [number, number, number, number][]; top: [number, number, number, number][]; front: [number, number, number, number][]; rear: [number, number, number, number][] } = { side: [], top: [], front: [], rear: [] };

  /** True while the right-hand side of a pair is being made. */
  get right(): boolean { return this.mirrored; }
  newGroup(): number { return this.group++; }
  /** Does it on both sides, with the seam at x = 0 closed. */
  both(make: () => void) { const g = this.group, was = this.mirrored; make(); const end = this.group; this.group = g; this.mirrored = !was; make(); this.mirrored = was; this.group = Math.max(end, this.group); }
  /** Runs with everything moved and turned: first about x, then y, then z of the vehicle. */
  at(move: V3, turn: V3, make: () => void) {
    const was = this.frame, m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(turn[0], turn[1], turn[2], 'ZYX')).setPosition(move[0], move[1], move[2]);
    this.frame = was ? was.clone().multiply(m) : m; make(); this.frame = was;
  }
  as(part: number, make: () => void) { const was = this.part; this.part = part; make(); this.part = was; }
  /** Small things that throw no shade on what is behind them. */
  airy(make: () => void) { const was = this.thin; this.thin = true; make(); this.thin = was; }
  private lookId(l: Look): number { const k = JSON.stringify(l); let i = this.known.get(k); if (i === undefined) { i = this.looks.length; this.looks.push(l); this.known.set(k, i); } return i; }
  private point(p: V3): number {
    let q = p;
    if (this.frame) { const e = this.frame.elements; q = [e[0]! * p[0] + e[4]! * p[1] + e[8]! * p[2] + e[12]!, e[1]! * p[0] + e[5]! * p[1] + e[9]! * p[2] + e[13]!, e[2]! * p[0] + e[6]! * p[1] + e[10]! * p[2] + e[14]!]; }
    this.points.push(this.mirrored ? [-q[0], q[1], q[2]] : q);
    return this.points.length - 1;
  }
  tri(a: V3, b: V3, c: V3, look: Look, group = this.newGroup(), uv: Tri['uv'] = [0, 0, 0, 0, 0, 0]) {
    const p: Tri['p'] = this.mirrored ? [this.point(a), this.point(c), this.point(b)] : [this.point(a), this.point(b), this.point(c)];
    this.tris.push({ p, uv: this.mirrored ? [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]] : uv, look: this.lookId(look), part: this.part, group, airy: this.thin });
  }
  quad(a: V3, b: V3, c: V3, d: V3, look: Look, o: GridOptions = {}) { const g = [a, b, d, c]; this.grid(1, 1, (i, j) => g[j * 2 + i]!, look, { from: undefined, ...o }); }
  /** A sheet of nu by nv cells. A look of null leaves a hole. With `from` it faces away from that point, otherwise u, v and the front follow the right hand. */
  grid(nu: number, nv: number, at: (i: number, j: number) => V3, look: Look | ((i: number, j: number) => Look | null), o: GridOptions = {}): V3[][] {
    const group = o.group ?? this.newGroup(), P = Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => at(i, j)));
    let flip = o.flip ?? false;
    if (o.from) {
      let s = 0;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = P[i]![j]!, n = cross(sub(P[i + 1]![j]!, a), sub(P[i]![j + 1]!, a)), m = cross(sub(P[i]![j + 1]!, P[i + 1]![j + 1]!), sub(P[i + 1]![j]!, P[i + 1]![j + 1]!)); s += dot(add(n, m), sub(a, o.from)); }
      if (s < 0) flip = !flip;
    }
    const r = o.word ? WORDS[o.word] : null, spin = o.spin ?? 0;
    const uv = (i: number, j: number): [number, number] => {
      if (!r) return [0, 0];
      let u = o.backwards ? 1 - i / nu : i / nu, v = 1 - j / nv;
      for (let k = 0; k < spin; k++) [u, v] = [v, 1 - u];
      return [(r[0] + 0.5 + u * (r[2] - 1)) / WORDS_SIZE, (r[1] + 0.5 + v * (r[3] - 1)) / WORDS_SIZE];
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const l = typeof look === 'function' ? look(i, j) : look;
      if (!l) continue;
      const q: [V3, [number, number]][] = [[P[i]![j]!, uv(i, j)], [P[i + 1]![j]!, uv(i + 1, j)], [P[i + 1]![j + 1]!, uv(i + 1, j + 1)], [P[i]![j + 1]!, uv(i, j + 1)]];
      if (flip) q.reverse();
      const short = Math.hypot(...sub(q[0]![0], q[2]![0])) <= Math.hypot(...sub(q[1]![0], q[3]![0])) + 1e-6;
      for (const [a, b, c] of short ? [[0, 1, 2], [0, 2, 3]] as const : [[1, 2, 3], [1, 3, 0]] as const) this.tri(q[a]![0], q[b]![0], q[c]![0], l, group, [...q[a]![1], ...q[b]![1], ...q[c]![1]]);
    }
    return P;
  }
  /** A box around `p`, its middle, with its edges cut off. Without `r` they stay sharp. */
  box(w: number, h: number, d: number, p: V3, look: Look, r = 0, skip = '') {
    const [x, y, z] = [w / 2, h / 2, d / 2], c = Math.min(r, x * 0.98, y * 0.98, z * 0.98), g = this.newGroup(), P = (a: number, b: number, e: number): V3 => [p[0] + a, p[1] + b, p[2] + e];
    const face = (name: string, a: V3, b: V3, e: V3, f: V3) => { if (skip.includes(name)) return; const G = r ? g : this.newGroup(); this.tri(a, b, e, look, G); this.tri(a, e, f, look, G); };
    const [X, Y, Z] = [x - c, y - c, z - c];
    face('L', P(x, -Y, Z), P(x, -Y, -Z), P(x, Y, -Z), P(x, Y, Z)); face('R', P(-x, -Y, -Z), P(-x, -Y, Z), P(-x, Y, Z), P(-x, Y, -Z));
    face('T', P(-X, y, Z), P(X, y, Z), P(X, y, -Z), P(-X, y, -Z)); face('B', P(-X, -y, -Z), P(X, -y, -Z), P(X, -y, Z), P(-X, -y, Z));
    face('F', P(-X, -Y, z), P(X, -Y, z), P(X, Y, z), P(-X, Y, z)); face('K', P(X, -Y, -z), P(-X, -Y, -z), P(-X, Y, -z), P(X, Y, -z));
    if (!r) return;
    const q = (a: V3, b: V3, e: V3, f: V3) => { this.tri(a, b, e, look, g); this.tri(a, e, f, look, g); }, B = skip.includes('B');
    for (const s of [1, -1]) for (const t of [1, -1]) {
      if (t > 0 || !B) { // along x and along z, at the top or the bottom
        const a = [P(-X, t * y, s * Z), P(X, t * y, s * Z), P(X, t * Y, s * z), P(-X, t * Y, s * z)] as const; if (s * t > 0) q(a[3], a[2], a[1], a[0]); else q(a[0], a[1], a[2], a[3]);
        const b = [P(s * X, t * y, -Z), P(s * X, t * y, Z), P(s * x, t * Y, Z), P(s * x, t * Y, -Z)] as const; if (s * t > 0) q(b[0], b[1], b[2], b[3]); else q(b[3], b[2], b[1], b[0]);
      }
      const e = [P(s * X, -Y, t * z), P(s * X, Y, t * z), P(s * x, Y, t * Z), P(s * x, -Y, t * Z)] as const; if (s * t > 0) q(e[3], e[2], e[1], e[0]); else q(e[0], e[1], e[2], e[3]);
      for (const v of [1, -1]) if (v > 0 || !B) { const f = [P(s * X, v * y, t * Z), P(s * x, v * Y, t * Z), P(s * X, v * Y, t * z)] as const; if (s * t * v > 0) this.tri(f[0], f[2], f[1], look, g); else this.tri(f[0], f[1], f[2], look, g); }
    }
  }
  /** Turned on a lathe around the x axis: [how far out along x, radius]. The front of the sheet is where x grows. */
  turned(profile: readonly (readonly [number, number])[], sides: number, look: Look | ((ring: number) => Look), p: V3 = [0, 0, 0], o: { group?: number; flip?: boolean; from?: number; to?: number } = {}) {
    const a0 = o.from ?? 0, a1 = o.to ?? Math.PI * 2;
    this.grid(sides, profile.length - 1, (i, j) => { const a = a0 + ((a1 - a0) * i) / sides, [x, r] = profile[j]!; return [p[0] + x, p[1] + Math.sin(a) * r, p[2] + Math.cos(a) * r]; }, typeof look === 'function' ? (_, j) => look(j) : look, { flip: o.flip, group: o.group });
  }
  /** A round bar from one point to another. */
  rod(a: V3, b: V3, r: number, look: Look, sides = 8, r2 = r, caps = true) { this.pipe([a, b], (k) => mix(r, r2, k), look, sides, caps); }
  /** A bent bar along points. */
  pipe(path: readonly V3[], radius: number | ((k: number) => number), look: Look, sides = 6, caps = true, flat = 1) {
    const n = path.length - 1, r = typeof radius === 'function' ? radius : () => radius, g = this.newGroup(), rings: V3[][] = [];
    let up: V3 = Math.abs(unit(sub(path[1]!, path[0]!))[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    for (let i = 0; i <= n; i++) {
      const dir = unit(sub(path[Math.min(n, i + 1)]!, path[Math.max(0, i - 1)]!)), side = unit(cross(up, dir)); up = unit(cross(dir, side));
      rings.push(Array.from({ length: sides }, (_, k) => { const a = (k / sides) * Math.PI * 2, q = r(i / n); return add(add(path[i]!, side, Math.cos(a) * q), up, Math.sin(a) * q * flat); }));
    }
    this.grid(n, sides, (i, j) => rings[i]![j % sides]!, look, { group: g, flip: true });
    if (caps) for (const [ring, mid, turn] of [[rings[0]!, path[0]!, true], [rings[n]!, path[n]!, false]] as const) { const c = this.newGroup(); for (let k = 0; k < sides; k++) { const a = ring[k]!, b = ring[(k + 1) % sides]!; this.tri(mid, turn ? b : a, turn ? a : b, look, c); } }
  }
  /** A flat outline with holes, put into the world by `to`. */
  poly(outline: readonly (readonly [number, number])[], to: (a: number, b: number) => V3, look: Look, o: { holes?: (readonly (readonly [number, number])[])[]; group?: number; from?: V3; flip?: boolean } = {}) {
    const v = (l: readonly (readonly [number, number])[]) => l.map(([a, b]) => new THREE.Vector2(a, b)), holes = (o.holes ?? []).map(v), all = [...outline, ...(o.holes ?? []).flat()].map(([a, b]) => to(a, b)), group = o.group ?? this.newGroup();
    const faces = THREE.ShapeUtils.triangulateShape(v(outline), holes);
    let flip = o.flip ?? false;
    if (o.from) { let s = 0; for (const [a, b, c] of faces) { const p = all[a!]!; s += dot(cross(sub(all[b!]!, p), sub(all[c!]!, p)), sub(p, o.from)); } flip = s < 0 !== flip; }
    for (const [a, b, c] of faces) this.tri(all[a!]!, all[flip ? c! : b!]!, all[flip ? b! : c!]!, look, group);
  }
  /** Lines between panels: drawn by the shader, so they stay thin and quiet at every distance. */
  gap(on: 'side' | 'top' | 'front' | 'rear', points: readonly (readonly [number, number])[]) { for (let i = 0; i + 1 < points.length; i++) this.gaps[on].push([...points[i]!, ...points[i + 1]!] as [number, number, number, number]); }

  /** Makes everything that looks like one thing look like another. */
  swap(from: Look, to: Look) { const i = this.known.get(JSON.stringify(from)); if (i !== undefined) this.looks[i] = to; }
  get count(): number { return this.tris.length; }
  /** Triangles by colour, to find where they go. */
  report(): string { const by = new Map<string, number>(); for (const t of this.tris) { const k = this.looks[t.look]!.c + (t.part ? '*' : ''); by.set(k, (by.get(k) ?? 0) + 1); } return `${this.tris.length}: ${[...by].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(', ')}`; }
  /** Everything that throws shade, as plain triangles. */
  solid(): Pick<Baked, 'position' | 'index'> { const list = this.tris.filter((t) => !t.airy && !this.looks[t.look]!.glass); return { position: new Float32Array(this.points.flat()), index: new Uint32Array(list.flatMap((t) => t.p)) }; }
  /** Corners that belong together become one, faces and corners as numbers. `shade` gives how open each corner is to the sky. */
  finish(glass: boolean, shade?: (p: V3, n: V3, look: Look) => number): Baked {
    const where = new Map<string, number>(), spot = this.points.map((p) => { const k = `${Math.round(p[0] * 5000)},${Math.round(p[1] * 5000)},${Math.round(p[2] * 5000)}`; let i = where.get(k); if (i === undefined) { i = where.size; where.set(k, i); } return i; });
    const soft = new Map<string, [number, number, number]>(), list = this.tris.filter((t) => { const [a, b, c] = t.p.map((i) => spot[i]!); return a !== b && b !== c && a !== c; });
    for (const t of list) {
      const P = t.p.map((i) => this.points[i]!), n = cross(sub(P[1]!, P[0]!), sub(P[2]!, P[0]!));
      for (let k = 0; k < 3; k++) {
        const e1 = unit(sub(P[(k + 1) % 3]!, P[k]!)), e2 = unit(sub(P[(k + 2) % 3]!, P[k]!)), w = Math.acos(clamp(dot(e1, e2), -1, 1)), key = `${spot[t.p[k]!]}/${t.group}`, s = soft.get(key) ?? [0, 0, 0];
        s[0] += n[0] * w; s[1] += n[1] * w; s[2] += n[2] * w; soft.set(key, s);
      }
    }
    const out = { position: [] as number[], normal: [] as number[], tint: [] as number[], surf: [] as number[], uv: [] as number[], index: [] as number[] }, made = new Map<string, number>(), colour = new THREE.Color();
    for (const t of list) {
      const look = this.looks[t.look]!;
      if (!!look.glass !== glass) continue;
      for (let k = 0; k < 3; k++) {
        const s = spot[t.p[k]!]!, u = t.uv[k * 2]!, v = t.uv[k * 2 + 1]!, key = `${s}/${t.group}/${t.look}/${t.part}/${u}/${v}`;
        let i = made.get(key);
        if (i === undefined) {
          i = made.size; made.set(key, i);
          const p = this.points[t.p[k]!]!, n = unit(soft.get(`${s}/${t.group}`)!); colour.set(look.c);
          const rgb = colour.clone().convertLinearToSRGB();
          out.position.push(...p); out.normal.push(...n); out.uv.push(u, v);
          out.tint.push(Math.round(rgb.r * 255), Math.round(rgb.g * 255), Math.round(rgb.b * 255), Math.round((look.paint ?? 0) * 255));
          out.surf.push(Math.round((look.rough ?? 0.6) * 255), Math.round((look.metal ?? 0) * 255), Math.round((shade ? shade(p, n, look) : 1) * 255), (look.glow ?? 0) * 16 + t.part);
        }
        out.index.push(i);
      }
    }
    return { position: new Float32Array(out.position), normal: new Float32Array(out.normal), tint: new Uint8Array(out.tint), surf: new Uint8Array(out.surf), uv: new Float32Array(out.uv), index: new Uint32Array(out.index) };
  }
}
