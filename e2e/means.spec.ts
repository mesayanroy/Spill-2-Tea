import { expect, test, type Page } from '@playwright/test';
import { YAW, cityPlan, unitsNear, type CityId, type PlaceKind } from '@s2t/shared/city';
import { coins, getIn, outside, riding, stroll, waits, type City } from './out';
import { couple, fill, inside, open, photo, pick, signIn, snap, walkTo } from './helpers';

const wish = (p: Page, name: string, what: unknown) => p.evaluate(([n, w]) => { (window as unknown as { s2t: { wish: (n: string, w: unknown) => void } }).s2t.wish(n as string, w); }, [name, what]);
/** The nearest place of a kind, and where one stands in front of its door. */
const near = (city: CityId, kind: PlaceKind) => { const u = unitsNear(cityPlan(city), { x: 41, z: 30 }, 260).find((q) => q.kind === kind) ?? cityPlan(city).campusFor(kind)!, yaw = YAW[u.front]; return { u, yaw, x: u.door.x + Math.sin(yaw) * 2, z: u.door.z + Math.cos(yaw) * 2 }; };
/** There, by taxi when it is far. */
const there = async (p: Page, city: CityId, at: { x: number; z: number; yaw: number }) => {
  const { me } = await snap(p);
  if (Math.hypot(me.x - at.x, me.z - at.z) > 80) { await wish(p, 'cab', { kind: 'cab', x: at.x, z: at.z, name: 'There' }); await waits(p); await getIn(p); const off = p.getByRole('button', { name: 'Set off now' }); if (await off.isVisible().catch(() => false)) await off.click(); await p.getByRole('button', { name: 'Arrive at once' }).click(); await riding(p, false); }
  await stroll(p, at.x, at.z, 0.8, city); await p.evaluate((yaw) => { (window as unknown as City).s2t.live.me.look = yaw + Math.PI; }, at.yaw);
};
type Cars = { s2t: { live: { cars: Map<string, { x: number; z: number; yaw: number; speed: number; slot: number }>; me: { x: number; z: number; look: number; pitch: number } } } };
const car = (p: Page) => p.evaluate(() => [...(window as unknown as Cars).s2t.live.cars.values()][0] ?? null);

test('out of the door into Haridwar, coins put away in its bank and taken out again', async ({ browser }) => {
  test.setTimeout(200_000);
  const p = await open(browser); await signIn(p); await fill(p, 'Asha', 'Female_Adult_01'); await inside(p);
  await walkTo(p, 41, 20.2); await pick(p, 'e', [41, 21.4, 1.4], 'Go out into the city'); await expect(p.getByRole('button', { name: /^Go out into/ })).toHaveCount(6); await photo(p, 'means-01-cities');
  await p.getByRole('button', { name: 'Go out into Haridwar' }).click(); await outside(p, 'haridwar'); await photo(p, 'means-02-haridwar');
  await there(p, 'haridwar', near('haridwar', 'bank')); await expect(p.getByTestId('looking')).toContainText('bank'); await p.keyboard.press('e'); await p.getByRole('button', { name: 'Open an account' }).click();
  await p.getByRole('tab', { name: 'Fixed deposit' }).click(); const before = await coins(p); await p.getByLabel('Coins').fill('80'); await photo(p, 'means-03-bank'); await p.getByRole('button', { name: /^Put 80/ }).click(); await expect.poll(() => coins(p)).toBe(before - 80);
  await p.getByRole('button', { name: /^Take out 80/ }).first().click(); await expect.poll(() => coins(p)).toBe(before); await photo(p, 'means-04-back');
});

test('a bicycle of our own: bought, ridden, and brought to the garage', async ({ browser }) => {
  test.setTimeout(200_000);
  const p = await open(browser); await signIn(p); await fill(p, 'Asha', 'Female_Adult_01'); await inside(p); await walkTo(p, 41, 20.2); await pick(p, 'e', [41, 21.4, 1.4], 'Kolkata'); await outside(p);
  await there(p, 'kolkata', near('kolkata', 'bikes')); await p.keyboard.press('e'); await p.getByRole('radio', { name: /City bicycle/ }).click(); await photo(p, 'means-10-showroom'); const before = await coins(p); await p.getByRole('button', { name: /Buy it and ride/ }).click();
  await expect.poll(() => car(p)).not.toBeNull(); expect(await coins(p)).toBe(before - 90); const c = (await car(p))!; await stroll(p, c.x + Math.cos(c.yaw) * 1.3, c.z - Math.sin(c.yaw) * 1.3, 0.9);
  await p.evaluate((c) => { const { me } = (window as unknown as Cars).s2t.live; me.look = Math.atan2(c.x - me.x, c.z - me.z); me.pitch = -0.35; }, c); await expect(p.getByTestId('looking')).toContainText('ride'); await p.keyboard.press('e'); await riding(p); await expect(p.getByText('km/h')).toBeVisible();
  await p.keyboard.down('w'); await p.waitForTimeout(2500); await photo(p, 'means-11-riding'); await p.keyboard.up('w'); const on = (await car(p))!; expect(Math.hypot(on.x - c.x, on.z - c.z)).toBeGreaterThan(4);
  await p.keyboard.down('Space'); await expect.poll(async () => Math.abs((await car(p))!.speed)).toBeLessThan(0.3); await p.keyboard.up('Space'); await p.keyboard.press('e'); await riding(p, false);
  await p.keyboard.press('p'); await p.getByRole('button', { name: 'Garage' }).click(); await p.getByRole('button', { name: /^Bring/ }).click(); await expect.poll(async () => (await car(p))!.slot).toBeGreaterThanOrEqual(0); await photo(p, 'means-12-garage');
});

test('one may leave and come back, and when both have left the home has ended', async ({ browser }) => {
  test.setTimeout(150_000);
  const { a, b } = await couple(browser);
  const leave = async (p: Page, name: string) => { const first = p.getByRole('button', { name }); await expect(async () => { if (!(await first.isVisible())) await p.keyboard.press('l'); await expect(first).toBeVisible({ timeout: 1500 }); }).toPass({ timeout: 45_000 }); await first.click(); await p.getByRole('button', { name }).click(); };
  await leave(b, 'Leave the room'); await expect(b.getByRole('heading', { name: 'You have left the room' })).toBeVisible(); await photo(b, 'means-20-left');
  await b.getByRole('button', { name: 'Go back in' }).click(); await inside(b); await expect(a.getByTestId('partner')).toHaveText('Ben is home');
  await leave(b, 'Leave the room'); await expect(b.getByRole('heading', { name: 'You have left the room' })).toBeVisible(); await leave(a, 'End our home');
  await expect(a.getByRole('button', { name: 'Create our home' })).toBeVisible(); await b.getByRole('button', { name: 'Go back in' }).click(); await expect(b.getByRole('button', { name: 'Create our home' })).toBeVisible();
});
