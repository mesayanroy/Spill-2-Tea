/** Two people move in together. Lists every frame longer than 150 ms after each one is inside, and what the page was doing. Needs the game on BASE. */
import { chromium, type Page } from '@playwright/test';
const BASE = process.env.BASE ?? 'http://localhost:4173', look = process.argv[2] ?? '';
const args = ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'];
const browser = await chromium.launch({ channel: 'chrome', args });
const open = async (who: string, avatar: string, code?: string) => {
  const p = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  await p.addInitScript(`{
    const log = window.stalls = []; let last = performance.now(), programs = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram; WebGL2RenderingContext.prototype.linkProgram = function (x) { programs++; return link.call(this, x); };
    let was = 0; const step = () => { const now = performance.now(); if (now - last > 150) log.push([Math.round(now), Math.round(now - last), programs - was, !!document.querySelector('.veil') || !document.querySelector('.hud') ? 'loading' : 'INSIDE']); was = programs; last = now; requestAnimationFrame(step); }; step();
  }`);
  await p.goto(`${BASE}/?debug${look}`);
  await p.getByLabel('Your email').fill(`stall${Date.now()}@example.test`);
  await p.getByRole('button', { name: 'Sign in' }).click();
  await p.getByRole('button', { name: code ? 'I have a room code' : 'Create our home' }).click();
  if (code) await p.getByLabel('Room code').fill(code);
  await p.getByLabel('Your name').fill(who);
  await p.locator(`input[value=${avatar}]`).check({ force: true });
  await p.getByLabel('I am 18 or over').check();
  await p.getByRole('button', { name: code ? 'Come home' : 'Create our home' }).click();
  return p;
};
const report = async (p: Page, who: string) => { for (const [at, ms, programs, where] of await p.evaluate('window.stalls') as [number, number, number, string][]) console.log(who, `at ${(at / 1000).toFixed(1)} s`, `${ms} ms`, `${programs} shaders`, where); };
/** Names the functions that ran longest while the page was stuck. */
const profile = async (p: Page) => {
  const c = await p.context().newCDPSession(p); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 1000 }); await c.send('Profiler.start');
  return async () => {
    const { profile: r } = await c.send('Profiler.stop'), nodes = new Map(r.nodes.map((n) => [n.id, n])), sum = new Map<string, number>();
    r.samples!.forEach((id, i) => { const f = nodes.get(id)!.callFrame, k = `${f.functionName || '(anonymous)'} ${f.url.split('/').at(-1)}:${f.lineNumber}:${f.columnNumber}`; sum.set(k, (sum.get(k) ?? 0) + r.timeDeltas![i]! / 1000); });
    for (const [k, ms] of [...sum].filter(([k]) => !/\((idle|program)\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, 8)) console.log('   ', Math.round(ms), 'ms', k);
  };
};
const a = await open('Asha', 'Female_Adult_08'), code = (await a.getByTestId('code').textContent())!, b = await open('Ben', 'Male_Adult_08', code);
await a.getByRole('button', { name: 'Let them in' }).click({ timeout: 60_000 });
await b.locator('.hud').waitFor({ timeout: 60_000 }); await b.locator('.veil').waitFor({ state: 'detached', timeout: 60_000 });
const stop = await profile(b);
await a.waitForTimeout(Number(process.argv[3] ?? 12_000));
await a.evaluate("window.s2t.goTo('main_kitchen')");
await a.waitForTimeout(12_000);
await stop();
for (const [p, who] of [[a, 'a'], [b, 'b']] as const) { // what an automatic change of quality costs in the middle of a game
  await p.evaluate("window.s2t.store.setState({ quality: window.s2t.store.getState().quality === 'low' ? 'medium' : 'low' })");
  console.log(who, 'changed quality at', ((await p.evaluate('performance.now()') as number) / 1000).toFixed(1), 's');
  await p.waitForTimeout(5000);
}
await report(a, 'a'); await report(b, 'b');
await browser.close();
