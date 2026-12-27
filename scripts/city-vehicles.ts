/**
 * Bakes the vehicles, which are modelled in code in apps/web/src/city/life/make, into one small file.
 *   pnpm exec tsx scripts/city-vehicles.ts            all of them
 *   ONLY=sedan,bus pnpm exec tsx scripts/city-vehicles.ts     only these, while working on them
 * Their cabins go into a second file, which is fetched by whoever gets in. CABINS=1 bakes only that one.
 */
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { mkdir, writeFile } from 'node:fs/promises';
import { CABINS } from '../apps/web/src/city/life/make/cabins';
import { MODELS, type Model } from '../apps/web/src/city/life/make/models';
import { openness, Rays } from '../apps/web/src/city/life/make/shade';
import { GLOW, mix, type Baked } from '../apps/web/src/city/life/make/shape';
import { write, type Stream } from '../apps/web/src/city/life/pack';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const t0 = Date.now(), only = process.env.ONLY?.split(','), OUT = 'apps/web/public/city';
let streams: (Omit<Stream, 'at' | 'bytes'> & { data: Uint8Array })[] = [];
type Part = { name: string; min: number[]; size: number };
const about: Record<string, { levels: { body: Part; glass: Part | null }[]; gaps: number[][][]; wheels: unknown }> = {};

/** 32 bytes a corner: place, direction, colour, surface, where in the picture. */
function pack(name: string, b: Baked): Part | null {
  const n = b.position.length / 3; if (!b.index.length) return null;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  b.position.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3]!, v); max[i % 3] = Math.max(max[i % 3]!, v); });
  const size = Math.max(...max.map((v, i) => v - min[i]!)), [order, used] = MeshoptEncoder.reorderMesh(b.index, true, true), out = new Uint8Array(used * 28), view = new DataView(out.buffer);
  for (let i = 0; i < n; i++) {
    const to = order[i]!; if (to === 0xffffffff) continue;
    for (let c = 0; c < 3; c++) { view.setUint16(to * 28 + c * 2, Math.round(((b.position[i * 3 + c]! - min[c]!) / size) * 65535), true); view.setInt16(to * 28 + 8 + c * 2, Math.round(b.normal[i * 3 + c]! * 32767), true); }
    for (let c = 0; c < 4; c++) { out[to * 28 + 16 + c] = b.tint[i * 4 + c]!; out[to * 28 + 20 + c] = b.surf[i * 4 + c]!; }
    for (let c = 0; c < 2; c++) view.setUint16(to * 28 + 24 + c * 2, Math.round(b.uv[i * 2 + c]! * 65535), true);
  }
  streams.push({ name: `${name}/v`, as: 'v', count: used, size: 28, data: MeshoptEncoder.encodeVertexBuffer(out, used, 28) }, { name: `${name}/i`, as: 'i', count: b.index.length, size: 4, data: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(b.index.buffer), b.index.length, 4) });
  return { name, min, size };
}

/** Leaves out corners nobody misses, until so many faces are left or it would show. */
function lighter(b: Baked, faces: number, error: number): Baked {
  if (b.index.length / 3 <= faces) return b;
  const n = b.position.length / 3, extra = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) extra[i * 4 + c] = b.normal[i * 3 + c]!; extra[i * 4 + 3] = b.surf[i * 4 + 2]! / 255; }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(b.index, b.position, 3, extra, 4, [0.35, 0.35, 0.35, 0.15], null, faces * 3, error, ['ErrorAbsolute']);
  return { ...b, index };
}
/** Faces from close by, across the street and far away. */
const FACES: Record<string, [number, number, number?]> = { jet: [9000, 2600, 620], bus: [5200, 1700, 420], coach: [5200, 1700, 420], truck: [4600, 1500], auto: [3800, 1200], scooter: [2600, 800], bicycle: [2200, 700], motorbike: [4200, 1100], cruiser: [4600, 1200] };
for (const [kind, make] of Object.entries(MODELS)) {
  if (!make || process.env.CABINS || (only && !only.includes(kind))) continue;
  const t = Date.now(), says: string[] = [], levels: { body: Part; glass: Part | null }[] = [];
  let gaps: number[][][] = [], wheels: unknown;
  for (const d of [0, 1, 2] as const) {
    const m = make(d), raw = m.shape.solid(), rays = new Rays([raw]), foot: [number, number] = [0, 0];
    raw.position.forEach((v, i) => { if (i % 3 === 0) foot[0] = Math.max(foot[0], v); else if (i % 3 === 2) foot[1] = Math.max(foot[1], Math.abs(v)); });
    const near = kind === 'jet' ? 4 : 1.6, [f0, f1, f2 = 330] = FACES[kind] ?? [4000, 1300], whole = m.shape.finish(false, (p, n) => openness(rays, p, n, near, foot)), body = lighter(whole, [f0, f1, f2][d]!, [0.007, 0.03, 0.09][d]!), glass = m.shape.finish(true);
    levels.push({ body: pack(`${kind}/${d}`, body)!, glass: pack(`${kind}/${d}/glass`, glass) });
    if (!d) { gaps = [m.shape.gaps.side, m.shape.gaps.top, m.shape.gaps.front, m.shape.gaps.rear]; wheels = m.wheels; }
    says.push(`${body.index.length / 3}+${glass.index.length / 3} tris, ${body.position.length / 3} corners`);
  }
  about[kind] = { levels, gaps, wheels };
  console.log(kind, says.join(' | '), `${Date.now() - t} ms`);
}
async function save(name: string, what: unknown) {
  const file = write(what, streams); streams = [];
  await mkdir(OUT, { recursive: true }); await writeFile(`${OUT}/${name}.bin`, file);
  console.log(`${name}.bin: ${(file.length / 1024).toFixed(0)} KB after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
if (!process.env.CABINS) await save('vehicles', about);

const cabins: Record<string, { body: Part; glass: Part | null; gaps: number[][][]; wheels: unknown }> = {};
for (const [kind, make] of Object.entries(CABINS) as [string, () => Model][]) {
  if (only && !only.includes(kind)) continue;
  // The windows let in more light than the rays think.
  const m = make(), rays = new Rays([m.shape.solid()]), body = m.shape.finish(false, (p, n, look) => { const open = openness(rays, p, n, 0.7, [0, 0]); return look.glow === GLOW.room ? mix(0.3, 1, open) : open; }), g = m.shape.gaps;
  cabins[kind] = { body: pack(`${kind}/in`, body)!, glass: pack(`${kind}/pane`, m.shape.finish(true)), gaps: [g.side, g.top, g.front, g.rear], wheels: m.wheels };
  console.log(`cabin of ${kind}: ${body.index.length / 3} tris`);
}
await save('cabins', cabins);
