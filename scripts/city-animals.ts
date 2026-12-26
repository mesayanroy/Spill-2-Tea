/**
 * Bakes the animals, which are modelled in code in apps/web/src/city/life/make, into one small file.
 *   pnpm exec tsx scripts/city-animals.ts              all of them
 *   ONLY=dog,cat pnpm exec tsx scripts/city-animals.ts       only these, while working on them
 * How they move is not in it: that is worked out in the browser, by apps/web/src/city/life/gait.ts.
 */
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { mkdir, writeFile } from 'node:fs/promises';
import type { Quad, Wings } from '../apps/web/src/city/life/gait';
import { BEASTS, type Paint } from '../apps/web/src/city/life/make/beasts';
import { BIRDS, type Sheet } from '../apps/web/src/city/life/make/birds';
import type { Skin, V3 } from '../apps/web/src/city/life/make/clay';
import { write, type Stream } from '../apps/web/src/city/life/pack';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const t0 = Date.now(), only = process.env.ONLY?.split(','), OUT = 'apps/web/public/city';
/** What a corner belongs to: the hide or feathers, an eye, a rope, a bell, a folded wing. */
const KIND = { hide: 0, eye: 1, rope: 2, bell: 3, wing: 4 } as const;
type Corner = { p: V3; n: V3; shade: number; paint: readonly [number, number, number, number]; kind: number; hold: [number, number][] };
type Body = { corners: Corner[]; index: number[] };
const streams: (Omit<Stream, 'at' | 'bytes'> & { data: Uint8Array })[] = [], about: Record<string, { min: number[]; size: number; levels: number }> = {};
const body = (): Body => ({ corners: [], index: [] }), unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

function clay(to: Body, s: Skin, paint: Paint, kind: number = KIND.hide): void {
  const base = to.corners.length;
  for (let i = 0; i < s.shade.length; i++) { const p = [...s.position.subarray(i * 3, i * 3 + 3)] as unknown as V3, n = [...s.normal.subarray(i * 3, i * 3 + 3)] as unknown as V3; to.corners.push({ p, n, shade: s.shade[i]!, paint: paint(p, n, s.tag[i]!), kind, hold: [0, 1, 2, 3].map((k): [number, number] => [s.joints[i * 4 + k]!, s.weights[i * 4 + k]!]).filter(([, w]) => w > 0) }); }
  for (const i of s.index) to.index.push(base + i);
}
/** Fewer faces, where neither the shape nor the painting needs them. */
function fewer(from: Body, faces: number, error: number): Body {
  if (from.index.length / 3 <= faces) return from;
  const at = new Float32Array(from.corners.flatMap((c) => c.p)), more = new Float32Array(from.corners.flatMap((c) => [...c.n, ...c.paint])), [index] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(from.index), at, 3, more, 7, [0.35, 0.35, 0.35, 0.4, 0.55, 0.3, 0.3], null, faces * 3, error), to = body(), id = new Map<number, number>();
  for (const i of index) { let k = id.get(i); if (k === undefined) { k = to.corners.length; id.set(i, k); to.corners.push(from.corners[i]!); } to.index.push(k); }
  return to;
}
/** A flat part with a front and a back. */
function sheet(to: Body, s: Sheet, coarse: boolean): void {
  const pick = <T>(l: T[], keep: (i: number) => boolean) => l.filter((_, i) => i === 0 || i === l.length - 1 || keep(i)), rows = (coarse ? pick(s.rows, (i) => i === Math.round((s.rows.length - 1) / 2)) : s.rows).map((r) => (coarse ? pick(r, () => false) : r)), R = rows.length, C = rows[0]!.length;
  for (const face of [1, -1]) {
    const base = to.corners.length;
    rows.forEach((r, i) => { r.forEach((p, j) => { const n = unit(cross(minus(rows[i]![Math.min(C - 1, j + 1)]!, rows[i]![Math.max(0, j - 1)]!), minus(rows[Math.min(R - 1, i + 1)]![j]!, rows[Math.max(0, i - 1)]![j]!))), up = n[1] < 0 ? -1 : 1, [a, b, w] = s.bones(p); to.corners.push({ p: [p[0], p[1] + face * 0.0008, p[2]], n: [n[0] * up * face, n[1] * up * face, n[2] * up * face], shade: face > 0 ? 1 : 0.82, paint: s.paint(i / (R - 1), j / (C - 1)), kind: KIND.hide, hold: w <= 0 ? [[a, 1]] : w >= 1 ? [[b, 1]] : [[a, 1 - w], [b, w]] }); }); });
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) {
      const q = [base + i * C + j, base + i * C + j + 1, base + (i + 1) * C + j + 1, base + (i + 1) * C + j] as const, [a, b, , d] = q.map((k) => to.corners[k]!.p) as [V3, V3, V3, V3], right = cross(minus(b, a), minus(d, a))[1] * face > 0;
      for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] as const) to.index.push(...(right ? t : [t[0], t[2], t[1]]));
    }
  }
}
/** An eye: it carries which way it looks, so that the shader can put an iris and a pupil on it. */
function eyes(to: Body, e: { at: V3; r: number; look: V3 }, bone: number, round: number, high: number): void {
  for (const s of [1, -1]) {
    const base = to.corners.length, look = unit([e.look[0] * s, e.look[1], e.look[2]]), side = unit(cross([0, 1, 0], look));
    for (let j = 0; j <= high; j++) for (let i = 0; i <= round; i++) { const a = (i / round) * Math.PI * 2, b = (j / high) * Math.PI, n: V3 = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], dot = (v: V3) => n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; to.corners.push({ p: [e.at[0] * s + n[0] * e.r, e.at[1] + n[1] * e.r, e.at[2] + n[2] * e.r], n, shade: 1, paint: [dot(look) * 0.5 + 0.5, dot(side) * 0.5 + 0.5, dot(cross(look, side)) * 0.5 + 0.5, 0], kind: KIND.eye, hold: [[bone, 1]] }); }
    for (let j = 0; j < high; j++) for (let i = 0; i < round; i++) { const a = base + j * (round + 1) + i, b = a + round + 1; if (j) to.index.push(a, b, a + 1); if (j < high - 1) to.index.push(a + 1, b, b + 1); }
  }
}
/** A cord around the cow's neck, lying on the hide, and a small bell on it. */
function bell(to: Body, hide: Body): void {
  const mid: V3 = [0, 1.17, 0.74], along = unit([0, 0.52, 0.85]), up = unit([0, 0.85, -0.52]), n = 26, m = 5, thick = 0.011, base = to.corners.length, ring: { p: V3; hold: [number, number][]; out: V3 }[] = [], cut: { x: number; y: number; c: Corner }[] = [];
  for (const c of hide.corners) { const d = minus(c.p, mid), l = d[0] * along[0] + d[1] * along[1] + d[2] * along[2], y = d[1] * up[1] + d[2] * up[2]; if (Math.abs(l) < 0.012 && Math.hypot(d[0], y) < 0.45) cut.push({ x: d[0], y, c }); }
  // It is pulled tight: the outline that goes around everything, walked in even steps from the top.
  const turn = (a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x), sorted = cut.sort((a, b) => a.x - b.x || a.y - b.y), half = (l: typeof cut) => { const h: typeof cut = []; for (const q of l) { while (h.length > 1 && turn(h[h.length - 2]!, h[h.length - 1]!, q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  const hull = [...half(sorted), ...half([...sorted].reverse())], top = hull.reduce((a, q, i) => (q.y > hull[a]!.y ? i : a), 0), path = [...hull.slice(top), ...hull.slice(0, top + 1)], far = path.map((q, i) => (i ? Math.hypot(q.x - path[i - 1]!.x, q.y - path[i - 1]!.y) : 0)), long = far.reduce((a, l) => a + l, 0);
  for (let i = 0; i < n; i++) {
    let left = (i / n) * long, k = 1; while (k < path.length - 1 && left > far[k]!) left -= far[k++]!;
    const [a, b] = [path[k - 1]!, path[k]!], t = far[k]! ? left / far[k]! : 0, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, l = far[k]! || 1, side = -(b.y - a.y) / l, rise = (b.x - a.x) / l, s = side * x + rise * y < 0 ? -1 : 1, out: V3 = [side * s, up[1] * rise * s, up[2] * rise * s], near = sorted.reduce((q, c) => (Math.hypot(c.x - x, c.y - y) < Math.hypot(q.x - x, q.y - y) ? c : q));
    ring.push({ p: [mid[0] + x + out[0] * 0.011, mid[1] + up[1] * y + out[1] * 0.011, mid[2] + up[2] * y + out[2] * 0.011], hold: near.c.hold, out });
  }
  ring.forEach((r) => { for (let j = 0; j < m; j++) { const b = (j / m) * Math.PI * 2, nn: V3 = [r.out[0] * Math.cos(b) + along[0] * Math.sin(b), r.out[1] * Math.cos(b) + along[1] * Math.sin(b), r.out[2] * Math.cos(b) + along[2] * Math.sin(b)]; to.corners.push({ p: [r.p[0] + nn[0] * thick, r.p[1] + nn[1] * thick, r.p[2] + nn[2] * thick], n: nn, shade: 0.9, paint: [0, 0, 0, 0], kind: KIND.rope, hold: r.hold }); } });
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = base + i * m + j, b = base + ((i + 1) % n) * m + j, c = base + ((i + 1) % n) * m + ((j + 1) % m), d = base + i * m + ((j + 1) % m); to.index.push(a, c, b, a, d, c); }
  const low = ring.reduce((a, r) => (r.p[1] < a.p[1] ? r : a)), [bx, by, bz] = low.p, first = to.corners.length, K = 10, shape: [number, number][] = [[0.004, -0.008], [0.026, -0.014], [0.031, -0.035], [0.034, -0.062], [0.043, -0.078], [0.036, -0.078], [0.01, -0.03]];
  shape.forEach(([r, y], j) => { for (let i = 0; i < K; i++) { const a = (i / K) * Math.PI * 2, [r2, y2] = shape[Math.min(shape.length - 1, j + 1)]!, [r1, y1] = shape[Math.max(0, j - 1)]!, k = Math.hypot(y1 - y2, r2 - r1) || 1; to.corners.push({ p: [bx + r * Math.sin(a), by + y, bz + r * Math.cos(a)], n: unit([Math.sin(a) * (y1 - y2) / k, (r2 - r1) / k, Math.cos(a) * (y1 - y2) / k]), shade: j > 4 ? 0.4 : 1, paint: [0, 0, 0, 0], kind: KIND.bell, hold: low.hold }); } });
  for (let j = 0; j < shape.length - 1; j++) for (let i = 0; i < K; i++) { const a = first + j * K + i, b = first + j * K + ((i + 1) % K), c = a + K, d = b + K; to.index.push(a, c, b, b, c, d); }
}

/** 24 bytes a corner: place and what it is, direction and shade, painting, bones and how much each of them holds it. */
function pack(name: string, levels: Body[]): void {
  const min = [0, 1, 2].map((a) => Math.min(...levels.map((l) => l.corners.reduce((m, c) => Math.min(m, c.p[a]!), Infinity)))), max = [0, 1, 2].map((a) => Math.max(...levels.map((l) => l.corners.reduce((m, c) => Math.max(m, c.p[a]!), -Infinity)))), size = Math.max(...max.map((v, i) => v - min[i]!));
  levels.forEach((l, k) => {
    const index = new Uint32Array(l.index), [order, used] = MeshoptEncoder.reorderMesh(index, true, true), out = new Uint8Array(used * 24), view = new DataView(out.buffer);
    l.corners.forEach((c, i) => {
      const to = order[i] ?? used, o = to * 24; if (to >= used) return; // nobody uses it
      for (let a = 0; a < 3; a++) { view.setUint16(o + a * 2, Math.round(((c.p[a]! - min[a]!) / size) * 65535), true); view.setInt8(o + 8 + a, Math.round(c.n[a]! * 127)); }
      view.setUint16(o + 6, c.kind, true); view.setInt8(o + 11, Math.round(Math.min(1, c.shade) * 127)); c.paint.forEach((p, a) => { out[o + 12 + a] = Math.round(Math.min(1, Math.max(0, p)) * 255); });
      let left = 255; c.hold.forEach(([j, w], a) => { const q = a === c.hold.length - 1 ? left : Math.min(left, Math.round(w * 255)); out[o + 16 + a] = j; out[o + 20 + a] = q; left -= q; });
    });
    streams.push({ name: `${name}/${k}/v`, as: 'v', count: used, size: 24, data: MeshoptEncoder.encodeVertexBuffer(out, used, 24) }, { name: `${name}/${k}/i`, as: 'i', count: index.length, size: 4, data: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(index.buffer), index.length, 4) });
  });
  about[name] = { min, size, levels: levels.length };
  console.log(`${name}: ${levels.map((l) => `${l.index.length / 3} tris, ${l.corners.length} corners`).join(' | ')}, ${max.map((v, i) => (v - min[i]!).toFixed(2)).join(' x ')} m, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}

const FACES: Record<Quad, [number, number, number]> = { dog: [3800, 1000, 240], cat: [3400, 850, 200], cow: [5400, 1300, 300] };
for (const [name, { make, cell }] of Object.entries(BEASTS) as [Quad, (typeof BEASTS)[Quad]][]) {
  if (only && !only.includes(name)) continue;
  const b = make(cell), whole = body(); clay(whole, b.skin, b.paint);
  pack(name, FACES[name].map((f, k) => { const l = fewer(whole, f, [0.006, 0.03, 0.2][k]!); if (l === whole) throw new Error(`${name} did not get smaller`); if (k < 2) { eyes(l, b.eyes, b.bone, k ? 6 : 12, k ? 4 : 8); if (name === 'cow') bell(l, whole); } return l; }));
}
for (const [name, make] of Object.entries(BIRDS) as [Wings, (typeof BIRDS)[Wings]][]) {
  if (only && !only.includes(name)) continue;
  const b = make(), whole = body(), near = name === 'pigeon'; for (const p of b.parts) clay(whole, p.skin, p.paint, p.folded ? KIND.wing : KIND.hide);
  pack(name, (near ? [1500, 420, 110] : [420, 90]).map((f, k, all) => { const last = k === all.length - 1, l = fewer(whole, f, last ? 0.2 : 0.02); for (const s of b.sheets) sheet(l, s, last); if (!k) eyes(l, b.eyes, b.bone, 8, 5); return l; }));
}
const file = write(about, streams); await mkdir(OUT, { recursive: true }); await writeFile(`${OUT}/animals.bin`, file);
console.log(`animals.bin: ${Math.round(file.length / 1024)} KB after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
