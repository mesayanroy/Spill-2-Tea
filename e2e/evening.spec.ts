import { expect, test, type Page } from '@playwright/test';
import { DOINGS } from '@s2t/shared';
import { couple, face, free, photo, pick, together, walkTo } from './helpers';

type S = { s2t: { live: { busy: { me: string }; carry: { me: string }; on: Map<string, boolean>; seat: { partner: string }; things: Map<string, { what: string; place: string }> } } };
const live = <T,>(p: Page, f: (l: S['s2t']['live']) => T) => p.evaluate(`(${f.toString()})(window.s2t.live)`) as Promise<T>;

test('a painting for the wall, a film on the big screen, tea for two, and one goes to sleep', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await Promise.all([walkTo(a, 32.6, 9.95), walkTo(b, 28.4, 5.9)]);
  await pick(a, 'e', [32.6, 9.12, 1.1], DOINGS.paint_picture.label);
  await pick(b, 'e', [28.45, 4.16, 1.9], 'Bring the screen down');
  await expect.poll(() => live(a, (l) => l.on.get('film_screen'))).toBe(true);
  await b.waitForTimeout(700); await photo(b, 'n-coming-down');
  await walkTo(b, 28.4, 8.9); await face(b, 28.45, 4.16, 1.6); await b.waitForTimeout(1500); await photo(b, 'n-screen');
  await face(b, 28.45, 7.0, 2.7); await b.waitForTimeout(300); await photo(b, 'n-projector');
  await expect.poll(() => live(a, (l) => l.carry.me), { timeout: 30_000 }).not.toBe('');
  await photo(a, 'n-painted');
  await walkTo(a, 33.75, 10.4); await face(a, 33.75, 8.75, 1.6);
  await pick(a, 'e', [33.75, 8.75, 1.6], 'Hang it here');
  await expect.poll(() => live(b, (l) => [...l.things.values()].map((t) => `${t.what} ${t.place}`))).toEqual(['painting_1 floor']);
  await a.waitForTimeout(400); await photo(a, 'n-hung');

  await Promise.all([walkTo(a, 13.4, 5.2), walkTo(b, 14.3, 5.2)]);
  await pick(a, 'e', [13.8, 4.39, 1.0], 'Tea together');
  await expect(b.getByText('Asha is making tea for two')).toBeVisible(); await b.keyboard.press('y');
  await together(a); await a.waitForTimeout(2200); await Promise.all([photo(a, 'n-tea-a'), photo(b, 'n-tea-b')]);
  await Promise.all([free(a, 30_000), free(b, 30_000)]);

  await b.close();
  await expect(a.getByTestId('partner')).toHaveText('Ben is asleep', { timeout: 60_000 });
  expect(await live(a, (l) => l.seat.partner)).toBe('main_bed/right');
  await walkTo(a, 5.2, 8.6); await face(a, 7.2, 9.0, 0.7); await a.waitForTimeout(1500); await photo(a, 'n-asleep');
  await walkTo(a, 5.0, 9.6); await face(a, 5.8, 8.9, 0.5); await a.waitForTimeout(400); await photo(a, 'n-asleep-feet');
  await walkTo(a, 6.9, 10.4); await face(a, 7.4, 9.0, 0.75); await a.waitForTimeout(800); await photo(a, 'n-asleep-near');
});
