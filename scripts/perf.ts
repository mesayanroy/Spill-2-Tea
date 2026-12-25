/** Walks a route through the house at 1080p and reports frame rate, draw calls and triangles. Needs the game on BASE and its server. */
import { chromium } from '@playwright/test';
const BASE = process.env.BASE ?? 'http://localhost:5173';
const ROUTE = process.argv[3]?.split(',') ?? ['main_kitchen', 'studio', 'living_room', 'indoor_games', 'living_room', 'stairs_e', 'passage_s', 'ball_room'];
type Hook = { live: { route: unknown[]; room: string | null; frames: number }; goTo: (r: string) => number; info: () => { calls: number; triangles: number; geometries: number; textures: number } };
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.addInitScript('window.__name = (f) => f'); // tsx wraps named functions with this helper
let bytes = 0;
page.on('requestfinished', (r) => { void r.sizes().then((z) => { bytes += z.responseBodySize; }).catch(() => {}); });
await page.goto(`${BASE}/?debug&quality=${process.argv[2] ?? 'medium'}&set=${process.argv[4] ?? ''}`);
await page.getByLabel('Your email').or(page.getByRole('button', { name: 'Create our home' })).waitFor();
if (await page.getByLabel('Your email').count()) { await page.getByLabel('Your email').fill(`perf${Date.now()}@example.test`); await page.getByRole('button', { name: 'Sign in' }).click(); } // without accounts there is nothing to sign in to
await page.getByRole('button', { name: 'Create our home' }).click();
await page.getByLabel('Your name').fill('Perf');
await page.locator('input[value=Female_Adult_08]').check({ force: true });
await page.getByLabel('I am 18 or over').check();
const t0 = Date.now();
await page.getByRole('button', { name: 'Create our home' }).click();
await page.locator('.hud').waitFor({ timeout: 40_000 });
await page.locator('.veil').waitFor({ state: 'detached', timeout: 40_000 });
console.log(`standing in the house after ${((Date.now() - t0) / 1000).toFixed(1)} s, ${(bytes / 1e6).toFixed(1)} MB downloaded`);
await page.waitForTimeout(2500);
for (const room of ROUTE) {
  const r = await page.evaluate((to) => new Promise<{ fps: number; low: number; calls: number; tris: number }>((done) => {
    const s = (window as unknown as { s2t: Hook }).s2t, times: number[] = [];
    let last = performance.now(), calls = 0, tris = 0;
    const start = last;
    s.goTo(to);
    const step = () => {
      const now = performance.now();
      times.push(now - last); last = now;
      const i = s.info(); calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles);
      if ((s.live.route.length && now - start < 15_000) || now - start < 1500) requestAnimationFrame(step);
      else { times.sort((a, b) => a - b); done({ fps: 1000 * times.length / (now - start), low: 1000 / times[Math.floor(times.length * 0.95)]!, calls, tris }); }
    };
    requestAnimationFrame(step);
  }), room);
  console.log(room.padEnd(14), `${r.fps.toFixed(0)} fps, slowest 5% at ${r.low.toFixed(0)} fps, up to ${r.calls} calls, ${(r.tris / 1000).toFixed(0)}k triangles`);
}
await browser.close();
