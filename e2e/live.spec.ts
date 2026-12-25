import { execSync } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { DOINGS, FULL_PRESS, GAMES, GOAL, objectById } from '@s2t/shared';
import { face, fill, free, inside, open, photo, pick, snap, together, walkTo, workSession } from './helpers';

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
