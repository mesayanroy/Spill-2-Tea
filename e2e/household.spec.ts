import { expect, test, type Page } from '@playwright/test';
import { DRIVE, objectById, toHouse } from '@s2t/shared';
import { couple, face, free, inside, photo, pick, together, walkTo } from './helpers';

type S = { s2t: { live: { on: Map<string, boolean>; busy: { me: string }; carry: { me: string }; since: { me: number }; clock: number; things: Map<string, { kind: string; what: string; place: string }> } } };
const things = (p: Page) => p.evaluate(() => [...(window as unknown as S).s2t.live.things.values()].map((t) => `${t.kind} ${t.what} ${t.place}`));
const busy = (p: Page) => p.evaluate(() => (window as unknown as S).s2t.live.busy.me);
const lit = (p: Page, id: string) => p.evaluate((i) => (window as unknown as S).s2t.live.on.get(i), id);
/** Waits until they have been busy for this long. */
const into = (p: Page, seconds: number) => expect.poll(() => p.evaluate(() => { const { live } = (window as unknown as S).s2t; return (Date.now() + live.clock - live.since.me) / 1000; }), { intervals: [40] }).toBeGreaterThan(seconds);
const front = (id: string, away = 0.8, side = 0): [number, number] => { const o = objectById(id)!, [x, , z] = toHouse(o, [side, 0, o.model.size[2] / 2 + away]); return [x, z]; };
const at = (id: string, y?: number): [number, number, number] => { const o = objectById(id)!; return [o.at[0], o.at[2], y ?? o.at[1] + o.model.size[1] * 0.6]; };
const look = process.env.SHOTS ? 'full' : 'lite';

test('bought things are carried, placed, seen by both, and still there tomorrow', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await couple(browser, look);
  await Promise.all([walkTo(a, 38.7, 1.8), walkTo(b, 41.8, 1.2)]);
  await pick(a, 'e', at('shop_terminal', 0.9), 'Browse the shop');
  await a.getByRole('tab', { name: 'Furniture' }).click();
  await a.getByRole('button', { name: /^Buy Floor cushion/ }).click();
  await photo(a, 'h-shop');
  await a.getByRole('tab', { name: 'Art' }).click();
  await a.getByRole('button', { name: /^Buy Print of the sea/ }).click();
  await a.keyboard.press('Escape');
  await walkTo(a, ...front('inventory_shelf'));
  await pick(a, 'e', at('inventory_shelf', 1.1), 'Take something out');
  await a.getByRole('button', { name: 'Take out Floor cushion' }).click();
  await expect.poll(() => things(b)).toContain('item floor_cushion ');
  await face(b, ...front('inventory_shelf'), 1);
  await b.waitForTimeout(500);
  await photo(b, 'h-parcel');
  await walkTo(a, 40, 2);
  await face(a, 40.0, 3.6, 0.1);
  await photo(a, 'h-preview');
  await pick(a, 'e', [40, 3.4, 0.1], 'Put it here');
  await expect.poll(() => things(b)).toContain('item floor_cushion floor');
  await photo(a, 'h-placed');
  await walkTo(a, ...front('inventory_shelf'));
  await pick(a, 'e', at('inventory_shelf', 1.1), 'Take something out');
  await a.getByRole('button', { name: 'Take out Print of the sea' }).click();
  await expect.poll(() => a.evaluate(() => (window as unknown as S).s2t.live.carry.me)).not.toBe('');
  await walkTo(a, 42.5, 1.9);
  await face(a, 42.5, 0, 1.6);
  await photo(a, 'h-hang');
  await pick(a, 'e', [42.5, 0, 1.6], 'Hang it here');
  await expect.poll(() => things(b)).toContain('item sea_print floor');
  await a.waitForTimeout(300);
  await photo(a, 'h-hung');
  await b.reload();
  await inside(b);
  await expect.poll(async () => (await things(b)).sort()).toEqual(['item floor_cushion floor', 'item sea_print floor']);
  await walkTo(b, DRIVE.x + 2.8, DRIVE.z - 0.6);
});

test('a note on the fridge, a cake, the dishwasher and a table by candlelight', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await couple(browser, look);
  await Promise.all([walkTo(a, 33.35, 15.7), walkTo(b, 31.8, 15.9)]);
  await pick(b, 'e', at('fridge', 1.2), 'Leave a note');
  await b.getByLabel('A few words').fill('There is lemon cake if you are quick');
  await photo(b, 'h-writing');
  await b.getByRole('button', { name: 'Leave it here' }).click();
  await expect.poll(() => things(a)).toEqual(['note  fridge']);
  await face(b, ...at('fridge', 1.2));
  await b.waitForTimeout(300);
  await photo(b, 'h-note');
  await pick(b, 'e', at('fridge', 0.9), 'Open the fridge');
  await b.waitForTimeout(1200);
  await photo(b, 'h-fridge');
  await expect.poll(() => lit(a, 'fridge')).toBe(true);
  await pick(b, 'e', at('fridge', 0.9), 'Close the fridge');

  await pick(a, 'e', at('stove', 0.8), 'Bake a lemon cake');
  await expect.poll(() => busy(a)).toBe('bake');
  await walkTo(b, 32.0, 14.9);
  await face(b, 33.35, 16.5, 0.7);
  for (const [n, t] of [['1', 1.6], ['2', 2.6], ['3', 9], ['4', 13.9], ['5', 15]] as const) { await into(a, t); await Promise.all([photo(a, `h-bake-a${n}`), photo(b, `h-bake-b${n}`)]); }
  await expect.poll(() => busy(a), { timeout: 20_000 }).toBe('');
  await expect.poll(() => things(b)).toContain('dish lemon_cake ');
  await a.waitForTimeout(500);
  await photo(b, 'h-cake');

  await walkTo(b, 26.1, 7.8);
  await pick(b, 'e', [27.9, 7.5, 0.72], 'Set the table');
  await pick(b, 'e', [27.25, 7.8, 0.9], 'Light the candles');
  await expect.poll(() => lit(a, 'candles')).toBe(true);
  await walkTo(a, 29.7, 7.8);
  await pick(a, 'e', [28.7, 7.8, 0.72], 'Put the dish here');
  await a.waitForTimeout(1200);
  await Promise.all([photo(a, 'h-table-a'), photo(b, 'h-table-b')]);
  await pick(b, 'e', [27.9, 7.5, 0.72], 'Eat together');
  await expect(a.getByTestId('asked')).toBeVisible();
  await a.keyboard.press('y');
  await together(b);
  await b.waitForTimeout(2500);
  await Promise.all([photo(a, 'h-dinner-a'), photo(b, 'h-dinner-b')]);
  await expect(b.getByRole('dialog', { name: /cooking/ })).toBeVisible({ timeout: 25_000 });
  for (const p of [a, b]) { await p.keyboard.press('Escape'); await expect(async () => { await p.keyboard.press('x'); await free(p, 700); }).toPass({ timeout: 15_000 }); } // one X ends the meal, one more gets up

  await Promise.all([walkTo(a, ...front('fridge', 0.9)), walkTo(b, 32.5, 15.6)]);
  await pick(a, 'e', at('fridge', 1.35), 'Read it');
  await expect(a.getByRole('dialog', { name: 'From Ben' })).toContainText('There is lemon cake');
  await photo(a, 'h-read');
  await a.getByRole('button', { name: 'Keep it' }).click();
  await pick(b, 'e', at('counter_left', 0.8), 'Load the dishwasher');
  await expect.poll(() => busy(b)).toBe('load');
  await into(b, 2.4);
  await Promise.all([photo(b, 'h-load'), face(a, 32.5, 16.6, 0.6).then(() => photo(a, 'h-load-a'))]);
  await expect.poll(() => things(a), { timeout: 15_000 }).toEqual([]);
  await expect.poll(() => lit(a, 'counter_left')).toBe(true);
});

test('a meeting at the desk, a light show, and an evening in bed', async ({ browser }) => {
  test.setTimeout(240_000);
  const { a, b } = await couple(browser, look);
  await Promise.all([walkTo(a, 10.2, 6.75), walkTo(b, 17, 19)]);
  await pick(a, 'e', at('desk_chair_1', 0.6), 'Join a meeting');
  await expect.poll(() => busy(a)).toBe('meeting');
  await walkTo(b, ...front('party_lights', 0.9));
  await pick(b, 'e', at('party_lights', 0.8), 'Start the light show');
  await expect.poll(() => lit(a, 'party_lights')).toBe(true);
  await walkTo(b, 20.5, 18.5);
  await face(b, 15, 18.6, 1.3);
  await b.waitForTimeout(1800);
  await Promise.all([photo(a, 'h-meeting'), photo(b, 'h-lights')]);
  await a.keyboard.press('x'); await a.keyboard.press('x');
  await free(a);
  await Promise.all([walkTo(a, 5.0, 8.0), walkTo(b, 5.0, 9.2)]);
  await pick(a, 'e', at('main_bed', 0.6), 'Cuddle in bed');
  await expect(b.getByTestId('asked')).toBeVisible();
  await b.keyboard.press('y');
  await together(a);
  await a.waitForTimeout(3000);
  await Promise.all([photo(a, 'h-bed-a'), photo(b, 'h-bed-b')]);
  await b.keyboard.press('x');
  await free(a);
});
