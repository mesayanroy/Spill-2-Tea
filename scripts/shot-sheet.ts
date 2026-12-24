/** Contact sheets of screenshots, 12 to a page. Usage: tsx scripts/shot-sheet.ts <outDir> [filter] [folder] */
import { readdir } from 'node:fs/promises';
import sharp from 'sharp';
const [out, filter = '', from = 'docs/shots'] = process.argv.slice(2) as [string, string?, string?];
const files = (await readdir(from)).filter((f) => f.endsWith('.jpg') && f.includes(filter)).sort();
for (let p = 0; p * 12 < files.length; p++) {
  const cells = await Promise.all(files.slice(p * 12, p * 12 + 12).map(async (f, i) => [
    { input: await sharp(`${from}/${f}`).resize(500).toBuffer(), left: (i % 3) * 506, top: Math.floor(i / 3) * 302 },
    { input: Buffer.from(`<svg width="500" height="20"><text x="4" y="15" font-family="Arial" font-size="14">${f}</text></svg>`), left: (i % 3) * 506, top: Math.floor(i / 3) * 302 + 281 },
  ]));
  await sharp({ create: { width: 1518, height: 1208, channels: 3, background: '#fff' } }).composite(cells.flat()).jpeg({ quality: 85 }).toFile(`${out}/sheet${p + 1}.jpg`);
}
console.log(files.length, 'shots');
