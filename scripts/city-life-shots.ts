/**
 * Photographs people, vehicles and animals of the city in /dev/life. Needs the web app on BASE.
 *   OUT=folder pnpm exec tsx scripts/city-life-shots.ts name='show=vehicles&kinds=sedan' ...
 * With SHEET=name all of them also come together in one picture.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:5190', OUT = process.env.OUT ?? 'test-results/life', [W, H] = (process.env.SIZE ?? '1280x720').split('x').map(Number) as [number, number];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), page = await browser.newPage({ viewport: { width: W, height: H } }), errors: string[] = [];
page.on('pageerror', (e) => { errors.push(e.message); }); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
let seen = 0; const taken: string[] = [];
for (const [i, a] of process.argv.slice(2).entries()) {
  const name = a.slice(0, a.indexOf('=')), query = a.slice(a.indexOf('=') + 1);
  try {
    if (i) await page.evaluate((s) => { (window as unknown as { view: (q: string) => void }).view(s); }, query); else await page.goto(`${BASE}/dev/life?${query}`);
    await page.waitForFunction((n) => ((window as unknown as { shotReady?: number }).shotReady ?? 0) > n, seen, { timeout: 40_000 });
    seen = await page.evaluate('window.shotReady');
    await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 88 }); taken.push(`${OUT}/${name}.jpg`);
    console.log(name, await page.evaluate('JSON.stringify(window.shotInfo)'));
  } catch (e) { console.log(name, 'FAILED', (e as Error).message.split('\n')[0]); }
  if (errors.length) { console.log([...new Set(errors)].slice(0, 6).join('\n').slice(0, 2500)); errors.length = 0; }
}
await browser.close();
if (process.env.SHEET && taken.length) {
  const w = 960, h = Math.round((w * H) / W), rows = Math.ceil(taken.length / 2), tiles = await Promise.all(taken.map((f) => sharp(f).resize(w, h).toBuffer()));
  await sharp({ create: { width: w * 2, height: h * rows, channels: 3, background: '#222' } }).composite(tiles.map((input, i) => ({ input, left: (i % 2) * w, top: Math.floor(i / 2) * h }))).jpeg({ quality: 90 }).toFile(`${OUT}/${process.env.SHEET}.jpg`);
}
