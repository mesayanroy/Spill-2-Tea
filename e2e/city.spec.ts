import { expect, test, type Page } from '@playwright/test';
import { airportOf, cityPlan, unitsNear } from '@s2t/shared/city';
import { coins, getIn, outside, riding, stroll, waits, type City } from './out';
import { couple, fill, free, inside, open, photo, pick, signIn, snap, walkTo } from './helpers';

/** Down the stairs behind the roof's door. */
const down = async (p: Page) => { await p.evaluate(() => { (window as unknown as City).s2t.live.route = [{ x: 43, z: 14.8 }, { x: 44.9, z: 14.8 }, { x: 44.9, z: 21.8 }]; }); await expect.poll(async () => (await snap(p)).route, { timeout: 30_000 }).toBe(0); };

test('the first page flies over the city and leads into the game', async ({ browser }) => {
  const c = await browser.newContext(), p = await c.newPage(), bad: string[] = []; p.on('pageerror', (e) => bad.push(e.message));
  await p.goto('/'); await expect(p.getByRole('heading', { name: 'Spill 2 Tea', level: 1 })).toBeVisible();
  await expect(p.locator('.flight.on')).toBeVisible({ timeout: 45_000 });
  for (const q of [0.3, 0.6, 1]) { await p.evaluate((q) => { const e = document.querySelector('.landing')!; e.scrollTop = q * (e.scrollHeight - e.clientHeight); }, q); await p.waitForTimeout(700); }
  await expect(p.getByRole('heading', { name: 'Home by evening' })).toBeInViewport();
  await p.locator('.last').getByRole('button', { name: 'Play' }).click();
  await expect(p.getByLabel('Your email')).toBeVisible(); await photo(p, 'city-landing'); expect(bad).toEqual([]); await c.close();
});

test('two people go out, have a coffee on one of them, take a taxi and go home', async ({ browser }) => {
  test.setTimeout(240_000);
  const { a, b } = await couple(browser);
  for (const p of [a, b]) { await walkTo(p, 41, 20.2); await pick(p, 'e', [41, 21.4, 1.4], 'Go out into the city'); }
  await Promise.all([outside(a), outside(b)]); await expect(a.getByTestId('partner')).toHaveText('Ben is here with you'); await photo(a, 'city-01-gate');
  const before = await coins(a);
  await stroll(a, 41, 27.4); await stroll(b, 42.4, 27.4);
  // The nearest café is on the first corner: a walk, a menu, a treat that the other says yes to.
  const cafe = unitsNear(cityPlan('kolkata'), { x: 110, z: 45 }, 12).find((u) => u.kind === 'cafe')!; await Promise.all([a, b].map((p, i) => stroll(p, cafe.door.x + 1.4 + i * 0.5, cafe.door.z + (i ? 0.5 : -0.3), 0.8)));
  await a.keyboard.press('e'); await photo(a, 'city-02-menu'); await a.getByRole('button', { name: 'Filter coffee for two' }).click(); await expect(b.getByRole('button', { name: /^Yes/ })).toBeVisible(); expect(await coins(a)).toBe(before); await b.keyboard.press('y');
  for (const p of [a, b]) await expect.poll(() => p.evaluate(() => (window as unknown as City).s2t.live.having.me)).toBe('coffee');
  await expect.poll(() => coins(a)).toBe(before - 24); expect(await coins(b)).toBe(before); await a.waitForTimeout(2500); await photo(a, 'city-03-coffee'); await photo(b, 'city-04-coffee');
  for (const p of [a, b]) { await p.keyboard.press('x'); await expect.poll(() => p.evaluate(() => (window as unknown as City).s2t.live.spot.me), { timeout: 20_000 }).toBe(''); }
  // The taxi is called from the phone. Its fare is shown before.
  await stroll(a, 108.6, 47.5); await stroll(b, 108.6, 49); await a.keyboard.press('p'); await a.getByRole('button', { name: 'Cabs' }).click(); const ride = a.getByRole('button', { name: /^Ride to/ }).last(), fare = parseInt(await ride.innerText()); expect(fare).toBeGreaterThan(5); await photo(a, 'city-05-cabs'); await ride.click();
  await waits(a); for (const p of [a, b]) await getIn(p);
  await expect(a.getByTestId('journey')).toBeVisible(); await a.waitForTimeout(1200); await photo(a, 'city-06-taxi');
  const off = a.getByRole('button', { name: 'Set off now' }); if (await off.isVisible().catch(() => false)) await off.click();
  for (const p of [a, b]) { await p.getByRole('button', { name: 'Arrive at once' }).click(); await riding(p, false); }
  await expect.poll(() => coins(a)).toBe(before - 24 - fare); expect(await coins(b)).toBe(before);
  await a.keyboard.press('l'); await a.getByRole('button', { name: 'Be home at once' }).click(); await expect(a.getByTestId('partner')).toHaveText('Ben is out in Kolkata', { timeout: 30_000 });
  await b.keyboard.press('l'); await b.getByRole('button', { name: 'Be home at once' }).click(); await expect(a.getByTestId('partner')).toHaveText('Ben is home', { timeout: 30_000 }); await free(a); expect((await snap(a)).room).toBe('entry');
});

test('a reload finds you where you were, and the roof has a way up and down', async ({ browser }) => {
  test.setTimeout(150_000);
  const p = await open(browser); const email = await signIn(p); await fill(p, 'Asha', 'Female_Adult_01'); await inside(p);
  await walkTo(p, 41, 20.2); await pick(p, 'e', [41, 21.4, 1.4], 'Up to the roof'); await outside(p); expect((await snap(p)).me).toMatchObject({ y: 3.5 }); await photo(p, 'city-10-roof');
  await p.reload(); if (await p.getByLabel('Your email').isVisible({ timeout: 4000 }).catch(() => false)) await signIn(p, email); await outside(p); expect((await snap(p)).me).toMatchObject({ y: 3.5 });
  await down(p); expect((await snap(p)).me).toMatchObject({ y: 0 });
  await p.keyboard.press('m'); await expect(p.getByRole('dialog')).toBeVisible(); await photo(p, 'city-11-map'); await p.keyboard.press('Escape');
  const views = p.getByTestId('views'), pressed = (name: string) => expect(views.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
  await pressed('My eyes'); await p.keyboard.press('g'); await pressed('Behind me'); await p.waitForTimeout(600); await photo(p, 'city-12-behind'); await p.keyboard.press('g'); await pressed('From above'); await p.waitForTimeout(1500); await photo(p, 'city-13-above'); await p.keyboard.press('g'); await pressed('My eyes');
});

test('a flight: ticket, taxi, security, gate, and standing in another city', async ({ browser }) => {
  test.setTimeout(200_000);
  const p = await open(browser), port = airportOf('kolkata')!; await signIn(p); await fill(p, 'Asha', 'Female_Adult_01'); await inside(p);
  const wish = (name: string, what: unknown) => p.evaluate(([n, w]) => { (window as unknown as { s2t: { wish: (n: string, w: unknown) => void } }).s2t.wish(n as string, w); }, [name, what]);
  const go = async (x: number, z: number) => { await p.evaluate((at) => { (window as unknown as City).s2t.live.route = [at]; }, { x, z }); await expect.poll(async () => (await snap(p)).route, { timeout: 45_000 }).toBe(0); };
  await walkTo(p, 41, 20.2); await pick(p, 'e', [41, 21.4, 1.4], 'Go out into the city'); await outside(p); await stroll(p, 41, 27.4);
  const before = await coins(p); await wish('ticket', { to: 'dehradun', by: 'flight', two: false, key: 'e2e-flight' }); await expect.poll(() => coins(p)).toBeLessThan(before);
  await wish('cab', { kind: 'cab', x: port.doors.x, z: port.doors.z + 6, name: 'Airport' }); await waits(p); await getIn(p); await p.getByRole('button', { name: 'Set off now' }).click(); await p.getByRole('button', { name: 'Arrive at once' }).click(); await riding(p, false);
  await stroll(p, port.doors.x, port.doors.z + 6); await go(port.doors.x, port.doors.z - 5); await go(port.security.x, port.security.z + 1.2);
  await p.evaluate(() => { (window as unknown as City).s2t.live.me.look = Math.PI; }); await expect(p.getByTestId('looking')).toContainText('Show the ticket'); await p.keyboard.press('e');
  await go(port.security.x, port.security.z - 3); await go(port.gate.x, port.gate.z + 2); await p.evaluate(() => { (window as unknown as City).s2t.live.me.look = Math.PI; }); await p.keyboard.press('e'); await riding(p);
  // The city changes behind the clouds. Being there must open the eyes again.
  await expect(p.getByTestId('journey')).toContainText('Above the clouds', { timeout: 110_000 }); await p.waitForTimeout(9000); await photo(p, 'city-20-flight');
  await p.getByRole('button', { name: 'Arrive at once' }).click(); await riding(p, false); await outside(p, 'dehradun'); await photo(p, 'city-21-dehradun');
});
