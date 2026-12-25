import { expect, test, type Page } from '@playwright/test';
import { couple, face, free, photo, pick, snap, together, walkTo } from './helpers';

type P = { s2t: { live: { pet: { x: number; z: number; act: string; ball: number }; me: { x: number; z: number }; busy: { me: string; partner: string } }; store: { getState: () => { pet: { name: string; needs: { trust: number; food: number }; tricks: string[]; rules: { text: string }[] } | null } } } };
const pet = (p: Page) => p.evaluate(() => { const { live, store } = (window as unknown as P).s2t, c = store.getState().pet; return { ...live.pet, far: Math.hypot(live.pet.x - live.me.x, live.pet.z - live.me.z), tricks: c?.tricks ?? [], trust: c?.needs.trust ?? 0, name: c?.name ?? '' }; });
async function command(p: Page, text: string) {
  await p.keyboard.press('c');
  await p.getByTestId('command').getByRole('textbox').fill(text);
  await p.keyboard.press('Enter');
}
/** Pets do not always listen. People repeat themselves. */
const until = (p: Page, text: string, act: string) => expect(async () => { await command(p, text); await expect.poll(async () => { const q = await pet(p); return q.act === act && (act !== 'sit' || q.far < 1.8); }, { timeout: 14_000 }).toBe(true); }).toPass({ timeout: 90_000 });

test('a pet moves in with a yes from both, listens to both, and is looked after by both', async ({ browser }) => {
  test.setTimeout(420_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await Promise.all([walkTo(a, 32.4, 6.3), walkTo(b, 34.2, 6.6)]);
  await pick(a, 'e', [32, 4.75, 0.5], 'Bring a pet home');
  await a.getByLabel('A dog').check();
  await a.getByLabel('Name').fill('Biscuit');
  await a.getByRole('button', { name: 'Ask Ben' }).click();
  await expect(b.getByTestId('asked')).toContainText('called Biscuit');
  await b.keyboard.press('y');
  await expect.poll(async () => (await pet(b)).name).toBe('Biscuit');
  await expect(a.getByRole('status')).toContainText('Biscuit');

  await until(a, 'come', 'sit');
  await expect(async () => { if (!(await pet(a)).tricks.includes('come')) await command(a, 'come'); await expect.poll(async () => (await pet(a)).tricks, { timeout: 3000 }).toContain('come'); }).toPass({ timeout: 60_000 });
  await until(a, 'come', 'sit');
  let p = await pet(a);
  await face(a, p.x, p.z, 0.4);
  await a.waitForTimeout(1200);
  await photo(a, 'p-sit');
  await expect.poll(async () => { p = await pet(b); return p.act; }).not.toBe('walk'); // the same dog for both
  await until(b, 'come', 'sit');
  p = await pet(b);
  await walkTo(b, ...(p.far > 1.4 ? [p.x, p.z + 1] as const : [(await snap(b)).me.x, (await snap(b)).me.z] as const));
  p = await pet(b);
  await pick(b, 'e', [p.x, p.z, 0.35], 'Stroke');
  await b.waitForTimeout(1500);
  await Promise.all([photo(b, 'p-stroke'), photo(a, 'p-stroke-seen')]);
  await b.keyboard.press('x'); // someone in the middle of something cannot be asked
  await expect.poll(() => a.evaluate(() => (window as unknown as P).s2t.live.busy.partner)).toBe('');
  await free(b);

  await command(a, 'fetch ball'); // needs more trust than they have
  await expect(a.getByRole('status')).toContainText('opens at trust 25');
  await expect.poll(() => a.evaluate(() => (window as unknown as P).s2t.live.busy.me)).toBe('');

  await Promise.all([walkTo(a, 33.08, 5.0), walkTo(b, 33.72, 5.0)]);
  await pick(a, 'e', [33.4, 4.4, 0.05], 'Feed them together');
  await expect(b.getByTestId('asked')).toBeVisible();
  await b.keyboard.press('y');
  await together(a);
  await a.waitForTimeout(2500);
  await Promise.all([photo(a, 'p-feed-a'), photo(b, 'p-feed-b')]);
  await free(a);
  expect((await pet(a)).trust).toBeGreaterThan(12);

  await a.reload();
  await expect(a.locator('.veil')).toHaveCount(0, { timeout: 45_000 });
  await expect.poll(async () => (await pet(a)).name).toBe('Biscuit');
});
