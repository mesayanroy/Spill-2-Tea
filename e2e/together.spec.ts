import { expect, test, type Page } from '@playwright/test';
import { couple, face, free, inside, photo, snap, walkTo } from './helpers';

type S2T = {
  live: { me: { x: number; y: number; z: number; speed: number; look: number; pitch: number }; partner: { x: number; y: number; z: number; speed: number } | null; tuned: Map<string, string>; on: Map<string, boolean>; busy: { me: string }; talk: { me: number; partner: number }; correct: unknown; clock: number; body: Record<'me' | 'partner', { air: number } | null> };
  sound: { steps: { me: number; partner: number; ball: number }; bands: Record<string, { playing: unknown; last: number }>; gameBand: { playing: unknown }; state: () => string };
  way: { force: string; now: string }; guide: { path: { x: number; z: number }[]; left: number }; store: { getState: () => { goal: { name: string; x: number; z: number } | null; line: string } };
};
const ask = <T>(p: Page, f: (s: S2T) => T): Promise<T> => p.evaluate(`(${f.toString()})(window.s2t)`);
const seen = process.env.SHOTS ? 'full' : 'lite';

test('a pin on the map leads the way, and the other can be asked to come', async ({ browser }) => {
  const { a, b } = await couple(browser, seen);
  await a.keyboard.press('m');
  const plan = a.getByTestId('plan');
  await expect(plan).toBeVisible();
  await photo(a, 'n-map');
  const ballroom = plan.locator('[data-room=ball_room] rect').first(), box = (await ballroom.boundingBox())!;
  await a.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.35);
  await expect(plan.locator('.beside b')).toHaveText('Ball room');
  await expect.poll(() => ask(a, (s) => s.guide.left)).toBeGreaterThan(10);
  await photo(a, 'n-map-pin');
  await a.getByRole('button', { name: 'Show me the way' }).click();
  await expect(a.getByTestId('way')).toContainText(/Ball room\s*\d+ m/);
  const first = await ask(a, (s) => s.guide.path[0]!); await face(a, first.x, first.z, 0.3); await a.waitForTimeout(400);
  await photo(a, 'n-arrows');
  // Ask Ben to come to the same place. He says yes, and gets arrows of his own.
  await a.keyboard.press('m'); await a.getByRole('button', { name: 'Ask Ben to come there' }).click();
  await expect(b.getByTestId('meet')).toContainText('Asha would like you to come. Place: Ball room.');
  await photo(b, 'n-meet');
  await b.getByTestId('meet').getByRole('button', { name: 'Show me the way' }).click();
  await expect(b.getByTestId('way')).toContainText('Ball room');
  const goal = await ask(a, (s) => s.store.getState().goal!);
  await walkTo(a, goal.x, goal.z);
  await expect(a.getByRole('status')).toContainText('You are there: Ball room.');
  expect(await ask(a, (s) => s.store.getState().goal)).toBeNull();
  // Down to the gym, over the stairs, by the names on the plan alone.
  await b.keyboard.press('m'); await b.locator('[data-room=gym]').focus(); await b.keyboard.press('Enter');
  await expect(b.getByTestId('plan').locator('.beside b')).toHaveText('Gym');
  await expect.poll(() => ask(b, (s) => s.guide.left)).toBeGreaterThan(20);
  await b.getByRole('button', { name: 'Take the pin away' }).click();
  await b.getByRole('button', { name: 'Go to Asha' }).click(); await b.keyboard.press('m');
  await expect(b.getByTestId('way')).toContainText('To Asha');
});

test('from one room to another on the map, by keys alone, and out of the front door and back', async ({ browser }) => {
  const { a, b } = await couple(browser, seen);
  await expect(a.getByLabel('Commands')).toContainText('from where to where');
  await a.keyboard.press('m'); const plan = a.getByRole('dialog', { name: 'House plan' });
  await plan.getByLabel('From where').selectOption('Main kitchen'); await plan.getByLabel('To where').selectOption('Gym');
  await expect(plan.locator('.beside')).toContainText(/Gym\s*\d+ m from Main kitchen/); expect(await plan.getByTestId('route').locator('polyline').count()).toBeGreaterThan(1); await photo(a, 'n-map-trip');
  // The arrows lead to the beginning first, and then on.
  await plan.getByRole('button', { name: 'Show me the way' }).click(); await expect(a.getByTestId('way')).toContainText('First to Main kitchen'); await photo(a, 'n-way-first');
  await walkTo(a, 33.3, 15.7); await expect(a.getByTestId('way')).toContainText('Gym'); await expect(a.getByRole('status')).toContainText('Now follow the arrows to Gym.');
  await a.keyboard.press('m'); await expect(plan.getByLabel('From where')).toHaveValue(''); await plan.getByLabel('To where').selectOption('Ben'); await expect(plan.locator('.beside b')).toHaveText('To Ben'); await a.keyboard.press('m'); await expect(plan).toHaveCount(0);
  // Out, and in again to the same place. A second thought is allowed.
  await a.keyboard.press('l'); await a.getByRole('button', { name: 'Stay', exact: true }).click(); await expect(a.getByRole('dialog')).toHaveCount(0);
  const was = await snap(a); await a.keyboard.press('l'); await photo(a, 'n-leave'); await a.getByRole('button', { name: 'Leave', exact: true }).click();
  await expect(a.getByRole('heading', { name: 'You have left the house' })).toBeVisible(); await photo(a, 'n-left'); await expect(b.getByTestId('partner')).toHaveText('Asha is asleep');
  await a.getByRole('button', { name: 'Go back in' }).click(); await inside(a); await expect(a.getByTestId('partner')).toHaveText('Ben is home'); await expect(b.getByTestId('partner')).toHaveText('Asha is home');
  const now = await snap(a); expect(Math.hypot(now.me.x - was.me.x, now.me.z - was.me.z)).toBeLessThan(1.5);
});

test('jumping, running and footsteps, and the other sees and hears them', async ({ browser }) => {
  const { a, b } = await couple(browser, seen);
  await Promise.all([walkTo(a, 32.6, 19.4), walkTo(b, 36.4, 18.4)]);
  // Every step is heard, on both sides: a walk of 8 m there and 8 m back. The first walk after coming in does not count, the sound may still be waking up.
  const heard = () => Promise.all([ask(a, (s) => s.sound.steps.me!), ask(b, (s) => s.sound.steps.partner!)]), before = await heard();
  await walkTo(a, 40.6, 19.4); await walkTo(a, 32.6, 19.4); await a.waitForTimeout(400); const after = await heard(); console.log(`steps over 16 m: ${after[0] - before[0]} heard by the one who walks, ${after[1] - before[1]} by the other`);
  for (const k of [0, 1] as const) expect(after[k] - before[k]).toBeGreaterThan(12);
  await face(a, 43, 19.4); await face(b, 32.6, 19.4, 1);
  const watch = (p: Page, who: 'me' | 'partner', ms: number) => p.evaluate(([who, ms]) => new Promise<{ air: number; speed: number; back: boolean }>((done) => {
    const { live } = (window as unknown as { s2t: S2T }).s2t, out = { air: 0, speed: 0, back: false }, end = performance.now() + ms;
    const go = () => { out.air = Math.max(out.air, live.body[who]?.air ?? 0); out.speed = Math.max(out.speed, live[who]?.speed ?? 0); out.back ||= !!live.correct; if (performance.now() < end) requestAnimationFrame(go); else done(out); }; go();
  }), [who, ms] as const);
  const up = [watch(a, 'me', 1100), watch(b, 'partner', 1100)];
  await a.keyboard.press('Space'); if (process.env.SHOTS) { await b.waitForTimeout(260); await photo(b, 'n-jump'); }
  for (const w of await Promise.all(up)) expect(w.air).toBeGreaterThan(0.2);
  expect((await snap(a)).me.speed).toBe(0);
  const run = [watch(a, 'me', 2300), watch(b, 'partner', 2300)];
  await a.keyboard.down('w'); await a.keyboard.down('Space'); await a.waitForTimeout(900); await photo(b, 'n-run'); await a.waitForTimeout(400); await photo(b, 'n-run2'); await a.keyboard.up('Space'); await a.keyboard.up('w');
  const [own, theirs] = await Promise.all(run);
  expect(own!.speed).toBeGreaterThan(2.9); expect(theirs!.speed).toBeGreaterThan(2.8); expect(own!.back).toBe(false);
  // Measured at half a second. A place is sent again every second, so even a lost step is made good in two.
  await expect.poll(async () => { const [p, q] = await Promise.all([snap(a), snap(b)]); return Math.hypot(p.me.x - q.partner!.x, p.me.z - q.partner!.z); }, { timeout: 3000 }).toBeLessThan(0.1);
});

test('one remote for both: stations, their sound, and music on the speakers', async ({ browser }) => {
  test.setTimeout(150_000);
  const { a, b } = await couple(browser, seen);
  await Promise.all([walkTo(a, 21, 8.5), walkTo(b, 21.9, 8.4)]);
  await a.keyboard.press('f');
  const remote = a.getByRole('dialog', { name: 'Television' });
  await expect(remote).toBeVisible();
  await remote.getByRole('button', { name: 'Turn it on' }).click();
  await face(a, 21, 11.2, 1.2); await face(b, 21, 11.2, 1.2);
  for (const [i, id] of ['sea', 'songs', 'match', 'cartoon', 'kitchen', 'train'].entries()) {
    await a.keyboard.press(String(i + 1));
    await expect.poll(() => ask(b, (s) => (s.live.on.get('tv') ? s.live.tuned.get('tv') : ''))).toBe(id);
    await expect(remote.getByRole('button', { pressed: true })).toHaveCount(1);
    await b.waitForTimeout(700); await photo(b, `n-tv-${id}`);
  }
  await photo(a, 'n-remote');
  for (const p of [a, b]) { expect(await ask(p, (s) => s.sound.state())).toBe('running'); await expect.poll(() => ask(p, (s) => !!s.sound.bands.tv!.playing)).toBe(true); }
  // Notes are sent out by the clock of the house: what one hears last, the other hears at the same moment.
  const notes = (p: Page) => p.evaluate(() => new Promise<number[]>((done) => { const s = (window as unknown as { s2t: S2T }).s2t, out = new Set<number>(), t = setInterval(() => { out.add(Math.round(s.sound.bands.tv!.last * 100)); }, 40); setTimeout(() => { clearInterval(t); done([...out]); }, 4000); }));
  const [na, nb] = await Promise.all([notes(a), notes(b)]);
  expect(na.filter((n) => nb.includes(n)).length).toBeGreaterThan(3);
  // Music on the speakers, and the television goes quiet.
  await a.getByRole('tab', { name: 'Music' }).click(); await a.getByRole('button', { name: /Rainy evening/ }).click();
  await expect.poll(() => ask(b, (s) => [s.live.on.get('tv'), s.live.on.get('speaker_1'), s.live.tuned.get('speaker_1')])).toEqual([false, true, 'rainy']);
  await expect.poll(() => ask(b, (s) => [!!s.sound.bands.tv!.playing, !!s.sound.bands.speaker_1!.playing])).toEqual([false, true]);
  await a.getByRole('dialog', { name: 'Music' }).getByRole('button', { name: 'Turn it off' }).click();
  await expect.poll(() => ask(b, (s) => !!s.sound.bands.speaker_1!.playing)).toBe(false);
  await a.keyboard.press('f'); await expect(a.getByRole('dialog', { name: 'Music' })).toHaveCount(0);
  await face(a, 21.34, 9.06, 0.42); await a.waitForTimeout(300); await photo(a, 'n-remote-on-table');
  await expect(a.getByTestId('looking')).toContainText('Use the remote');
});

test('keeping the ball up, alone and together', async ({ browser }) => {
  const { a, b } = await couple(browser, seen);
  await Promise.all([walkTo(a, 24, 3.1), walkTo(b, 26, 3.2)]);
  await face(a, 24.4, 2.2, 0.1);
  await expect(a.getByTestId('looking')).toContainText('Football');
  await a.evaluate(() => { (window as unknown as { s2t: { wish: (n: string, w: unknown) => void } }).s2t.wish('ask', { action: 'juggle', object: 'turf' }); });
  await b.getByTestId('asked').getByRole('button', { name: /Yes/ }).click();
  await expect.poll(() => ask(a, (s) => s.sound.steps.ball), { timeout: 15_000 }).toBeGreaterThan(3);
  await expect.poll(() => ask(b, (s) => !!s.sound.gameBand.playing)).toBe(true);
  for (let i = 0; i < 3; i++) { await photo(a, `n-juggle-${i}`); await a.waitForTimeout(230); }
  await a.keyboard.press('x'); await free(a); await free(b);
  await a.evaluate(() => { (window as unknown as { s2t: { wish: (n: string, w: unknown) => void } }).s2t.wish('use', { object: 'turf', verb: 'juggle' }); });
  await expect.poll(() => ask(a, (s) => s.live.busy.me)).toBe('juggle');
  await face(b, 24, 2, 0.8); for (let i = 0; i < 4; i++) { await photo(b, `n-juggle-solo-${i}`); await b.waitForTimeout(150); }
  await a.keyboard.press('x'); await free(a);
});

for (const path of ['direct', 'server'] as const) test(`a voice chat that both have joined, ${path === 'direct' ? 'from browser to browser' : 'by way of the server'}`, async ({ browser }) => {
  const { a, b } = await couple(browser);
  for (const p of [a, b]) await p.evaluate((f) => { (window as unknown as { s2t: S2T }).s2t.way.force = f; }, path);
  await expect(a.getByTestId('voice')).toHaveText('Join voice chat');
  await a.getByTestId('voice').click();
  await expect(a.getByTestId('voice')).toHaveText('Voice chat, waiting for Ben');
  await expect(b.getByTestId('voice')).toHaveText('Asha is in the voice chat. Join');
  expect(await ask(b, (s) => s.live.talk.partner), 'nobody is heard before both have joined').toBe(0);
  await b.keyboard.press('v');
  for (const p of [a, b]) { await expect(p.getByTestId('voice')).toHaveText('Mic on', { timeout: 15_000 }); expect(await ask(p, (s) => s.way.now)).toBe(path); await expect.poll(() => ask(p, (s) => s.live.talk.partner), { intervals: [50], timeout: 15_000 }).toBeGreaterThan(0.02); }
  await a.keyboard.press('v'); await expect(a.getByTestId('voice')).toHaveText('Mic muted');
  await expect.poll(async () => { let top = 0; for (let i = 0; i < 25; i++) { top = Math.max(top, await ask(b, (s) => s.live.talk.partner)); await b.waitForTimeout(40); } return top; }, { timeout: 10_000 }).toBeLessThan(0.01);
  await b.getByRole('button', { name: 'Leave the voice chat' }).click();
  await expect(a.getByTestId('voice')).toHaveText('Voice chat, waiting for Ben');
  await expect(b.getByTestId('voice')).toHaveText('Asha is in the voice chat. Join');
});
