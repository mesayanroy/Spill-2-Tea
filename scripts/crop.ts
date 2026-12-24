/** Side-by-side enlarged crops. Usage: tsx scripts/crop.ts out.png left,top,width,height a.png b.png ... */
import sharp from 'sharp';
const [out, box, ...files] = process.argv.slice(2) as [string, string, ...string[]];
const [left, top, width, height] = box.split(',').map(Number) as [number, number, number, number], k = Math.floor(1500 / files.length / width);
const parts = await Promise.all(files.map(async (f, i) => ({ input: await sharp(f).extract({ left, top, width, height }).resize(width * k, height * k, { kernel: 'nearest' }).toBuffer(), left: i * (width * k + 10), top: 0 })));
await sharp({ create: { width: files.length * (width * k + 10), height: height * k, channels: 3, background: '#fff' } }).composite(parts).png().toFile(out);
