/**
 * Downloads the Poly Haven (CC0) textures and skies listed below, converts textures to WebP
 * and records each one in docs/assets/polyhaven.json. Run: pnpm exec tsx scripts/polyhaven.ts
 * Files already present are skipped.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const API = 'https://api.polyhaven.com';
const UA = { 'User-Agent': 'house-game-asset-script/1.0' };
const OUT = 'apps/web/public';

const TEXTURES = [
  'herringbone_parquet', 'laminate_floor_02', 'wood_floor', 'marble_01', 'leafy_grass',
  'painted_plaster_wall', 'oak_veneer_01', 'black_walnut_veneer_01',
  'asphalt_02', 'concrete_pavers_02', 'grass_path_2',
];
const SKIES = ['qwantani_dawn_puresky', 'qwantani_afternoon_puresky', 'belfast_sunset_puresky', 'dikhololo_night'];

type FileRef = { url: string; size: number };
type Files = Record<string, Record<string, Record<string, FileRef>>>;

async function get(url: string): Promise<Response> {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r;
}
const buf = async (url: string) => Buffer.from(await (await get(url)).arrayBuffer());

async function texture(id: string) {
  const dir = `${OUT}/textures/${id}`;
  if (existsSync(`${dir}/arm.webp`)) return;
  const files = (await (await get(`${API}/files/${id}`)).json()) as Files;
  await mkdir(dir, { recursive: true });
  const pick = (names: string[]) => {
    for (const n of names) { const f = files[n]?.['1k']?.jpg; if (f) return f.url; }
    throw new Error(`${id}: no ${names.join(' or ')} (has ${Object.keys(files).join(', ')})`);
  };
  await Promise.all([
    [['Diffuse', 'diff', 'Color'], 'color', 82], [['nor_gl'], 'normal', 88], [['arm', 'ARM'], 'arm', 80],
  ].map(async ([names, out, quality]) => {
    await writeFile(`${dir}/${out}.webp`, await sharp(await buf(pick(names as string[]))).webp({ quality: quality as number }).toBuffer());
  }));
}

async function sky(id: string) {
  const file = `${OUT}/skies/${id}.hdr`;
  if (existsSync(file)) return;
  const files = (await (await get(`${API}/files/${id}`)).json()) as Files;
  await mkdir(`${OUT}/skies`, { recursive: true });
  await writeFile(file, await buf(files.hdri!['1k']!.hdr!.url));
}

async function credit(id: string) {
  const info = (await (await get(`${API}/info/${id}`)).json()) as { name: string; authors: Record<string, string> };
  return { id, name: info.name, authors: Object.keys(info.authors), licence: 'CC0 1.0', url: `https://polyhaven.com/a/${id}` };
}

const jobs = [...TEXTURES.map((id) => () => texture(id)), ...SKIES.map((id) => () => sky(id))];
const failed: string[] = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job().catch((e: Error) => failed.push(e.message));
}));
const credits = await Promise.all([...TEXTURES, ...SKIES].map(credit));
await mkdir('docs/assets', { recursive: true });
await writeFile('docs/assets/polyhaven.json', JSON.stringify(credits, null, 2) + '\n');
console.log(`textures ${TEXTURES.length}, skies ${SKIES.length}, failed ${failed.length}`);
for (const f of failed) console.error(f);
if (failed.length) process.exitCode = 1;
