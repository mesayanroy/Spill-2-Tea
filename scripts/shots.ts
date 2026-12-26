/**
 * Screenshots through /dev/shot. Needs the web app on BASE (default http://localhost:5173).
 *   pnpm shots                     two views of every room, the plan view and the avatars
 *   pnpm shots name='query' ...    only these, for example  k='room=main_kitchen&view=2&time=day'
 */
import { ROOM_IDS } from '@s2t/shared';
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE ?? 'http://localhost:5173', OUT = process.env.OUT ?? 'docs/shots';
const custom = process.argv.slice(2).map((a) => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] as const);
const jobs: (readonly [string, string])[] = custom.length ? custom : [
  ['plan', 'view=top&time=day'],
  ...ROOM_IDS.flatMap((r) => [1, 2].map((v) => [`${r}_${v}`, `room=${r}&view=${v}&time=golden&open`] as const)),
  ['avatar_pair', 'room=living_room&view=avatar&who=Female_Adult_08,Male_Adult_08'],
  ['avatar_walk', 'room=living_room&view=avatar&who=Female_Adult_01,Male_Adult_06&speed=1.3&yaw=0.9'],
];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', ...(process.env.UNCAP ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [])] });
const t0 = Date.now(), failed: string[] = [];
await Promise.all(Array.from({ length: Math.min(2, jobs.length) }, async (_, worker) => {
  let loaded = false, seen = 0;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  let errors: string[] = [];
  let crash: (e: Error) => void = () => {};
  page.on('pageerror', (e) => { errors.push(e.message); crash(e); });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [name, query] = job;
    errors = [];
    try {
      if (loaded) await page.evaluate((s) => { (window as unknown as { shoot: (q: string) => void }).shoot(s); }, query);
      else { await page.goto(`${BASE}/dev/${process.env.PAGE ?? 'shot'}?${query}`); seen = 0; }
      await Promise.race([ // a crashed page never gets ready, so do not wait for it
        page.waitForFunction((n) => ((window as unknown as { shotReady?: number }).shotReady ?? 0) > n, seen, { timeout: 40_000 }),
        new Promise<never>((_, no) => { crash = no; }),
      ]);
      seen = await page.evaluate('window.shotReady');
      if (!loaded) { await page.waitForLoadState('networkidle'); if (!worker) console.log('gpu', await page.evaluate('window.gpu')); }
      loaded = true;
      await page.screenshot({ path: `${OUT}/${name}.jpg`, type: 'jpeg', quality: 82 });
      const info = await page.evaluate('JSON.stringify({ ...window.shotInfo, gpu: undefined })');
      console.log(name, info, errors.length ? `ERRORS ${[...new Set(errors)].slice(0, 3).join(' | ').slice(0, 500)}` : '');
    } catch (e) { loaded = false; failed.push(name); console.log(name, 'FAILED', (e as Error).message.split('\n')[0], [...new Set(errors)].slice(0, 3).join(' | ').slice(0, 800)); }
  }
}));
await browser.close();
console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s, failed: ${failed.length ? failed.join(', ') : 'none'}`);
process.exit(failed.length ? 1 : 0);
