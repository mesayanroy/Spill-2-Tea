/** Builds shapes out of plain numbers, in a worker or anywhere else. No three.js in here. */
export type Colour = number;
/** How a surface takes the light: roughness, metal, and light of its own. `lamp` shines only after dark, `glow` always, `room` is how much lamplight of a room falls on it. */
export type Finish = { rough?: number; metal?: number; lamp?: number; glow?: number; room?: number; /** Of glass and other clear things. */ alpha?: number };
export type Baked = { position: Float32Array; normal: Int8Array; colour: Uint8Array; surf: Uint8Array; uv: Float32Array; index: Uint32Array };
/** Where a letter lies in the picture of all letters, and how far it moves the pen on, in parts of the letter height. */
export type Glyphs = { faces: Record<string, Record<string, readonly [u: number, v: number, w: number, h: number, wide: number, step: number]>> };

const linear = Array.from({ length: 256 }, (_, i) => { const c = i / 255; return Math.round(255 * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); });
/** Lighter above 1, darker below. */
export const shade = (c: Colour, k: number): Colour => { const f = (s: number) => Math.min(255, Math.max(0, Math.round(((c >> s) & 255) * k))); return (f(16) << 16) | (f(8) << 8) | f(0); };
export const blend = (a: Colour, b: Colour, k: number): Colour => { const f = (s: number) => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k); return (f(16) << 16) | (f(8) << 8) | f(0); };

export class Build {
  private cap = 2048; private capI = 4096;
  private p = new Float32Array(this.cap * 3); private n = new Int8Array(this.cap * 4); private c = new Uint8Array(this.cap * 4); private s = new Uint8Array(this.cap * 4); private t = new Float32Array(this.cap * 2); private i = new Uint32Array(this.capI);
  count = 0; indices = 0;
  /** Where the maker stands and which way he looks: x to his right as he looks out along +z. */
  private ox = 0; private oy = 0; private oz = 0; private cos = 1; private sin = 0;
  private r = 0; private g = 0; private b = 0; private f: Finish = {};
  at(x: number, y: number, z: number, yaw = 0): this { this.ox = x; this.oy = y; this.oz = z; this.cos = Math.cos(yaw); this.sin = Math.sin(yaw); if (Math.abs(this.cos) < 1e-9) this.cos = 0; if (Math.abs(this.sin) < 1e-9) this.sin = 0; return this; }
  /** Runs with the place moved and turned within the present one. */
  within(x: number, y: number, z: number, yaw: number, make: () => void): void {
    const { ox, oy, oz, cos, sin } = this, c = Math.cos(yaw), s = Math.sin(yaw);
    this.ox = ox + x * cos + z * sin; this.oy = oy + y; this.oz = oz - x * sin + z * cos; this.cos = cos * c - sin * s; this.sin = sin * c + cos * s; make();
    this.ox = ox; this.oy = oy; this.oz = oz; this.cos = cos; this.sin = sin;
  }
  paint(c: Colour, f: Finish = {}): this { this.r = linear[(c >> 16) & 255]!; this.g = linear[(c >> 8) & 255]!; this.b = linear[c & 255]!; this.f = f; return this; }
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = -1, v = 0): number {
    if (this.count >= this.cap) { this.cap *= 2; const grow = <T extends Float32Array | Int8Array | Uint8Array>(a: T, k: number): T => { const b = new (a.constructor as new (n: number) => T)(this.cap * k); b.set(a as never); return b; }; this.p = grow(this.p, 3); this.n = grow(this.n, 4); this.c = grow(this.c, 4); this.s = grow(this.s, 4); this.t = grow(this.t, 2); }
    const k = this.count++, { cos, sin, f } = this;
    this.p[k * 3] = this.ox + x * cos + z * sin; this.p[k * 3 + 1] = this.oy + y; this.p[k * 3 + 2] = this.oz - x * sin + z * cos;
    this.n[k * 4] = Math.round((nx * cos + nz * sin) * 127); this.n[k * 4 + 1] = Math.round(ny * 127); this.n[k * 4 + 2] = Math.round((nz * cos - nx * sin) * 127);
    this.c[k * 4] = this.r; this.c[k * 4 + 1] = this.g; this.c[k * 4 + 2] = this.b; this.c[k * 4 + 3] = Math.round((f.alpha ?? f.room ?? 0) * 255);
    this.s[k * 4] = Math.round((f.rough ?? 0.85) * 255); this.s[k * 4 + 1] = Math.round((f.metal ?? 0) * 255); this.s[k * 4 + 2] = Math.round((f.lamp ?? 0) * 255); this.s[k * 4 + 3] = Math.round((f.glow ?? 0) * 255);
    this.t[k * 2] = u; this.t[k * 2 + 1] = v;
    return k;
  }
  tri(a: number, b: number, c: number): void { if (this.indices + 3 > this.capI) { this.capI *= 2; const n = new Uint32Array(this.capI); n.set(this.i); this.i = n; } this.i[this.indices++] = a; this.i[this.indices++] = b; this.i[this.indices++] = c; }
  /** Four corners, counter-clockwise as seen from outside. */
  quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): void {
    const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = d[0]! - a[0]!, vy = d[1]! - a[1]!, vz = d[2]! - a[2]!; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const k = this.vertex(a[0]!, a[1]!, a[2]!, nx, ny, nz); this.vertex(b[0]!, b[1]!, b[2]!, nx, ny, nz); this.vertex(c[0]!, c[1]!, c[2]!, nx, ny, nz); this.vertex(d[0]!, d[1]!, d[2]!, nx, ny, nz); this.tri(k, k + 1, k + 2); this.tri(k, k + 2, k + 3);
  }
  /** Upright box between two corners. `skip` leaves faces out: d down, u up, n -z, s +z, w -x, e +x. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skip = 'd'): void {
    if (x1 < x0) [x0, x1] = [x1, x0]; if (z1 < z0) [z0, z1] = [z1, z0];
    if (!skip.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('u')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('d')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  }
  /** Middle of the base and size, with all six sides and edges softened by `r`. */
  soft(x: number, y: number, z: number, w: number, h: number, d: number, r = 0.02): void {
    r = Math.min(r, w / 2.2, h / 2.2, d / 2.2); const X = w / 2, Z = d / 2, s = [-1, 1] as const, q = Math.SQRT1_2;
    const y0 = y, y1 = y + h; this.quad([x - X + r, y1, z + Z - r], [x + X - r, y1, z + Z - r], [x + X - r, y1, z - Z + r], [x - X + r, y1, z - Z + r]); this.quad([x - X + r, y0, z - Z + r], [x + X - r, y0, z - Z + r], [x + X - r, y0, z + Z - r], [x - X + r, y0, z + Z - r]);
    for (const a of s) {
      const side = (p: [number, number, number, number][], n: [number, number, number]) => { const k = p.map((v) => this.vertex(x + v[0], v[1], z + v[2], ...n)); const flip = a < 0; this.tri(k[0]!, k[flip ? 2 : 1]!, k[flip ? 1 : 2]!); this.tri(k[0]!, k[flip ? 3 : 2]!, k[flip ? 2 : 3]!); };
      side([[-X + r, y0 + r, a * Z, 0], [X - r, y0 + r, a * Z, 0], [X - r, y1 - r, a * Z, 0], [-X + r, y1 - r, a * Z, 0]], [0, 0, a]); side([[a * X, y0 + r, Z - r, 0], [a * X, y0 + r, -Z + r, 0], [a * X, y1 - r, -Z + r, 0], [a * X, y1 - r, Z - r, 0]], [a, 0, 0]);
      side([[-X + r, y1 - r, a * Z, 0], [X - r, y1 - r, a * Z, 0], [X - r, y1, a * (Z - r), 0], [-X + r, y1, a * (Z - r), 0]], [0, q, a * q]); side([[a * X, y1 - r, Z - r, 0], [a * X, y1 - r, -Z + r, 0], [a * (X - r), y1, -Z + r, 0], [a * (X - r), y1, Z - r, 0]], [a * q, q, 0]);
      for (const c of s) { const k = [[a * X, y0 + r, c * (Z - r)], [a * (X - r), y0 + r, c * Z], [a * (X - r), y1 - r, c * Z], [a * X, y1 - r, c * (Z - r)]].map((v) => this.vertex(x + v[0]!, v[1]!, z + v[2]!, a * q, 0, c * q)), flip = a * c > 0; this.tri(k[0]!, k[flip ? 2 : 1]!, k[flip ? 1 : 2]!); this.tri(k[0]!, k[flip ? 3 : 2]!, k[flip ? 2 : 3]!); }
    }
  }
  /** Something turned on a lathe: [radius, height] from bottom to top, around a point. `share` of the whole round. */
  turned(x: number, y: number, z: number, profile: readonly (readonly [number, number])[], sides = 12, share = 1, from = 0): void {
    const n = Math.max(3, Math.round(sides * share)), closed = share >= 1;
    for (let k = 0; k < profile.length - 1; k++) {
      const [r0, y0] = profile[k]!, [r1, y1] = profile[k + 1]!, dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy); if (l < 1e-5) continue;
      const ny = -dr / l, nr = dy / l, first = this.count;
      for (let q = 0; q <= n; q++) { const a = from + (q / n) * share * Math.PI * 2, c = Math.sin(a), s = Math.cos(a); this.vertex(x + c * r0, y + y0, z + s * r0, c * nr, ny, s * nr); this.vertex(x + c * r1, y + y1, z + s * r1, c * nr, ny, s * nr); }
      for (let q = 0; q < n; q++) { const a = first + q * 2; if (r0 > 1e-4) this.tri(a, a + 2, a + 3); if (r1 > 1e-4) this.tri(a, a + 3, a + 1); }
    } void closed;
  }
  /** A round bar with a lid. */
  rod(x: number, y: number, z: number, r: number, h: number, sides = 8, r2 = r): void { this.turned(x, y, z, [[r, 0], [r2, h], [0, h]], sides); }
  ball(x: number, y: number, z: number, r: number, sides = 14, flat = 1): void {
    const n = Math.max(3, Math.round(sides / 2)), first = this.count, W = sides + 1;
    for (let k = 0; k <= n; k++) { const a = -Math.PI / 2 + (k / n) * Math.PI, c = k % n ? Math.cos(a) : 0, h = Math.sin(a), l = Math.hypot(c * flat, h) || 1; for (let q = 0; q <= sides; q++) { const b = (q / sides) * Math.PI * 2, u = Math.sin(b), v = Math.cos(b); this.vertex(x + u * c * r, y + h * r * flat, z + v * c * r, (u * c * flat) / l, h / l, (v * c * flat) / l); } }
    for (let k = 0; k < n; k++) for (let q = 0; q < sides; q++) { const i = first + k * W + q; if (k) this.tri(i, i + 1, i + W + 1); if (k < n - 1) this.tri(i, i + W + 1, i + W); }
  }
  /** A bar from one point to another. */
  bar(a: readonly number[], b: readonly number[], r: number, sides = 5): void {
    const d = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!], l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1, w = d.map((v) => v / l), up = Math.abs(w[1]!) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [w[1]! * up[2]! - w[2]! * up[1]!, w[2]! * up[0]! - w[0]! * up[2]!, w[0]! * up[1]! - w[1]! * up[0]!], m = Math.hypot(u[0]!, u[1]!, u[2]!), p = u.map((v) => v / m), q = [w[1]! * p[2]! - w[2]! * p[1]!, w[2]! * p[0]! - w[0]! * p[2]!, w[0]! * p[1]! - w[1]! * p[0]!], first = this.count;
    for (let k = 0; k <= sides; k++) { const t = (k / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = [0, 1, 2].map((j) => p[j]! * c + q[j]! * s); for (const e of [a, b]) this.vertex(e[0]! + n[0]! * r, e[1]! + n[1]! * r, e[2]! + n[2]! * r, n[0]!, n[1]!, n[2]!); }
    for (let k = 0; k < sides; k++) { const t = first + k * 2; this.tri(t, t + 2, t + 3); this.tri(t, t + 3, t + 1); }
  }
  /** A flat outline (x, y), counter-clockwise from the front, pushed back by `deep`. Only for shapes that bulge outwards everywhere. */
  plate(outline: readonly (readonly [number, number])[], z: number, deep: number, back = false): void {
    const n = outline.length, first = this.count; for (const [x, y] of outline) this.vertex(x, y, z, 0, 0, 1); for (let k = 1; k < n - 1; k++) this.tri(first, first + k, first + k + 1);
    if (back) { const f = this.count; for (const [x, y] of outline) this.vertex(x, y, z - deep, 0, 0, -1); for (let k = 1; k < n - 1; k++) this.tri(f, f + k + 1, f + k); }
    if (deep > 0) for (let k = 0; k < n; k++) { const a = outline[k]!, b = outline[(k + 1) % n]!; this.quad([a[0], a[1], z - deep], [b[0], b[1], z - deep], [b[0], b[1], z], [a[0], a[1], z]); }
  }
  /** Four slopes that meet in a ridge along the longer side. */
  hip(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number): void {
    const w = x1 - x0, d = z1 - z0, s = Math.min(w, d) / 2, a = w > d ? [x0 + s, y1, (z0 + z1) / 2] : [(x0 + x1) / 2, y1, z0 + s], b = w > d ? [x1 - s, y1, (z0 + z1) / 2] : [(x0 + x1) / 2, y1, z1 - s], A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y0, z1], D = [x0, y0, z1];
    if (w > d) { this.quad(D, C, b, a); this.quad(B, A, a, b); this.quad(C, B, b, b); this.quad(A, D, a, a); } else { this.quad(C, B, a, b); this.quad(A, D, b, a); this.quad(D, C, b, b); this.quad(B, A, a, a); }
  }
  /** Writing, centred on (x, y) and facing +z. Returns how wide it is. Draw it into the clear layer. */
  text(g: Glyphs, face: string, words: string, x: number, y: number, z: number, high: number, most = Infinity): number {
    const set = g.faces[face]!; let wide = 0; for (const ch of words) wide += (set[ch] ?? set['?']!)[5];
    const h = Math.min(high, most / Math.max(0.1, wide)); let pen = x - (wide * h) / 2;
    for (const ch of words) { const [u, v, w, hh, gw, step] = set[ch] ?? set['?']!; if (ch !== ' ') { const px = pen - ((gw - step) * h) / 2, w0 = gw * h, k = this.vertex(px, y - h * 0.62, z, 0, 0, 1, u, v + hh); this.vertex(px + w0, y - h * 0.62, z, 0, 0, 1, u + w, v + hh); this.vertex(px + w0, y + h * 0.62, z, 0, 0, 1, u + w, v); this.vertex(px, y + h * 0.62, z, 0, 0, 1, u, v); this.tri(k, k + 1, k + 2); this.tri(k, k + 2, k + 3); } pen += step * h; }
    return wide * h;
  }
  bake(): Baked { return { position: this.p.slice(0, this.count * 3), normal: this.n.slice(0, this.count * 4), colour: this.c.slice(0, this.count * 4), surf: this.s.slice(0, this.count * 4), uv: this.t.slice(0, this.count * 2), index: this.i.slice(0, this.indices) }; }
}
export const buffers = (b: Baked): ArrayBuffer[] => [b.position.buffer, b.normal.buffer, b.colour.buffer, b.surf.buffer, b.uv.buffer, b.index.buffer] as ArrayBuffer[];
