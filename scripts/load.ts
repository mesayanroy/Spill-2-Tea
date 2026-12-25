/** What the page is doing between "Create our home" and standing inside. SLOW=4 makes the processor four times slower, like a phone's. */
import { chromium } from '@playwright/test';
const BASE = process.env.BASE ?? 'http://localhost:4173', slow = Number(process.env.SLOW ?? 1);
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
await page.addInitScript(`{
  window.__name = (f) => f; window.links = 0; const link = WebGL2RenderingContext.prototype.linkProgram; WebGL2RenderingContext.prototype.linkProgram = function (x) { links++; return link.call(this, x); };
  window.stages = []; let was = ''; setInterval(() => { const now = window.s2t?.stage?.() ?? ''; if (now !== was) { stages.push([Math.round(performance.now()), now, links]); was = now; } }, 5);
}`);
await page.goto(`${BASE}/?debug${process.argv[2] ?? ''}`);
await page.getByRole('button', { name: 'Create our home' }).click();
await page.getByLabel('Your name').fill('Load'); await page.locator('input[value=Female_Adult_08]').check({ force: true }); await page.getByLabel('I am 18 or over').check();
const c = await page.context().newCDPSession(page);
if (slow > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: slow });
await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 }); await c.send('Profiler.start');
const t0 = await page.evaluate('performance.now()') as number;
await page.getByRole('button', { name: 'Create our home' }).click();
await page.locator('.hud').waitFor({ timeout: 90_000 }); const hud = await page.evaluate('performance.now()') as number;
await page.locator('.veil').waitFor({ state: 'detached', timeout: 90_000 });
console.log(`hud after ${Math.round(hud - t0)} ms, inside after ${Math.round((await page.evaluate('performance.now()') as number) - t0)} ms`);
for (const [at, stage, links] of await page.evaluate('stages') as [number, string, number][]) console.log(' ', Math.round(at - t0), stage, `${links} shaders`);
const { profile } = await c.send('Profiler.stop'), nodes = new Map(profile.nodes.map((n) => [n.id, n])), up = new Map<number, number>();
for (const n of profile.nodes) for (const k of n.children ?? []) up.set(k, n.id);
const own = new Map<string, number>(), all = new Map<string, number>();
profile.samples!.forEach((id, i) => {
  const ms = (profile.timeDeltas![i] ?? 0) / 1000, seen = new Set<string>(), name = (n: number) => { const f = nodes.get(n)!.callFrame; return `${f.functionName || '(anonymous)'}:${f.lineNumber}`; };
  own.set(name(id), (own.get(name(id)) ?? 0) + ms);
  for (let n: number | undefined = id; n !== undefined; n = up.get(n)) { const k = name(n); if (!seen.has(k)) { seen.add(k); all.set(k, (all.get(k) ?? 0) + ms); } }
});
for (const [title, m, n] of [['own', own, 14], ['with what they call', all, 45]] as const) { console.log(title); for (const [k, ms] of [...m].sort((x, y) => y[1] - x[1]).slice(0, n)) console.log('   ', Math.round(ms), 'ms', k); }
await browser.close();
