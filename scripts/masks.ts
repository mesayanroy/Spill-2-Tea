/**
 * Paints, for every avatar, which part of its textures is what, so that clothes, hair and make-up can change colour.
 *   pnpm exec tsx scripts/masks.ts [ids…]      SHEET=folder also writes pictures to check by eye
 * body: red top, green bottom, blue shoes.  face1: hair, lips, eyelids.  face2: cheeks, brows, beard.
 */
import { NodeIO, type Primitive } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { AVATARS } from '@s2t/shared';
import { MeshoptDecoder } from 'meshoptimizer';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import sharp from 'sharp';

const DIR = 'apps/web/public/avatars', OUT = `${DIR}/masks`, N = 512, ids = process.argv.slice(2).length ? process.argv.slice(2) : AVATARS.map((a) => a.id);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
await mkdir(OUT, { recursive: true });
type Rgb = [number, number, number];
/** Checked by eye: who has long sleeves, and whose arms and calves are bare from the seam on. */
const SLEEVES = new Set(['Female_Adult_05', 'Female_Adult_06', 'Female_Adult_09', 'Male_Adult_02', 'Male_Adult_04', 'Male_Adult_10', 'Male_Adult_12', 'Male_Adult_13', 'Male_Adult_15']), BARE = new Set(['Female_Party_02']), CAP = new Set(['Male_Adult_15']);
type Region = 'hips' | 'top' | 'bottom' | 'shoes' | 'skin' | 'arm';
const luma = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const median = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
/** How far two colours are apart, mostly by hue, a little by lightness. */
const apart = (a: Rgb, b: Rgb) => { const s = a[0] + a[1] + a[2] + 1, t = b[0] + b[1] + b[2] + 1; return Math.hypot(a[0] / s - b[0] / t, a[1] / s - b[1] / t, a[2] / s - b[2] / t) * 6 + Math.abs(s - t) / 765 * 0.5; };
const bone = (n: string): Region => (/Foot|Toe/.test(n) ? 'shoes' : /Thigh|Calf/.test(n) ? 'bottom' : /Pelvis/.test(n) ? 'hips' : /Finger|Hand/.test(n) ? 'skin' : /Forearm|ForeTwist|UpperArm/i.test(n) ? 'arm' : 'top');

/** Calls f for every texel a triangle covers, with its place inside the triangle. */
function fill(uv: number[][], f: (i: number, w: number[]) => void, grow = 0.6) {
  const p = uv.map(([u, v]) => [u! * N - 0.5, v! * N - 0.5]), [a, b, c] = p as [number[], number[], number[]], area = (b[0]! - a[0]!) * (c[1]! - a[1]!) - (b[1]! - a[1]!) * (c[0]! - a[0]!);
  if (Math.abs(area) < 1e-6) return;
  const xs = p.map((q) => q[0]!), ys = p.map((q) => q[1]!), e = grow / Math.sqrt(Math.abs(area));
  for (let y = Math.max(0, Math.floor(Math.min(...ys) - 1)); y <= Math.min(N - 1, Math.max(...ys) + 1); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs) - 1)); x <= Math.min(N - 1, Math.max(...xs) + 1); x++) {
    const w1 = ((x - a[0]!) * (c[1]! - a[1]!) - (y - a[1]!) * (c[0]! - a[0]!)) / area, w2 = ((b[0]! - a[0]!) * (y - a[1]!) - (b[1]! - a[1]!) * (x - a[0]!)) / area, w0 = 1 - w1 - w2;
    if (Math.min(w0, w1, w2) >= -e) f(y * N + x, [w0, w1, w2]);
  }
}
function read(p: Primitive, names: string[]) {
  const uv = p.getAttribute('TEXCOORD_0')!, j = p.getAttribute('JOINTS_0')!, w = p.getAttribute('WEIGHTS_0')!, n = uv.getCount(), idx = [...p.getIndices()!.getArray()!];
  const uvs = Array.from({ length: n }, (_, i) => uv.getElement(i, [0, 0]).map((v: number) => v - Math.floor(v - 1e-6)));
  const main = Array.from({ length: n }, (_, i) => { const jj = j.getElement(i, [] as number[]), ww = w.getElement(i, [] as number[]); return names[jj[ww.indexOf(Math.max(...ww))]!]!; });
  const weigh = Array.from({ length: n }, (_, i) => { const jj = j.getElement(i, [] as number[]), ww = w.getElement(i, [] as number[]); return new Map(jj.map((x, k) => [names[x]!, ww[k]!])); });
  return { n, uvs, main, weigh, tris: Array.from({ length: idx.length / 3 }, (_, t) => [idx[t * 3]!, idx[t * 3 + 1]!, idx[t * 3 + 2]!] as const) };
}
const blur = (m: Float32Array, r: number) => { for (let pass = 0; pass < 2; pass++) for (const step of [1, N]) { const o = m.slice(); for (let i = 0; i < m.length; i++) { let s = 0, k = 0; for (let d = -r; d <= r; d++) { const q = i + d * step; if (q >= 0 && q < m.length) { s += o[q]!; k++; } } m[i] = s / k; } } return m; };
const save = (name: string, ch: Float32Array[]) => { const b = Buffer.alloc(N * N * 3); for (let i = 0; i < N * N; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = Math.round(Math.min(1, Math.max(0, ch[c]![i]!)) * 255); return sharp(b, { raw: { width: N, height: N, channels: 3 } }).webp({ quality: 88 }).toFile(`${OUT}/${name}.webp`); };

const info: Record<string, unknown> = ids.length === AVATARS.length ? {} : JSON.parse(await readFile(`${OUT}/masks.json`, 'utf8').catch(() => '{}')) as Record<string, unknown>;
for (const id of ids) {
  const doc = await io.read(`${DIR}/${id}.mid.glb`), root = doc.getRoot(), skins = new Map(root.listNodes().filter((n) => n.getMesh() && n.getSkin()).map((n) => [n.getMesh()!, n.getSkin()!.listJoints().map((j) => j.getName())]));
  const part = async (what: string) => {
    for (const m of root.listMeshes()) for (const p of m.listPrimitives()) if (p.getMaterial()?.getName().endsWith(what)) {
      const img = await sharp(Buffer.from(p.getMaterial()!.getBaseColorTexture()!.getImage()!)).resize(N, N).removeAlpha().raw().toBuffer();
      return { ...read(p, skins.get(m)!), at: (i: number): Rgb => [img[i * 3]!, img[i * 3 + 1]!, img[i * 3 + 2]!] };
    }
    throw new Error(`${id} has no ${what}`);
  };
  // ---- Clothes: whole islands of the texture, by the bones that move them, minus anything that has the colour of the hands.
  const b = await part('_body'), island = Array.from({ length: b.n }, (_, i) => i), find = (i: number): number => { while (island[i] !== i) i = island[i] = island[island[i]!]!; return i; };
  for (const [p, q, r] of b.tris) { island[find(q)] = find(p); island[find(r)] = find(p); }
  const votes = new Map<number, Record<Region, number>>();
  for (const t of b.tris) for (const v of t) { const k = find(v), s = votes.get(k) ?? { hips: 0, top: 0, bottom: 0, shoes: 0, skin: 0, arm: 0 }; s[bone(b.main[v]!)]++; votes.set(k, s); }
  const hand: Rgb[] = [];
  for (const t of b.tris) if (t.every((v) => /Hand|Finger/.test(b.main[v]!))) fill(t.map((v) => b.uvs[v]!), (i) => { hand.push(b.at(i)); }, 0);
  const skin = [0, 1, 2].map((c) => median(hand.map((h) => h[c]!))) as Rgb;
  const body = [0, 1, 2].map(() => new Float32Array(N * N)), CLOTH = ['top', 'bottom', 'shoes'] as const, used = new Uint8Array(N * N);
  /** Bare arms and legs are lit differently from the hands, so each piece that looks like skin brings its own tone. */
  const pieces = new Map<string, Rgb[]>(), pieceOf = (t: readonly number[]) => `${find(t[0]!)} ${b.main[t[0]!]!.replace(/Bip01 [LR] /, '')}`;
  for (const t of b.tris) fill(t.map((v) => b.uvs[v]!), (i) => { used[i] = 1; const k = pieceOf(t); (pieces.get(k) ?? pieces.set(k, []).get(k)!).push(b.at(i)); }, 0);
  const tones = [skin, ...(SLEEVES.has(id) ? [] : [...pieces]).flatMap(([k, v]) => { const m = [0, 1, 2].map((c) => median(v.map((q) => q[c]!))) as Rgb; return apart(m, skin) < 0.24 && /Arm|Fore|Calf|Thigh|Foot|Neck|Spine2|Clav/i.test(k) && m[0] > m[2] * 1.25 ? [m] : []; })];
  const pos = root.listMeshes().flatMap((m) => m.listPrimitives()).find((q) => q.getMaterial()?.getName().endsWith('_body'))!.getAttribute('POSITION')!, lowest = new Map<number, number>(), tall = 1, floor = Math.min(...Array.from({ length: b.n }, (_, i) => pos.getElement(i, [] as number[])[tall]!));
  for (let i = 0; i < b.n; i++) { const k = find(i); lowest.set(k, Math.min(lowest.get(k) ?? 9, pos.getElement(i, [] as number[])[tall]! - floor)); }
  for (const t of b.tris) {
    const s = votes.get(find(t[0]))!, sum = s.hips + s.top + s.bottom + s.shoes + s.skin + s.arm, low = lowest.get(find(t[0]))!, best = (Object.entries(s) as [Region, number][]).sort((p, q) => q[1] - p[1])[0]![0];
    const region = s.top > sum * 0.2 || best === 'arm' ? 'top' : best === 'hips' ? (s.bottom > 0 ? 'bottom' : 'top') : best === 'shoes' && low > 0.07 ? 'bottom' : best;
    if (region === 'skin' || (BARE.has(id) && (best === 'arm' || (best === 'bottom' && low < 0.3)))) continue;
    const near = region === 'shoes' ? [skin] : tones, room = region === 'shoes' || tones.length === 1 ? 0.12 : 0.17;
    const m = body[CLOTH.indexOf(region as 'top')]!;
    fill(t.map((v) => b.uvs[v]!), (i) => { m[i] = Math.min(1, Math.max(0, (Math.min(...near.map((q) => apart(b.at(i), q))) - room) / 0.06)); });
  }
  for (const m of body) { // single stray texels go, and the paint runs a little over the seams
    const o = m.slice();
    for (let i = N + 1; i < o.length - N - 1; i++) { const near = [-N - 1, -N, -N + 1, -1, 0, 1, N - 1, N, N + 1].map((d) => o[i + d]!).sort((p, q) => p - q); m[i] = used[i] ? near[4]! : near[8]!; }
    for (let k = 0; k < 3; k++) { const q = m.slice(); for (let i = N; i < m.length - N; i++) if (!used[i]) m[i] = Math.max(q[i]!, q[i - 1]!, q[i + 1]!, q[i - N]!, q[i + N]!); }
  }
  const mean = (m: Float32Array, at: (i: number) => Rgb) => { const v: number[] = []; for (let i = 0; i < m.length; i += 3) if (m[i]! > 0.6) v.push(luma(at(i)) / 255); return Number((v.length ? v.reduce((p, q) => p + q, 0) / v.length : 0.3).toFixed(3)); };
  const light = body.map((m) => mean(m, b.at));
  // ---- The face. It is painted from the front, so places can be measured on the picture itself.
  const h = await part('_head'), o = await part('_opacity').catch(() => null);
  const spot = (n: string, or: [number, number]): [number, number] => { const us = h.uvs.filter((uv, i) => h.main[i] === `Bip01 ${n}` && uv[1]! < 0.62); return us.length ? [median(us.map((u) => u[0]!)), median(us.map((u) => u[1]!))] : or; };
  const mouth: [number, number] = [0.5, (spot('MUpperLip', [0.5, 0.397])[1] + spot('MBottomLip', [0.5, 0.417])[1]) / 2 - 0.003], eyes = [spot('REyeBlinkTop', [0.434, 0.274]), spot('LEyeBlinkTop', [0.566, 0.274])], brows = (['R', 'L'] as const).map((q, i) => { const x = i ? 1 : -1, inner = spot(`${q}InnerEyebrow`, [0.5 + x * 0.04, 0.25]), outer = spot(`${q}OuterEyebrow`, [0.5 + x * 0.09, 0.252]); return [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2] as const; });
  const round = (x: number, y: number, cx: number, cy: number, rx: number, ry: number, soft: number) => { const d = Math.hypot((x - cx) / rx, (y - cy) / ry); return Math.min(1, Math.max(0, (1 - d) / soft)); };
  const tone = (x0: number, y0: number, x1: number, y1: number) => { const v: Rgb[] = []; for (let y = Math.floor(y0 * N); y < y1 * N; y++) for (let x = Math.floor(x0 * N); x < x1 * N; x++) v.push(h.at(y * N + x)); return [0, 1, 2].map((c) => median(v.map((q) => q[c]!))) as Rgb; };
  const cheek = tone(0.41, 0.32, 0.45, 0.36), brow = tone(0.46, 0.2, 0.54, 0.235), neck = tone(0.42, 0.56, 0.58, 0.62), side = [tone(0.3, 0.45, 0.36, 0.5), tone(0.64, 0.45, 0.7, 0.5)], bare = [cheek, brow, neck, ...side.filter((q) => apart(q, cheek) < 0.3)];
  const [hair, lips, lids, liner, browM, beard] = Array.from({ length: 6 }, () => new Float32Array(N * N)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  const seen = new Uint8Array(N * N), own = Array.from({ length: h.n }, (_, i) => i), top = (i: number): number => { while (own[i] !== i) i = own[i] = own[own[i]!]!; return i; };
  for (const [q, r, u] of h.tris) { own[top(r)] = top(q); own[top(u)] = top(q); }
  const faceIsland = new Set(h.uvs.flatMap((uv, i) => (Math.hypot(uv[0]! - 0.5, uv[1]! - 0.33) < 0.05 ? [top(i)] : []))), crown: number[] = [];
  for (let y = 10; y < N * 0.2; y += 3) for (let x = 10; x < N - 10; x += 3) { const l = luma(h.at(y * N + x)); if (l > 6 && Math.abs(x / N - 0.5) > 0.12) crown.push(l); }
  const dark = median(crown);
  for (const t of h.tris) {
    const uv = t.map((v) => h.uvs[v]!), other = !faceIsland.has(top(t[0])), low = t.some((v) => /Neck|Spine|Jaw|Clavicle|Masseter/.test(h.main[v]!));
    fill(uv, (i) => {
      seen[i] = 1;
      const x = ((i % N) + 0.5) / N, y = (Math.floor(i / N) + 0.5) / N, c = h.at(i), far = Math.min(...bare.map((q) => apart(c, q)));
      if (y > 0.6 && (x < 0.155 || (y > 0.81 && x < 0.185) || (y > 0.84 && x < 0.37))) return; // mouth and eyes, inside
      if (other) { hair[i] = CAP.has(id) ? 0 : 1; return; }
      const face = round(x, y, 0.5, 0.33, 0.165, 0.2, 0.12), ear = Math.max(round(x, y, 0.24, 0.36, 0.055, 0.08, 0.3), round(x, y, 0.76, 0.36, 0.055, 0.08, 0.3));
      hair[i] = Math.min(1, Math.max(0, (far - 0.1) / 0.1)) * (1 - face) * (low && y > 0.4 && !(y < 0.66 && Math.abs(x - 0.5) > 0.22 && dark < 60 && luma(c) < dark * 1.3) ? 0 : 1) * (1 - Math.min(1, Math.max(0, (luma(c) / dark - 2) / 0.8))) * (c[0] > c[2] * 1.9 && luma(c) > 60 && luma(c) < 150 ? 1 - ear : 1);
      const red = (c[0] - c[1]) / (c[0] + 1) - (cheek[0] - cheek[1]) / (cheek[0] + 1);
      lips[i] = round(x, y, mouth[0], mouth[1], 0.062, 0.03, 0.3) * Math.min(1, Math.max(0, (red + 0.01) / 0.05));
      for (const [ex, ey] of eyes) { lids[i] = Math.max(lids[i]!, round(x, y, ex, ey - 0.006, 0.05, 0.021, 0.7)); const d = Math.abs(Math.hypot((x - ex) / 0.034, (y - ey - 0.011) / 0.0145) - 1); liner[i] = Math.max(liner[i]!, Math.max(0, 1 - d / 0.24) * (y < ey + 0.008 ? 1 : 0.35)); }
      for (const [bx, by] of brows) browM[i] = Math.max(browM[i]!, round(x, y, bx, by, 0.062, 0.024, 0.35) * Math.min(1, Math.max(0, (luma(brow) - luma(c) - 14) / 40)));
      beard[i] = Math.max(0, Math.min(1, round(x, y, 0.5, 0.42, 0.15, 0.115, 0.35)) - round(x, y, 0.5, 0.33, 0.115, 0.062, 0.4)) * (1 - Math.min(1, lips[i]! * 2 + round(x, y, mouth[0], mouth[1], 0.05, 0.018, 0.4)));
    });
  }
  for (const m of [hair]) { const q = m.slice(); for (let i = N + 1; i < q.length - N - 1; i++) m[i] = [-N - 1, -N, -N + 1, -1, 0, 1, N - 1, N, N + 1].map((d) => q[i + d]!).sort((p, r) => p - r)[seen[i] ? 4 : 8]!; }
  blur(lips, 1); blur(browM, 1);
  const oi = new Float32Array(N * N);
  if (o) for (const t of o.tris) if (!/Blink|Eye/.test(o.main[t[0]]!)) fill(t.map((v) => o.uvs[v]!), (i) => { oi[i] = luma(o.at(i)) > 8 ? 1 : 0; });
  info[id] = { light, hair: mean(hair, h.at), strands: o ? mean(oi, o.at) : 0.3, skin: skin.map((v) => +(v / 255).toFixed(3)), cheeks: [[0.413, 0.338], [0.587, 0.338]] };
  await Promise.all([save(`${id}.body`, body), save(`${id}.face`, [hair, lips, lids]), save(`${id}.paint`, [liner, browM, beard])]);
  if (process.env.SHEET) {
    await mkdir(process.env.SHEET, { recursive: true });
    const draw = async (name: string, at: (i: number) => Rgb, layers: [Float32Array, Rgb, number, number][]) => { const px = Buffer.alloc(N * N * 3); for (let i = 0; i < N * N; i++) { let c = at(i); for (const [m, tint, base, power] of layers) { const w = m[i]! * power, l = luma(at(i)) / 255 / base; c = c.map((v, q) => v * (1 - w) + Math.min(255, tint[q]! * l) * w) as Rgb; } px.set(c.map(Math.round), i * 3); } await sharp(px, { raw: { width: N, height: N, channels: 3 } }).png().toFile(`${process.env.SHEET}/${name}_${id}.png`); };
    await draw('body', b.at, [[body[0]!, [200, 40, 60], light[0]!, 1], [body[1]!, [40, 90, 200], light[1]!, 1], [body[2]!, [240, 190, 30], light[2]!, 1]]);
    await draw('face', h.at, [[hair, [60, 120, 230], mean(hair, h.at), 1], [lips, [190, 20, 60], 0.5, 1], [lids, [60, 160, 90], 0.6, 1], [liner, [10, 10, 10], 1, 1], [browM, [230, 30, 230], 0.4, 1], [beard, [240, 220, 0], 0.6, 0.6]]);
  }
}
await writeFile(`${OUT}/masks.json`, JSON.stringify(info));
console.log('done', ids.length);
