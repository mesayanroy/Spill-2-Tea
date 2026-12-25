import { expect, test, type Page } from '@playwright/test';
import { couple, free, photo, pick, snap, together, walkTo } from './helpers';

const at = async (p: Page): Promise<[number, number]> => { const { me } = await snap(p); return [me.x, me.z]; };
const over = (p: Page) => p.evaluate(() => !(window as unknown as { s2t: { live: { pair: unknown } } }).s2t.live.pair);

// Standing ones are asked with Q, the rest from the sofa and the bed. X is pressed by the asker and the other in turn.
const STANDING = [['Hug', 'hug'], ['Long hug', 'long_hug'], ['Kiss on the cheek', 'kiss_cheek'], ['Kiss on the forehead', 'kiss_forehead'], ['Kiss', 'kiss'], ['Hold hands', 'hold_hands'], ['Slow dance', 'slow_dance'], ['Dance around', 'dance'], ['High five', 'high_five']] as const;
const LOW = [['Cuddle', 'cuddle'], ['Rest on a shoulder', 'head_on_shoulder'], ['Lie with head in lap', 'lap_rest']] as const;
const BED = [['Sleep cuddled up', 'sleep'], ['Sleep back to back', 'sleep_back']] as const;

/** Milliseconds from pressing X until each of the two begins to let go: whoever pressed it, and the other, a trip over the server away. */
const released = { own: [] as number[], other: [] as number[] };
const middle = (n: number[]) => [...n].sort((x, y) => x - y)[Math.floor(n.length / 2)]!;
async function share(a: Page, b: Page, key: 'q' | 'e', where: [number, number, number?], label: string, id: string, stopper: Page) {
  await pick(a, key, where, label);
  await expect(b.getByTestId('asked')).toBeVisible();
  await b.keyboard.press('y');
  await together(a);
  if (key === 'e' && process.env.SHOTS) await a.waitForTimeout(2200); // blankets settle, eyes turn
  await Promise.all([photo(a, `m-${id}-a`), photo(b, `m-${id}-b`)]);
  const watch = [a, b].map((p) => p.evaluate(() => new Promise<number>((done) => {
    const { live } = (window as unknown as { s2t: { live: { pair: { stopAt: number } | null } } }).s2t;
    const step = () => { if (!live.pair || live.pair.stopAt) done(Date.now()); else setTimeout(step, 4); };
    step();
  })));
  const pressed = await stopper.evaluate(() => new Promise<number>((done) => { addEventListener('keydown', () => { done(Date.now()); }, { once: true }); setTimeout(() => { done(0); }, 5000); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyX', bubbles: true })); }));
  for (const [i, t] of (await Promise.all(watch)).entries()) released[[a, b][i] === stopper ? 'own' : 'other'].push(t - pressed);
  await expect.poll(async () => (await over(a)) && (await over(b)), { timeout: 4000, intervals: [50] }).toBe(true);
}

test('no is always all right, and every moment for two begins with a yes and ends for both on X', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await Promise.all([walkTo(a, 25.2, 9.8), walkTo(b, 26.3, 9.8)]);

  const coins = await a.getByTestId('coins').textContent();
  await pick(a, 'q', await at(b), 'Hug');
  await expect(b.getByTestId('asked')).toBeVisible();
  await b.keyboard.press('n');
  await expect(a.getByText('Not right now. That is all right.')).toBeVisible();
  expect(await over(a)).toBe(true);
  expect(await a.getByTestId('coins').textContent()).toBe(coins);

  for (const [i, [label, id]] of STANDING.entries()) {
    await share(a, b, 'q', await at(b), label, id, i % 2 ? a : b);
    await free(a);
  }
  await Promise.all([walkTo(a, 21.6, 8.45), walkTo(b, 20.4, 8.45)]);
  for (const [i, [label, id]] of LOW.entries()) await share(a, b, 'e', [21, 7.3, 0.5], label, id, i % 2 ? a : b);
  await Promise.all([walkTo(a, 5.2, 8.2), walkTo(b, 5.2, 9.0)]);
  for (const [i, [label, id]] of BED.entries()) await share(a, b, 'e', [6.8, 8.6, 0.5], label, id, i % 2 ? a : b);
  const { own, other } = released;
  console.log(`letting go: own side ${middle(own)} ms, at most ${Math.max(...own)}; other side ${middle(other)} ms, at most ${Math.max(...other)}`);
  // Six games may share one graphics chip here, so one slow picture is no fault. Slow in general would be.
  expect(middle(own)).toBeLessThan(120); expect(middle(other)).toBeLessThan(300); expect(Math.max(...own, ...other)).toBeLessThan(1000);
});
