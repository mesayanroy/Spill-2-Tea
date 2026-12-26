import { expect, type Page } from '@playwright/test';
import { cityPlan } from '@s2t/shared/city';
import { footpath } from '../packages/shared/test/path';
import { snap } from './helpers';

/** What the tests of the city share. */
export type City = { s2t: { live: { zone: string; me: { x: number; z: number; look: number; pitch: number }; route: { x: number; z: number }[]; trip: { x0: number; z0: number; comes: number } | null; clock: number; ride: { me: string }; spot: { me: string }; having: { me: string } }; store: { getState: () => { zone: string; cityReady: boolean; life: { coins: number } | null } } } };
/** Out in the street, with the loading picture gone. */
export const outside = async (p: Page, zone = 'kolkata') => { await expect.poll(() => p.evaluate(() => { const g = (window as unknown as City).s2t.store.getState(); return g.cityReady ? g.zone : ''; }), { timeout: 45_000 }).toBe(zone); await expect(p.locator('.veil.town')).toHaveCount(0); };
export const coins = (p: Page) => p.evaluate(() => (window as unknown as City).s2t.store.getState().life!.coins);
/** Walks there in the open, around whatever stands in the way. */
export const stroll = async (p: Page, x: number, z: number, near = 0.7) => {
  const { me } = await snap(p), way = footpath(cityPlan('kolkata'), me, { x, z }, near); expect(way, `a way on foot from ${me.x}, ${me.z} to ${x}, ${z}`).toBeTruthy();
  await p.evaluate((w) => { (window as unknown as City).s2t.live.route = w; }, way!.slice(1));
  await expect.poll(async () => { const s = await snap(p); return s.route === 0 ? 'there' : `${s.route} left at ${s.me.x.toFixed(1)}, ${s.me.z.toFixed(1)}`; }, { timeout: 45_000, intervals: [150] }).toBe('there');
};
export const waits = (p: Page) => expect.poll(() => p.evaluate(() => { const { live } = (window as unknown as City).s2t; return !!live.trip && Date.now() + live.clock > live.trip.comes; }), { timeout: 30_000 }).toBe(true);
export const kerb = (p: Page) => p.evaluate(() => { const t = (window as unknown as City).s2t.live.trip!; return { x: t.x0, z: t.z0 }; });
export const riding = (p: Page, yes = true) => expect.poll(() => p.evaluate(() => !!(window as unknown as City).s2t.live.ride.me), { timeout: 20_000 }).toBe(yes);
/** To the kerb, eyes on the car, and in. With a finger there is a button that says so, with keys a line. */
export const getIn = async (p: Page, finger = false) => {
  const at = await kerb(p), { me } = await snap(p); if (Math.hypot(me.x - at.x, me.z - at.z) > 9) await stroll(p, at.x, at.z, 7);
  await p.evaluate(({ x, z }) => { const { live } = (window as unknown as City).s2t; live.me.look = Math.atan2(x - live.me.x, z - live.me.z); }, at);
  if (finger) { const use = p.getByRole('button', { name: 'Use', exact: true }); await expect(use).toContainText('Get in'); await use.tap(); } else { await expect(p.getByTestId('looking')).toContainText('Get in'); await p.keyboard.press('e'); }
  await riding(p);
};
