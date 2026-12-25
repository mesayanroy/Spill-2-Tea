import { expect, test, type Page } from '@playwright/test';
import { HOUR_OF, clockText } from '@s2t/shared';
import { couple, face, photo, walkTo } from './helpers';

type S = { s2t: { live: { tz: string; sky: { hour: number; rain: number; dusk: number; ready: boolean } }; sky: (hour: number | null, rain?: number | null) => void } };
const sky = (p: Page) => p.evaluate(() => { const { live } = (window as unknown as S).s2t; return { ...live.sky, tz: live.tz }; });
const set = (p: Page, hour: number | null, rain: number | null = null) => p.evaluate(([h, r]) => { (window as unknown as S).s2t.sky(h!, r); }, [hour, rain] as const);

test('one house clock for both, the real time of the other, and rain only if they like it', async ({ browser }) => {
  test.setTimeout(180_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite', ['Asia/Kolkata', 'America/New_York']);
  const [sa, sb] = [await sky(a), await sky(b)];
  for (const tz of [sa.tz, sb.tz]) expect(tz, 'the house keeps the time of whoever made it').toMatch(/^Asia\/(Kolkata|Calcutta)$/); // one zone, two names
  expect(Math.abs(sa.hour - sb.hour)).toBeLessThan(0.1);
  // A minute may pass between reading the clock and looking at the screen.
  const near = (zone: string) => new RegExp([-1, 0, 1].map((m) => clockText(Date.now() + m * 60_000, zone)).join('|'));
  await expect(a.getByTestId('times')).toContainText('for Ben'); await expect(a.getByTestId('times')).toContainText(near('America/New_York'));
  await expect(b.getByTestId('times')).toContainText(near('Asia/Kolkata')); await expect(b.getByTestId('times')).toContainText('at home');

  await a.keyboard.press('b');
  const rain = (p: Page) => p.getByRole('checkbox', { name: 'It may rain here now and then' });
  await expect(rain(a)).toBeChecked(); await rain(a).click(); await expect(rain(a)).not.toBeChecked();
  await a.keyboard.press('Escape');
  await b.keyboard.press('b'); await expect(rain(b), 'settled for both').not.toBeChecked();
  await rain(b).click(); await expect(rain(b)).toBeChecked(); await b.keyboard.press('Escape');

  await walkTo(a, 22.9, 9.4); await face(a, 22.95, 11.4, 1.8);
  for (const [name, hour] of Object.entries(HOUR_OF)) {
    await set(a, hour, 0);
    await expect.poll(async () => { const s = await sky(a); return s.ready && s.hour === hour; }, { timeout: 30_000 }).toBe(true);
    if (process.env.SHOTS) { await a.waitForTimeout(700); await photo(a, `sky-${name}`); }
  }
  await set(a, HOUR_OF.day, 1);
  await expect.poll(async () => (await sky(a)).rain).toBe(1);
  expect((await sky(a)).dusk, 'the lamps help when it is grey').toBeGreaterThan(0.6);
  await set(a, null);
  await expect.poll(async () => Math.abs((await sky(a)).hour - (await sky(b)).hour)).toBeLessThan(0.1);
});
