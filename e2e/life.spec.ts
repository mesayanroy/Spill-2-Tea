import { expect, test, type Page } from '@playwright/test';
import { TASKS } from '@s2t/shared/work';
import { couple, face, free, inside, open, photo, pick, signIn, snap, together, walkTo } from './helpers';

const coins = async (p: Page) => Number(await p.getByTestId('coins').textContent());
const hearts = async (p: Page) => Number(await p.getByTestId('hearts').textContent());
const at = async (p: Page): Promise<[number, number]> => { const { me } = await snap(p); return [me.x, me.z]; };
const answers = new Map(TASKS.engineer.map((t) => [t.id, t]));

/** Plays both cooking games by reading the screen, as a person would. */
const play = (p: Page) => p.evaluate(() => {
  const key = (type: string) => { dispatchEvent(new KeyboardEvent(type, { code: 'Space', bubbles: true })); }, pressed = new Set<string>();
  let on = false, title = '';
  const pos = (e: Element | null) => parseFloat((e as HTMLElement | null)?.style.left ?? '0');
  const go = () => {
    const track = document.querySelector('.cook .track'), now = pos(track?.querySelector('em') ?? null), t = document.querySelector('.cook b')?.textContent ?? '';
    if (t !== title) { title = t; pressed.clear(); if (on) { on = false; key('keyup'); } }
    if (track?.classList.contains('heat')) { const want = now < pos(track.querySelector('b')) + 13; if (want !== on) { on = want; key(on ? 'keydown' : 'keyup'); } }
    else for (const i of track?.querySelectorAll('i') ?? []) { const x = pos(i); if (now >= x && now > 0 && !pressed.has(`${x}`)) { pressed.add(`${x}`); key('keydown'); key('keyup'); } }
    requestAnimationFrame(go);
  };
  go();
});

test('a new couple works, buys a gift, gives it, cooks, eats, hugs, and finds everything after logging back in', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b, emails } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  const start = await coins(a);

  // Ben goes ahead to the inventory room while Asha works.
  const ben = walkTo(b, 41.5, 2.6);
  await walkTo(a, 10.2, 6.75);
  await face(a, 9.16, 6.75, 0.6);
  await photo(a, '01-desk');
  await pick(a, 'e', [9.16, 6.75, 0.6], 'Start work');
  await expect(a.getByRole('dialog', { name: 'Engineer' })).toBeVisible();
  await photo(a, '02-work');
  for (;;) {
    const form = a.locator('form[data-task]');
    const id = (await form.getAttribute('data-task'))!, t = answers.get(id)!;
    if (t.kind === 'pick') await form.getByRole('radio', { name: t.answer, exact: true }).check({ force: true });
    else for (const [i, item] of t.items.entries()) {
      for (;;) {
        const now = await form.locator('li > span').allTextContents();
        if (now.indexOf(item) <= i) break;
        await form.getByRole('button', { name: `Move up: ${item}`, exact: true }).click();
      }
    }
    const last = await form.getByRole('button', { name: 'Finish the session' }).count();
    await form.locator('button.primary').click();
    if (last) break;
    await expect(form).not.toHaveAttribute('data-task', id);
  }
  await expect(a.getByRole('dialog', { name: /You earned \d+ coins/ })).toBeVisible();
  await photo(a, '03-paid');
  await expect.poll(() => coins(a)).toBeGreaterThan(start);
  const earned = await coins(a);
  await a.getByRole('button', { name: 'Get up' }).click();
  await expect(a.getByText('get up')).toHaveCount(0);

  // The shop and the wrapping table.
  await walkTo(a, 38.7, 1.8);
  await face(a, 38.7, 0.42, 0.9);
  await a.keyboard.press('e');
  await a.getByRole('button', { name: /^Buy .*[Rr]oses/ }).click();
  await expect.poll(() => coins(a)).toBe(earned - 45);
  await photo(a, '04-shop');
  await a.keyboard.press('Escape');
  await ben;
  await walkTo(a, 42.0, 1.6);
  await pick(a, 'e', [43.4, 1.6, 0.8], 'Wrap a gift');
  await a.locator('input[name=gift]').first().check();
  await a.getByLabel('Write a card').fill('Come home soon');
  await photo(a, '05-wrap');
  await a.getByRole('button', { name: 'Wrap it' }).click();
  await walkTo(a, 40.4, 2.6);
  await face(b, ...(await at(a)));
  await b.waitForTimeout(400);
  await photo(b, '06-partner-carrying');
  await pick(a, 'q', await at(b), 'Give the gift');
  await expect(b.getByTestId('asked')).toBeVisible();
  await photo(b, '07-asked');
  await b.keyboard.press('y');
  await together(b);
  await Promise.all([photo(a, '08-give-a'), photo(b, '09-give-b')]);
  await expect(b.getByRole('dialog', { name: /[Rr]oses/ })).toContainText('Come home soon');
  await photo(b, '10-opened');
  await b.getByRole('button', { name: 'I love it' }).click();
  await expect(a.getByText('They loved the gift.')).toBeVisible();

  // Dinner.
  await Promise.all([walkTo(a, 33.3, 15.7), walkTo(b, 34.6, 15.7)]);
  await Promise.all([play(a), play(b)]);
  await pick(a, 'e', [33.35, 17.1, 0.9], 'Cook together');
  await expect(b.getByTestId('asked')).toBeVisible();
  await b.keyboard.press('y');
  await expect(b.locator('.cook')).toBeVisible();
  await b.waitForTimeout(3000);
  await Promise.all([photo(a, '11-cook-a'), photo(b, '12-cook-b')]);
  await expect(a.locator('.cook')).toHaveCount(0, { timeout: 60_000 });
  await Promise.all([walkTo(a, 29.7, 7.8), walkTo(b, 26.1, 7.8)]);
  await photo(b, '13-dish');
  await pick(a, 'e', [28.6, 7.8, 0.7], 'Put the dish here');
  await pick(a, 'e', [27.9, 7.8, 0.75], 'Eat together');
  await expect(b.getByTestId('asked')).toBeVisible();
  await b.keyboard.press('y');
  await b.waitForTimeout(3500);
  await Promise.all([photo(a, '14-eat-a'), photo(b, '15-eat-b')]);
  await expect(b.getByRole('dialog', { name: "How was Asha's cooking?" })).toBeVisible({ timeout: 25_000 });
  await b.getByRole('button', { name: 'I love it' }).click();
  await expect(a.getByText('They loved the meal.')).toBeVisible();
  for (const p of [a, b]) { await p.keyboard.press('x'); await p.waitForTimeout(800); await p.keyboard.press('x'); }

  // A hug, in the open space of the living room.
  await Promise.all([walkTo(a, 25.6, 9.6), walkTo(b, 26.6, 9.6)]);
  const before = await hearts(a);
  await pick(a, 'q', await at(b), 'Hug');
  await expect(b.getByTestId('asked')).toContainText('Asha would like a hug');
  await b.keyboard.press('y');
  await together(a);
  await Promise.all([photo(a, '16-hug-a'), photo(b, '17-hug-b')]);
  await expect.poll(() => hearts(a)).toBeGreaterThan(before);
  await free(a);

  // Out, and back in from a clean browser.
  const was = { coins: await coins(a), hearts: await hearts(a), at: await at(a), love: Number(await a.getByRole('meter', { name: 'Love' }).getAttribute('aria-valuenow')) };
  await a.keyboard.press('b');
  await photo(a, '18-yours');
  await a.getByRole('button', { name: 'Sign out' }).click();
  await expect(a.getByLabel('Your email')).toBeVisible();
  await expect(b.getByTestId('partner')).not.toHaveText('Asha is home');
  const again = await open(browser);
  await signIn(again, emails[0]);
  await inside(again);
  await expect(again.getByTestId('partner')).toHaveText('Ben is home');
  await expect.poll(() => coins(again)).toBe(was.coins);
  expect(await hearts(again)).toBe(was.hearts);
  expect(Math.abs(Number(await again.getByRole('meter', { name: 'Love' }).getAttribute('aria-valuenow')) - was.love)).toBeLessThanOrEqual(1);
  const now = await at(again);
  expect(Math.hypot(now[0] - was.at[0], now[1] - was.at[1])).toBeLessThan(1);
});
