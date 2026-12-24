import { expect, test, type Page } from '@playwright/test';
import { FULL_PRESS, GAMES, GOAL, RIM, places, sweet, type GameId, type GameView } from '@s2t/shared';
import { couple, face, free, photo, pick, walkTo } from './helpers';

const game = (p: Page) => p.evaluate(() => { const g = (window as unknown as { s2t: { live: { game: GameView | null } } }).s2t.live.game; return g && { ...g }; });
/** Holds Space until the bar shows the wanted strength, as a person watching it would. */
async function shoot(p: Page, power: number) {
  await p.keyboard.down('Space');
  await p.waitForFunction((w) => { // lets go in the same frame: a trip through the test runner is longer than the green stretch
    if (parseFloat(document.querySelector<HTMLElement>('.strength i')?.style.width ?? '0') < w) return false;
    dispatchEvent(new KeyboardEvent('keyup', { code: 'Space' })); return true;
  }, power * 100 - 1, { polling: 'raf', timeout: FULL_PRESS * 1000 + 4000 });
  await p.keyboard.up('Space');
}
const ready = (p: Page, turn: 'a' | 'b', n: number) => expect.poll(async () => { const g = await game(p); return !!g && g.turn === g[turn] && (turn === 'a' ? g.na : g.nb) === n && !g.shotAt; }, { timeout: 20_000, intervals: [60] }).toBe(true);
const result = (p: Page) => expect.poll(async () => (await game(p))?.result ?? '', { timeout: 12_000, intervals: [40] }).not.toBe('');
async function start(a: Page, b: Page, id: GameId, at: [number, number]) {
  await Promise.all([walkTo(a, at[0], 3.2), walkTo(b, at[0] + 1.2, 3.3)]);
  await pick(a, 'e', [at[0], at[1], 0.02], id === 'one_on_one' ? GAMES[id].name : `${GAMES[id].name} together`);
  await expect(b.getByText(GAMES[id].ask.replace('{name}', 'Asha'))).toBeVisible(); await b.keyboard.press('y');
  await expect(a.getByTestId('game')).toBeVisible(); await expect(b.getByTestId('game')).toBeVisible();
}

test('two people play penalties, one-on-one and free throws, and the score is the same for both', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await start(a, b, 'penalties', [24.4, 2]);
  await ready(a, 'a', 0); await a.waitForTimeout(2200);
  await expect(a.locator('.strength')).toBeVisible(); await face(a, GOAL.x, 2.8, 0.7); await a.waitForTimeout(300); await Promise.all([photo(a, 'g-penalty-kicker'), photo(b, 'g-penalty-keeper')]);
  await shoot(a, 0.6); await b.keyboard.press('a'); await a.waitForTimeout(330); await Promise.all([photo(a, 'g-dive-seen'), photo(b, 'g-dive')]);
  await result(a); expect((await game(b))!.result).toBe('goal'); await expect(a.getByTestId('game')).toContainText('Goal'); await photo(a, 'g-goal');
  await ready(b, 'b', 0); await b.waitForTimeout(2200);
  await face(b, GOAL.x, 2.0, 0.6); await b.waitForTimeout(200); await shoot(b, 0.4); await result(b);
  expect(await game(a)).toMatchObject({ sa: 1, sb: 0, na: 1, nb: 1, result: 'saved' });
  await a.keyboard.press('x'); await Promise.all([free(a), free(b)]); await expect(b.getByTestId('game')).toHaveCount(0);

  await start(a, b, 'one_on_one', [31, 2]); await ready(a, 'a', 0); await a.waitForTimeout(1900);
  await face(a, RIM.x, RIM.z, RIM.y); await a.waitForTimeout(200); await Promise.all([photo(a, 'g-one-a'), photo(b, 'g-one-b')]);
  await shoot(a, sweet(places('one_on_one', 0).shooter)); await a.waitForTimeout(350); await Promise.all([photo(a, 'g-throw-a'), photo(b, 'g-throw-b')]);
  await result(b); expect((await game(b))!.sa).toBe(1); await photo(b, 'g-basket');
  await b.keyboard.press('x'); await Promise.all([free(a), free(b)]);

  await start(a, b, 'free_throws', [31, 2]);
  for (let n = 0; n < 5; n++) for (const [p, who] of [[a, 'a'], [b, 'b']] as const) {
    await ready(p, who, n); await expect(p.locator('.strength')).toBeVisible(); await p.waitForTimeout(500); await face(p, RIM.x, RIM.z, RIM.y);
    await p.waitForTimeout(150); if (n === 1) await photo(who === 'a' ? b : a, `g-watch-${who}`);
    await shoot(p, who === 'b' && n < 2 ? 0.95 : sweet(places('free_throws', n).shooter)); await result(p);
  }
  await expect.poll(async () => !!(await game(a))?.over, { timeout: 8000 }).toBe(true);
  const g = (await game(b))!; expect([g.na, g.nb]).toEqual([5, 5]); console.log(`free throws: ${g.sa} against ${g.sb}`); expect(g.sa).toBeGreaterThan(g.sb);
  await a.waitForTimeout(500); await Promise.all([photo(a, 'g-won'), photo(b, 'g-lost')]);
  await expect(a.getByTestId('game')).toContainText('You won this one'); await expect(b.getByTestId('game')).toContainText('Asha won this one');
  await Promise.all([free(a), free(b)]);
});
