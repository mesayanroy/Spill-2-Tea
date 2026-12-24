/** Contact sheets of the adult Rocketbox avatars. Usage: tsx scripts/contact-sheet.ts <thumbsDir> <index.json> <outDir> */
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

type Entry = { id: string; category: string; gender: string; age: string; bones: number; thumbnail: { file: string } };
const [thumbs, index, out] = process.argv.slice(2) as [string, string, string];
const all = (JSON.parse(await readFile(index, 'utf8')) as { avatars: Entry[] }).avatars;
for (const gender of ['female', 'male']) {
  const list = all.filter((a) => a.gender === gender && a.age === 'adult' && a.bones === 80 && (a.category === 'adults' || /^(Business|Medical)/.test(a.id)));
  const W = 6, rows = Math.ceil(list.length / W);
  const cells = await Promise.all(list.map(async (a, i) => {
    const label = Buffer.from(`<svg width="256" height="20"><text x="6" y="14" font-family="Arial" font-size="13">${a.id}</text></svg>`);
    return [
      { input: await readFile(`${thumbs}/${a.thumbnail.file}`), left: (i % W) * 256, top: Math.floor(i / W) * 164 },
      { input: label, left: (i % W) * 256, top: Math.floor(i / W) * 164 + 144 },
    ];
  }));
  await sharp({ create: { width: W * 256, height: rows * 164, channels: 3, background: '#d8d4cc' } }).composite(cells.flat()).png().toFile(`${out}/${gender}.png`);
  console.log(gender, list.length);
}
