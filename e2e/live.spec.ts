import { execSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { DOINGS, FULL_PRESS, GAMES, GOAL, objectById } from '@s2t/shared';
import { face, fill, free, inside, open, photo, pick, snap, together, walkTo, workSession } from './helpers';
import { coins as purse, getIn, outside, riding, stroll, waits } from './out';
import { cityPlan, unitsNear } from '@s2t/shared/city';

// The published site, exactly as players get it: LIVE=https://… pnpm e2e:live. Two separate browsers, one on a laptop and one on a phone.
const LIVE = process.env.LIVE, coins = async (p: Page) => Number(await p.getByTestId('coins').textContent());
const at = async (p: Page): Promise<[number, number]> => { const { me } = await snap(p); return [me.x, me.z]; };
/** Pictures in the last three seconds, and the slowest twentieth of them. */
const speed = (p: Page) => p.evaluate(() => new Promise<string>((done) => {
  const t: number[] = []; let last = performance.now(); const from = last;
  const go = () => { const now = performance.now(); t.push(now - last); last = now; if (now - from < 3000) requestAnimationFrame(go); else { t.sort((a, b) => a - b); done(`${Math.round((1000 * t.length) / (now - from))} pictures a second, the slowest at ${Math.round(1000 / t[Math.floor(t.length * 0.95)]!)}`); } };
  requestAnimationFrame(go);
}));

test.skip(!LIVE, 'only against the published site');
test('two people on two devices share a home on the published site', async ({ browser }) => {
  test.setTimeout(420_000);
  const t0 = Date.now(), a = await open(browser, 'lite', 'Asia/Kolkata');
  await fill(a, 'Asha', 'Female_Adult_08'); await inside(a);
  console.log(`Asha stands in the house ${((Date.now() - t0) / 1000).toFixed(1)} s after opening the site`);
  const code = (await a.getByTestId('code').textContent())!; expect(code).toMatch(/^[A-Z0-9]{6}$/); await photo(a, 'live-01-code');

  // Ben opens the link on a phone. The code is already filled in.
  const b = await open(browser, 'lite', 'Europe/London', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await b.goto(`/?debug=lite&code=${code}`); await expect(b.getByLabel('Room code')).toHaveValue(code); await photo(b, 'live-02-link');
  await b.getByLabel('Your name').fill('Ben'); await b.locator('input[value=Male_Adult_08]').check({ force: true }); await b.getByLabel('I am 18 or over').check(); await b.getByRole('button', { name: 'Come home' }).tap();
  await expect(b.getByText('You are at the door')).toBeVisible();
  await a.getByRole('button', { name: 'Let them in' }).click(); await inside(b); await b.getByRole('button', { name: 'Got it' }).tap();
  await expect(a.getByTestId('partner')).toHaveText('Ben is home'); await expect(b.getByTestId('partner')).toHaveText('Asha is home');

  // Nobody else gets in.
  const c = await open(browser); await fill(c, 'Cy', 'Male_Adult_04', code); await expect(c.getByRole('alert')).toContainText('does not open a home'); await c.close();

  // How long a step takes to reach the other one.
  await Promise.all([walkTo(a, 25.2, 9.8), walkTo(b, 27.6, 9.8)]);
  const lag: number[] = [];
  for (let i = 0; i < 3; i++) {
    const was = (await snap(b)).partner!.x; await face(a, i % 2 ? 40 : 10, 9.8, 1.5);
    const seen = b.evaluate((x) => new Promise<number>((done) => { const go = () => { const p = (window as unknown as { s2t: { live: { partner: { x: number } } } }).s2t.live.partner; if (Math.abs(p.x - x) > 0.03) done(Date.now()); else requestAnimationFrame(go); }; go(); }), was);
    const moved = await a.evaluate((x) => new Promise<number>((done) => { dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); const go = () => { const p = (window as unknown as { s2t: { live: { me: { x: number } } } }).s2t.live.me; if (Math.abs(p.x - x) > 0.03) done(Date.now()); else requestAnimationFrame(go); }; go(); }), (await at(a))[0]);
    lag.push(await seen - moved); await a.waitForTimeout(500); await a.evaluate(() => { dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); }); await a.waitForTimeout(700);
  }
  console.log(`a step is seen on the other device after ${lag.map((n) => `${n} ms`).join(', ')}`); expect(Math.max(...lag)).toBeLessThan(1200);
  console.log(`laptop: ${await speed(a)}. phone size: ${await speed(b)}`);

  // Chat, both ways.
  await a.keyboard.press('t'); await a.getByRole('textbox').fill('You made it!'); await a.keyboard.press('Enter'); await a.keyboard.press('Escape');
  await b.getByRole('button', { name: 'Chat', exact: true }).tap(); await expect(b.getByText('You made it!')).toBeVisible();
  await b.getByRole('textbox').fill('Home at last'); await b.getByRole('button', { name: 'Send' }).tap(); await b.getByRole('button', { name: 'Close chat' }).tap();
  await a.keyboard.press('t'); await expect(a.getByText('Home at last')).toBeVisible(); await a.keyboard.press('Escape');

  // Work, coins, the shop, a gift.
  const start = await coins(a), ben = walkTo(b, 41.5, 2.6);
  await workSession(a); await expect.poll(() => coins(a)).toBeGreaterThan(start); const earned = await coins(a); console.log(`a session at the desk paid ${earned - start} coins`);
  await a.getByRole('button', { name: 'Get up' }).click(); await free(a);
  await walkTo(a, 38.7, 1.8); await face(a, 38.7, 0.42, 0.9); await a.keyboard.press('e');
  await a.getByRole('button', { name: /^Buy .*[Rr]oses/ }).click(); await expect.poll(() => coins(a)).toBe(earned - 45); await photo(a, 'live-03-shop'); await a.keyboard.press('Escape');
  await ben; await walkTo(a, 42.0, 1.6); await pick(a, 'e', [43.4, 1.6, 0.8], 'Wrap a gift');
  await a.locator('input[name=gift]').first().check(); await a.getByLabel('Write a card').fill('Come home soon'); await a.getByRole('button', { name: 'Wrap it' }).click();
  await walkTo(a, 40.4, 2.6); await face(b, ...(await at(a)));
  await pick(a, 'q', await at(b), 'Give the gift'); await b.getByRole('button', { name: /^Yes/ }).tap(); await together(b);
  await expect(b.getByRole('dialog', { name: /[Rr]oses/ })).toContainText('Come home soon'); await photo(b, 'live-04-gift'); await b.getByRole('button', { name: 'I love it' }).tap(); await expect(a.getByText('They loved the gift.')).toBeVisible();

  // A hug, a penalty, and lifting together.
  await Promise.all([free(a), free(b)]); await Promise.all([walkTo(a, 25.2, 9.8), walkTo(b, 26.3, 9.8)]);
  await pick(a, 'q', await at(b), 'Hug'); await b.getByRole('button', { name: /^Yes/ }).tap(); await together(a); await a.waitForTimeout(900); await Promise.all([photo(a, 'live-05-hug-a'), photo(b, 'live-06-hug-b')]);
  await b.getByRole('button', { name: 'Stop' }).tap(); await Promise.all([free(a), free(b)]);
  await Promise.all([walkTo(a, 24.4, 3.2), walkTo(b, 25.6, 3.3)]);
  await pick(a, 'e', [24.4, 2, 0.02], `${GAMES.penalties.name} together`); await b.getByRole('button', { name: /^Yes/ }).tap();
  await expect(a.locator('.strength')).toBeVisible(); await a.waitForTimeout(2300); await face(a, GOAL.x, 2.8, 0.7); await a.waitForTimeout(300); await a.keyboard.down('Space');
  await a.waitForFunction(() => parseFloat(document.querySelector<HTMLElement>('.strength i')?.style.width ?? '0') > 55, undefined, { polling: 'raf', timeout: FULL_PRESS * 1000 + 4000 }); await a.keyboard.up('Space');
  await b.getByRole('button', { name: 'Dive left' }).tap(); await expect(a.getByTestId('game')).toContainText('Goal'); await expect(b.getByTestId('game')).toContainText('Asha 1'); await photo(b, 'live-07-goal');
  await a.keyboard.press('x'); await Promise.all([free(a), free(b)]);
  const bar = objectById('deadlift_bar')!;
  await Promise.all([walkTo(a, bar.at[0], bar.at[2] - 1.6), walkTo(b, bar.at[0] + 1.6, bar.at[2] - 1.6)]);
  await pick(a, 'e', [bar.at[0], bar.at[2], 0.4], DOINGS.deadlift.together.label); await b.getByRole('button', { name: /^Yes/ }).tap(); await together(a); await a.waitForTimeout(2500); await Promise.all([photo(a, 'live-08-gym-a'), photo(b, 'live-09-gym-b')]);
  console.log(`in the gym, laptop: ${await speed(a)}. phone size: ${await speed(b)}`);
  await a.keyboard.press('x'); await Promise.all([free(a), free(b)]);

  // Closing the page and coming back.
  const was = await coins(a); await a.reload(); await inside(a); await expect(a.getByTestId('partner')).toHaveText('Ben is home'); await expect.poll(() => coins(a)).toBe(was);
});

test('the plan, the remote, running, jumping and a voice chat on the published site', async ({ browser }) => {
  test.setTimeout(420_000);
  type Hooks = { live: { on: Map<string, boolean>; tuned: Map<string, string>; body: Record<string, { air: number } | null>; me: { speed: number }; partner: { speed: number } | null }; sound: { steps: Record<string, number>; bands: Record<string, { playing: unknown }>; state: () => string }; way: { force: string; now: string } };
  const ask = <T>(p: Page, f: (s: Hooks) => T): Promise<T> => p.evaluate(`(${f.toString()})(window.s2t)`);
  /** The highest a number gets in the next moments. */
  const top = (p: Page, f: (s: Hooks) => number, ms: number): Promise<number> => p.evaluate(`new Promise((done) => { const f = ${f.toString()}, end = performance.now() + ${ms}; let m = 0; const go = () => { m = Math.max(m, f(window.s2t)); if (performance.now() < end) requestAnimationFrame(go); else done(m); }; go(); })`);
  const a = await open(browser), b = await open(browser, 'lite', undefined, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await fill(a, 'Asha', 'Female_Adult_08'); await inside(a);
  await fill(b, 'Ben', 'Male_Adult_08', (await a.getByTestId('code').textContent())!); await a.getByRole('button', { name: 'Let them in' }).click(); await inside(b);
  await expect(b.getByTestId('partner')).toHaveText('Asha is home');

  // Ben puts a pin on the living room, and the way there is shown. Asha is asked to come.
  await b.getByRole('button', { name: 'Map', exact: true }).tap(); const box = (await b.getByTestId('plan').locator('[data-room=living_room] rect').first().boundingBox())!;
  await b.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); await expect(b.getByTestId('plan').locator('.beside b')).toHaveText('Living room'); await photo(b, 'live-10-map');
  await b.getByRole('button', { name: 'Ask Asha to come there' }).tap(); await a.getByTestId('meet').getByRole('button', { name: 'Show me the way' }).click(); await expect(a.getByTestId('way')).toContainText('Living room'); await photo(a, 'live-11-way');

  // From one place to another, chosen by name.
  await a.keyboard.press('m'); const plan = a.getByRole('dialog', { name: 'House plan' }); await plan.getByLabel('From where').selectOption('Main kitchen'); await plan.getByLabel('To where').selectOption('Gym');
  await expect(plan.locator('.beside')).toContainText(/Gym\s*\d+ m from Main kitchen/); await photo(a, 'live-13-trip'); await plan.getByRole('button', { name: 'Take the pin away' }).click(); await a.keyboard.press('m');

  // Running and jumping, seen on the other device. Steps are heard on both.
  await Promise.all([walkTo(a, 31, 5.9), walkTo(b, 21.9, 8.4)]); await face(a, 17, 5.9, 1.5);
  const run = [top(a, (s) => s.live.me.speed, 2200), top(b, (s) => s.live.partner?.speed ?? 0, 2700)]; await a.keyboard.down('w'); await a.keyboard.down('Space'); await a.waitForTimeout(1300); await a.keyboard.up('Space'); await a.keyboard.up('w');
  for (const v of await Promise.all(run)) expect(v).toBeGreaterThan(2.7);
  const hop = [top(a, (s) => s.live.body.me?.air ?? 0, 1500), top(b, (s) => s.live.body.partner?.air ?? 0, 2000)]; await a.keyboard.press('Space'); for (const v of await Promise.all(hop)) expect(v).toBeGreaterThan(0.2);
  expect(await ask(b, (s) => s.sound.steps.me!)).toBeGreaterThan(5); expect(await ask(b, (s) => s.sound.steps.partner!)).toBeGreaterThan(5);

  // One television for both.
  await walkTo(a, 21, 8.5); await a.keyboard.press('f'); await a.getByRole('button', { name: /Old love songs/ }).click();
  await expect.poll(() => ask(b, (s) => (s.live.on.get('tv') ? s.live.tuned.get('tv') : ''))).toBe('songs');
  for (const p of [a, b]) { expect(await ask(p, (s) => s.sound.state())).toBe('running'); await expect.poll(() => ask(p, (s) => !!s.sound.bands.tv!.playing)).toBe(true); }
  await photo(a, 'live-12-remote'); await a.keyboard.press('f');

  // Voice, as two browsers would arrange it, and then only by way of the house server.
  for (const force of ['', 'server']) {
    for (const p of [a, b]) await p.evaluate((f) => { (window as unknown as { s2t: Hooks }).s2t.way.force = f; }, force);
    await a.getByTestId('voice').click(); await expect(b.getByTestId('voice')).toHaveText('Asha is in the voice chat. Join'); await b.getByTestId('voice').tap();
    for (const p of [a, b]) { await expect(p.getByTestId('voice')).toHaveText('Mic on', { timeout: 25_000 }); await expect.poll(async () => (await snap(p)).talk, { intervals: [50], timeout: 25_000 }).toBeGreaterThan(0.02); }
    console.log(`voice went ${await ask(a, (s) => s.way.now)}`);
    for (const p of [a, b]) await p.getByRole('button', { name: 'Leave the voice chat' }).click(); await expect(a.getByTestId('voice')).toHaveText('Join voice chat');
  }

  // What was chosen is still on after coming back.
  await b.reload(); await inside(b); await expect.poll(() => ask(b, (s) => (s.live.on.get('tv') ? s.live.tuned.get('tv') : ''))).toBe('songs');

  // Training is good for health, love and trust.
  const score = async (p: Page) => (await p.getByTestId('score').textContent())!.match(/Health (\d+).*love (\d+).*trust (\d+)/)!.slice(1).map(Number), was = [await score(a), await score(b)], bar = objectById('deadlift_bar')!;
  await Promise.all([walkTo(a, bar.at[0], bar.at[2] - 1.6), walkTo(b, bar.at[0] + 1.6, bar.at[2] - 1.6)]);
  await pick(a, 'e', [bar.at[0], bar.at[2], 0.4], DOINGS.deadlift.together.label); await b.getByRole('button', { name: /^Yes/ }).tap(); await together(a);
  for (const [i, p] of [a, b].entries()) { await expect(p.getByTestId('score')).toContainText(/Health \d+ \+[\d.]+, love \d+ \+[\d.]+, trust \d+ \+2/, { timeout: 40_000 }); const now = await score(p); expect(now[0]).toBeGreaterThan(was[i]![0]!); expect(now[2]).toBe(was[i]![2]! + 2); }
  await photo(a, 'live-14-score'); await a.keyboard.press('x'); await Promise.all([free(a), free(b)]);

  // Out of the front door, a look at another home, and back to this one.
  await b.getByRole('button', { name: 'Leave the house' }).tap(); await photo(b, 'live-15-leave'); await b.getByRole('button', { name: 'Take a break' }).tap();
  await expect(b.getByRole('heading', { name: 'You are taking a break' })).toBeVisible(); await expect(a.getByTestId('partner')).toHaveText('Ben is asleep'); await photo(b, 'live-16-left');
  await b.getByRole('button', { name: 'Open another home' }).tap(); await expect(b.getByRole('button', { name: 'I have a room code' })).toBeVisible(); await photo(b, 'live-17-another');
  await b.getByRole('button', { name: 'Back to the home of Ben and Asha' }).tap(); await inside(b); await expect(b.getByTestId('partner')).toHaveText('Asha is home'); await expect(a.getByTestId('partner')).toHaveText('Ben is home');
});

test('out into the city on the published site, one on a laptop and one on a phone', async ({ browser }) => {
  test.setTimeout(420_000);
  const front = await browser.newPage(); await front.goto('/'); await expect(front.getByRole('heading', { name: 'Spill 2 Tea', level: 1 })).toBeVisible(); await expect(front.locator('.flight.on')).toBeVisible({ timeout: 60_000 }); await photo(front, 'live-20-first-page'); await front.close();
  const a = await open(browser), b = await open(browser, 'lite', undefined, { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await fill(a, 'Asha', 'Female_Adult_08'); await inside(a);
  await fill(b, 'Ben', 'Male_Adult_08', (await a.getByTestId('code').textContent())!); await a.getByRole('button', { name: 'Let them in' }).click(); await inside(b); await b.getByRole('button', { name: 'Got it' }).tap();
  await walkTo(a, 41, 20.2); await pick(a, 'e', [41, 21.4, 1.4], 'Kolkata'); await outside(a); await expect(b.getByTestId('partner')).toHaveText('Asha is out in Kolkata');
  await walkTo(b, 41, 20.2); await face(b, 41, 21.4, 1.4); await b.getByRole('button', { name: 'Use', exact: true }).tap(); await b.getByRole('button', { name: 'Go out into Kolkata' }).tap(); await outside(b); await expect(b.getByTestId('partner')).toHaveText('Asha is here with you'); await photo(b, 'live-21-gate');
  console.log(`in the street, laptop: ${await speed(a)}. phone size: ${await speed(b)}`);

  // A walk to the café on the corner, and a coffee on Asha.
  const before = await purse(a), cafe = unitsNear(cityPlan('kolkata'), { x: 110, z: 45 }, 12).find((u) => u.kind === 'cafe')!;
  await stroll(a, 41, 27.4); await stroll(b, 42.4, 27.4); await Promise.all([a, b].map((p, i) => stroll(p, cafe.door.x + 1.4 + i * 0.5, cafe.door.z + (i ? 0.5 : -0.3), 0.8)));
  await a.keyboard.press('e'); await a.getByRole('button', { name: 'Filter coffee for two' }).click(); await b.getByRole('button', { name: /^Yes/ }).tap(); await expect.poll(() => purse(a)).toBe(before - 24); expect(await purse(b)).toBe(300);
  await a.waitForTimeout(2500); await Promise.all([photo(a, 'live-22-coffee-a'), photo(b, 'live-23-coffee-b')]); await a.keyboard.press('x'); await b.getByRole('button', { name: 'Stop' }).tap();

  // Every way of looking, with keys and with a finger.
  await stroll(a, 108.6, 47.5); await stroll(b, 108.6, 49); await a.keyboard.press('g'); await expect(a.getByTestId('views').getByRole('button', { name: 'Behind me' })).toHaveAttribute('aria-pressed', 'true'); await a.waitForTimeout(700); await photo(a, 'live-24-behind');
  const view = b.getByRole('button', { name: 'View' }); await view.tap(); await view.tap(); await expect(view).toContainText('From above'); await b.waitForTimeout(1500); await photo(b, 'live-25-above'); await b.getByRole('button', { name: 'Back to my eyes' }).tap(); await a.keyboard.press('g'); await a.waitForTimeout(1500); await photo(a, 'live-26-above'); await a.keyboard.press('g');

  // A taxi for two, called with the phone.
  await a.keyboard.press('p'); await a.getByRole('button', { name: 'Cabs' }).click(); await a.getByRole('button', { name: /^Ride to/ }).last().click(); await waits(a); await getIn(a); await getIn(b, true); await a.waitForTimeout(1000); await photo(b, 'live-27-taxi');
  await expect(b.getByTestId('journey')).toContainText('to go', { timeout: 15_000 }); for (const p of [a, b]) { await p.getByRole('button', { name: 'Arrive at once' }).click({ timeout: 9000 }); await riding(p, false); }

  // And home again.
  await a.keyboard.press('l'); await a.getByRole('button', { name: 'Be home at once' }).click(); await b.getByRole('button', { name: 'Go home' }).tap(); await b.getByRole('button', { name: 'Be home at once' }).tap(); await inside(a); await expect(a.getByTestId('partner')).toHaveText('Ben is home', { timeout: 40_000 }); await free(a); expect((await snap(a)).room).toBe('entry');
});

test('the house server falls asleep in the middle of a visit, and both are back by themselves', async ({ browser }) => {
  test.skip(!process.env.STOP, 'STOP is the command that puts the server to sleep');
  test.setTimeout(300_000);
  const a = await open(browser), b = await open(browser, 'lite', undefined, { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  await fill(a, 'Asha', 'Female_Adult_08'); await inside(a);
  await fill(b, 'Ben', 'Male_Adult_08', (await a.getByTestId('code').textContent())!); await a.getByRole('button', { name: 'Let them in' }).click(); await inside(b);
  await walkTo(a, 25.2, 9.8); await a.waitForTimeout(32_000); // places are kept every half minute
  const t0 = Date.now(); execSync(process.env.STOP!, { stdio: 'ignore' }); console.log(`asleep after ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  const warned = await a.getByText('Reconnecting…').isVisible(); console.log(`the screen says so: ${warned}`);
  for (const [p, other] of [[a, 'Ben'], [b, 'Asha']] as const) { await expect(p.getByText('Reconnecting…')).toHaveCount(0, { timeout: 120_000 }); await expect(p.getByTestId('partner')).toHaveText(`${other} is home`, { timeout: 60_000 }); }
  console.log(`both together again ${((Date.now() - t0) / 1000).toFixed(1)} s after the stop began`);
  const [x, z] = await at(a); expect(Math.hypot(x - 25.2, z - 9.8)).toBeLessThan(1.5); expect(await coins(a)).toBe(300);
  await a.keyboard.press('t'); await a.getByRole('textbox').fill('Still here?'); await a.keyboard.press('Enter');
  await b.getByRole('button', { name: 'Chat', exact: true }).tap(); await expect(b.getByText('Still here?')).toBeVisible();
});
