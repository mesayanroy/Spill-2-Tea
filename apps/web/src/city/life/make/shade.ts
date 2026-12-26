import type { Baked, V3 } from './shape';

/** Casts rays at triangles. Only used while baking. */
export class Rays {
  private t: Float32Array; private order: Uint32Array; private nodes: { min: number[]; max: number[]; a: number; b: number; left?: number; right?: number }[] = [];
  constructor(parts: readonly Pick<Baked, 'position' | 'index'>[]) {
    const n = parts.reduce((s, p) => s + p.index.length / 3, 0);
    this.t = new Float32Array(n * 9); this.order = Uint32Array.from({ length: n }, (_, i) => i);
    let k = 0; for (const p of parts) for (const i of p.index) { this.t[k++] = p.position[i * 3]!; this.t[k++] = p.position[i * 3 + 1]!; this.t[k++] = p.position[i * 3 + 2]!; }
    this.split(0, n);
  }
  private split(a: number, b: number): number {
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], id = this.nodes.length, node: (typeof this.nodes)[number] = { min, max, a, b };
    this.nodes.push(node);
    for (let i = a; i < b; i++) for (let c = 0; c < 9; c++) { const v = this.t[this.order[i]! * 9 + c]!, x = c % 3; if (v < min[x]!) min[x] = v; if (v > max[x]!) max[x] = v; }
    if (b - a <= 4) return id;
    const size = max.map((v, i) => v - min[i]!), ax = size.indexOf(Math.max(...size)), mid = (a + b) >> 1, key = (i: number) => this.t[i * 9 + ax]! + this.t[i * 9 + 3 + ax]! + this.t[i * 9 + 6 + ax]!;
    this.order.subarray(a, b).sort((p, q) => key(p) - key(q));
    node.left = this.split(a, mid); node.right = this.split(mid, b);
    return id;
  }
  /** How far a ray gets, at most `far`. */
  cast(o: V3, d: V3, far: number): number {
    const inv = [1 / (d[0] || 1e-9), 1 / (d[1] || 1e-9), 1 / (d[2] || 1e-9)], stack = [0]; let best = far;
    while (stack.length) {
      const n = this.nodes[stack.pop()!]!; let t0 = 0, t1 = best;
      for (let i = 0; i < 3; i++) { const a = (n.min[i]! - o[i]!) * inv[i]!, b = (n.max[i]! - o[i]!) * inv[i]!; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
      if (t0 > t1) continue;
      if (n.left !== undefined) { stack.push(n.left, n.right!); continue; }
      for (let i = n.a; i < n.b; i++) {
        const k = this.order[i]! * 9, t = this.t, ax = t[k]!, ay = t[k + 1]!, az = t[k + 2]!, e1x = t[k + 3]! - ax, e1y = t[k + 4]! - ay, e1z = t[k + 5]! - az, e2x = t[k + 6]! - ax, e2y = t[k + 7]! - ay, e2z = t[k + 8]! - az;
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const f = 1 / det, sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = f * (sx * px + sy * py + sz * pz);
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (d[0] * qx + d[1] * qy + d[2] * qz);
        if (v < 0 || u + v > 1) continue;
        const dist = f * (e2x * qx + e2y * qy + e2z * qz);
        if (dist > 1e-4 && dist < best) best = dist;
      }
    }
    return best;
  }
}

/** Directions spread over the half sphere above +y, denser towards the top. */
const DIRS = Array.from({ length: 56 }, (_, i): V3 => { const u = (i + 0.5) / 56, a = i * 2.399963, r = Math.sqrt(u); return [r * Math.cos(a), Math.sqrt(1 - u), r * Math.sin(a)]; });
/** How much of the sky and of a sunny street a corner sees, 0 to 1. Things within `near` metres count, further ones less. */
export function openness(rays: Rays, p: V3, n: V3, near: number, foot: readonly [number, number]): number {
  const t: V3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u0 = [t[1] * n[2] - t[2] * n[1], t[2] * n[0] - t[0] * n[2], t[0] * n[1] - t[1] * n[0]] as const, l = Math.hypot(...u0), u: V3 = [u0[0] / l, u0[1] / l, u0[2] / l], w: V3 = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
  const o: V3 = [p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012]; let s = 0;
  for (const q of DIRS) {
    const d: V3 = [u[0] * q[0] + n[0] * q[1] + w[0] * q[2], u[1] * q[0] + n[1] * q[1] + w[1] * q[2], u[2] * q[0] + n[2] * q[1] + w[2] * q[2]], ground = d[1] < -0.01 ? o[1] / -d[1] : Infinity, hit = rays.cast(o, d, Math.min(near, ground));
    if (hit < Math.min(near, ground) - 1e-5) s += 0.55 * (hit / near) ** 2;
    else if (ground < near) { const x = Math.abs(o[0] + d[0] * ground) - foot[0], z = Math.abs(o[2] + d[2] * ground) - foot[1], out = Math.max(x, z); s += out > 0.5 ? 0.95 : out > 0 ? 0.35 + 1.2 * out : 0.12; }
    else s += 1;
  }
  return s / DIRS.length;
}
