/** Contact sheet of the downloaded colour textures. Usage: tsx scripts/texture-sheet.ts <out.png> */
import { readdir } from 'node:fs/promises';
import sharp from 'sharp';
const dir = 'apps/web/public/textures', ids = await readdir(dir);
const cells = await Promise.all(ids.map(async (id, i) => [
  { input: await sharp(`${dir}/${id}/color.webp`).resize(300).toBuffer(), left: (i % 4) * 310, top: Math.floor(i / 4) * 330 },
  { input: Buffer.from(`<svg width="300" height="24"><text x="4" y="17" font-family="Arial" font-size="15">${id}</text></svg>`), left: (i % 4) * 310, top: Math.floor(i / 4) * 330 + 302 },
]));
await sharp({ create: { width: 1240, height: Math.ceil(ids.length / 4) * 330, channels: 3, background: '#fff' } }).composite(cells.flat()).png().toFile(process.argv[2]!);
