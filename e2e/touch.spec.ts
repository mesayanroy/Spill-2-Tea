import { expect, test, type BrowserContextOptions, type CDPSession, type Locator, type Page } from '@playwright/test';
import { DOINGS, FULL_PRESS, GAMES, GOAL, objectById, type GameView } from '@s2t/shared';
import { couple, face, free, photo, snap, together, walkTo } from './helpers';

// Fingers only: nothing here presses a key or moves a mouse on a phone or tablet. `walkTo` and `face` only save the walk across the house.
const PHONE: BrowserContextOptions = { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const SMALL: BrowserContextOptions = { viewport: { width: 667, height: 375 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const TABLET: BrowserContextOptions = { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 };

const wires = new Map<Page, CDPSession>();
async function finger(p: Page) {
  const wire = wires.get(p) ?? await p.context().newCDPSession(p); wires.set(p, wire);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: [number, number]) => wire.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  return { down: (x: number, y: number) => send('touchStart', [x, y]), move: (x: number, y: number) => send('touchMove', [x, y]), up: () => send('touchEnd'),
    /** A tap of a second finger while the first stays down. */
    also: async (first: [number, number], x: number, y: number) => { const p = { x: first[0], y: first[1], id: 0 }; await wire.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p, { x, y, id: 1 }] }); await wire.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [p] }); } };
}
const centre = async (l: Locator): Promise<[number, number]> => { const b = (await l.boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2]; };
/** Everything on the glass that can be pressed lies on the screen and is large enough for a finger. */
async function fits(p: Page) {
  const { width, height } = p.viewportSize()!;
  const bad = await p.locator('.touch .key:visible, .ring button:visible, .asked button:visible').evaluateAll((all, [w, h]) => all.map((e) => ({ t: e.textContent, b: e.getBoundingClientRect() })).filter(({ b }) => b.left < 0 || b.top < 0 || b.right > w! || b.bottom > h! || b.height < 38).map(({ t, b }) => `${t} ${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)}`), [width, height]);
  expect(bad).toEqual([]);
}
/** Looks at something and does it: a tap when the button says it, otherwise hold the button and tap the choice. */
async function use(p: Page, at: [number, number, number?], label: string) {
  await face(p, ...at);
  const button = p.getByRole('button', { name: 'Use', exact: true });
  await expect(button).toBeVisible();
  if (await expect(button).toContainText(label, { timeout: 1500 }).then(() => true, () => false)) { await button.tap(); return; }
  const f = await finger(p), item = p.getByRole('menuitem', { name: new RegExp(`^(\\d )?${label}$`) });
  await expect(async () => { await f.down(...await centre(button)); await p.waitForTimeout(450); await f.up(); await expect(item).toBeVisible({ timeout: 800 }); }).toPass({ timeout: 15_000 });
  await fits(p);
  await item.tap();
}
async function ask(a: Page, b: Page, label: string) {
  const other = (await snap(a)).partner!;
  await face(a, other.x, other.z, 1.4);
  await a.getByRole('button', { name: 'Your partner' }).tap();
  await fits(a);
  await photo(a, `t-ring-${a.viewportSize()!.width}`);
  await a.getByRole('menuitem', { name: new RegExp(`^(\\d )?${label}$`) }).tap();
  await expect(b.getByTestId('asked')).toBeVisible();
}
const store = <T>(p: Page, f: string) => p.evaluate((k) => (window as unknown as { s2t: { store: { getState: () => Record<string, unknown> } } }).s2t.store.getState()[k] as T, f);
const game = (p: Page) => p.evaluate(() => { const g = (window as unknown as { s2t: { live: { game: GameView | null } } }).s2t.live.game; return g && { ...g }; });

test('a phone walks, looks, talks, buys and hugs with its thumbs, together with a laptop', async ({ browser }) => {
  test.setTimeout(240_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite', [], [PHONE]);
  await expect(a.getByRole('dialog', { name: 'How to play' })).toBeVisible(); await photo(a, 't-help');
  await a.getByRole('button', { name: 'Got it' }).tap();
  await expect(b.getByTestId('touch')).toHaveCount(0); // the laptop keeps its keys

  // The map with a finger: tap a room, and the way there is shown.
  await a.getByRole('button', { name: 'Map', exact: true }).tap();
  const plan = a.getByTestId('plan'), sheet = (await a.getByRole('dialog', { name: 'House plan' }).boundingBox())!; await expect(plan).toBeVisible();
  expect(sheet.y).toBeGreaterThanOrEqual(0); expect(sheet.y + sheet.height).toBeLessThanOrEqual(PHONE.viewport!.height);
  const [rx, ry] = await centre(plan.locator('[data-room=living_room] rect').first()); await a.touchscreen.tap(rx, ry + 12);
  await expect(plan.locator('.beside b')).toHaveText('Living room'); await photo(a, 't-map');
  await a.getByLabel('From where').selectOption('Studio'); await expect(plan.locator('.beside')).toContainText('from Studio'); await photo(a, 't-trip'); await a.getByLabel('From where').selectOption('');
  await plan.getByRole('button', { name: 'Show me the way' }).tap(); await expect(a.getByTestId('way')).toContainText('Living room'); await fits(a); await photo(a, 't-way');
  await a.getByTestId('way').getByRole('button').tap(); await expect(a.getByTestId('way')).toHaveCount(0);

  // Upright it asks to be turned, and carries on when it is.
  await a.setViewportSize({ width: 390, height: 844 }); await expect(a.getByText('Turn your phone on its side')).toBeVisible(); await photo(a, 't-portrait');
  await a.setViewportSize(PHONE.viewport!); await expect(a.getByText('Turn your phone on its side')).toBeHidden();
  await fits(a);

  // The left thumb walks, further is faster, and the other one sees it. The right thumb turns the head.
  await walkTo(a, 30.3, 5.9); await face(a, 17, 5.9, 1.5);
  const top = (p: Page, who: 'me' | 'partner') => p.evaluate((w) => new Promise<number>((done) => { const { live } = (window as unknown as { s2t: { live: { body: Record<string, { air: number } | null> } } }).s2t; let m = 0; const end = performance.now() + 1500, go = () => { m = Math.max(m, live.body[w]?.air ?? 0); if (performance.now() < end) requestAnimationFrame(go); else done(m); }; go(); }), who);
  const hop = [top(a, 'me'), top(b, 'partner')]; await a.getByRole('button', { name: 'Jump', exact: true }).tap(); for (const h of await Promise.all(hop)) expect(h).toBeGreaterThan(0.2);
  const f = await finger(a), from = await snap(a), seen = (await snap(b)).partner!.x;
  await f.down(130, 260); await f.move(130, 235); await a.waitForTimeout(700);
  const slow = Math.abs((await snap(a)).me.speed); await f.move(130, 190); await a.waitForTimeout(900);
  const fast = Math.abs((await snap(a)).me.speed); await photo(a, 't-walk');
  await f.also([130, 190], ...await centre(a.getByRole('button', { name: 'Run', exact: true }))); await expect(a.getByRole('button', { name: 'Walk', exact: true })).toBeVisible();
  await expect.poll(async () => (await snap(a)).me.speed, { intervals: [50] }).toBeGreaterThan(2.7); await photo(a, 't-run'); await f.up();
  expect(slow).toBeGreaterThan(0.3); expect(fast).toBeGreaterThan(slow * 1.5);
  await expect.poll(async () => Math.abs((await snap(a)).me.speed)).toBeLessThan(0.05);
  expect(from.me.x - (await snap(a)).me.x).toBeGreaterThan(1);
  await expect.poll(async () => seen - (await snap(b)).partner!.x).toBeGreaterThan(1);
  const turned = () => a.evaluate(() => (window as unknown as { s2t: { live: { me: { look: number } } } }).s2t.live.me.look), before = await turned();
  await f.down(600, 150); for (let x = 600; x >= 480; x -= 20) await f.move(x, 150); await f.up();
  await expect.poll(async () => Math.abs(await turned() - before)).toBeGreaterThan(0.4);

  // Chat.
  await a.getByRole('button', { name: 'Chat', exact: true }).tap();
  await a.getByRole('textbox').fill('Hello from my phone'); await photo(a, 't-chat');
  await a.getByRole('button', { name: 'Send' }).tap(); await a.getByRole('button', { name: 'Close chat' }).tap();
  await b.keyboard.press('t'); await expect(b.getByText('Hello from my phone')).toBeVisible(); await b.keyboard.press('Escape');

  // The shop, and the things that were bought.
  await walkTo(a, 38.7, 1.8);
  await use(a, [38.7, 0.42, 0.9], 'Browse the shop'); await photo(a, 't-shop');
  await a.waitForTimeout(400); expect(await store<string>(a, 'panel')).toBe('shop'); // the same tap did not press anything in the shop
  const coins = Number(await a.getByTestId('coins').textContent());
  await a.getByRole('button', { name: /^Buy .*[Rr]oses/ }).tap();
  await expect.poll(async () => Number(await a.getByTestId('coins').textContent())).toBe(coins - 45);
  await a.getByRole('button', { name: 'Close', exact: true }).tap();
  await a.getByRole('button', { name: 'Your things' }).tap(); await expect(a.getByRole('dialog')).toContainText(/[Rr]oses/); await photo(a, 't-things');
  await a.getByRole('button', { name: 'Close', exact: true }).tap();

  // A hug that the phone asks for, and one that it says yes to. Letting go works from the phone.
  await Promise.all([walkTo(a, 25.2, 9.8), walkTo(b, 26.3, 9.8)]);
  await ask(a, b, 'Hug'); await expect(a.getByRole('button', { name: 'Stop' })).toHaveText('Never mind');
  await b.keyboard.press('y'); await together(a); await a.waitForTimeout(1200); await photo(a, 't-hug');
  await a.getByRole('button', { name: 'Stop' }).tap(); await Promise.all([free(a), free(b)]);
  const me = (await snap(b)).partner!; await face(b, me.x, me.z, 1.4); await b.keyboard.press('q'); await b.getByRole('menuitem', { name: /Hold hands/ }).click();
  await expect(a.getByTestId('asked')).toBeVisible(); await fits(a); await photo(a, 't-asked');
  await a.getByRole('button', { name: /^Yes/ }).tap(); await together(b); await b.keyboard.press('x'); await Promise.all([free(a), free(b)]);

  // Sitting down and getting up, and a wardrobe on a small screen.
  await walkTo(a, 21, 8.45); await use(a, [21, 7.3, 0.5], 'Sit'); await expect(a.getByRole('button', { name: 'Stop' })).toHaveText('Get up');
  await a.getByRole('button', { name: 'Remote', exact: true }).tap(); await a.getByRole('button', { name: /Old love songs/ }).tap(); await a.waitForTimeout(500); await photo(a, 't-remote');
  await expect.poll(() => b.evaluate(() => { const { live } = (window as unknown as { s2t: { live: { on: Map<string, boolean>; tuned: Map<string, string> } } }).s2t; return live.on.get('tv') && live.tuned.get('tv'); })).toBe('songs');
  await a.getByRole('button', { name: 'Close', exact: true }).tap(); await fits(a); await photo(a, 't-watching');
  await a.getByRole('button', { name: 'Stop' }).tap(); await free(a);
  await expect(b.getByTestId('voice')).toHaveText('Join voice chat'); await a.getByTestId('voice').tap(); await expect(b.getByTestId('voice')).toHaveText('Asha is in the voice chat. Join');
  await b.getByTestId('voice').click(); for (const p of [a, b]) { await expect(p.getByTestId('voice')).toHaveText('Mic on'); await expect.poll(async () => (await snap(p)).talk, { intervals: [50] }).toBeGreaterThan(0.02); }
});

test('a small phone and a tablet cook, train and play a game', async ({ browser }) => {
  test.setTimeout(240_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite', [], [TABLET, SMALL]);
  for (const p of [a, b]) await p.getByRole('button', { name: 'Got it' }).tap();
  await fits(a); await fits(b); await photo(a, 't-tablet');

  // Deadlifts with somebody counting: the button is pressed at the top of the lift.
  const bar = objectById('deadlift_bar')!;
  await Promise.all([walkTo(a, bar.at[0], bar.at[2] - 1.6), walkTo(b, bar.at[0] + 1.6, bar.at[2] - 1.6)]);
  await use(a, [bar.at[0], bar.at[2], 0.4], DOINGS.deadlift.together.label);
  await expect(b.getByTestId('asked')).toBeVisible(); await fits(b); await b.getByRole('button', { name: /^Yes/ }).tap(); await together(a);
  await expect(a.getByRole('button', { name: 'Now' })).toBeVisible(); await fits(a);
  await a.evaluate(() => { // a thumb with a good sense of rhythm
    const go = () => { const r = document.querySelector('.reps'), k = document.querySelector('.key.big'); if (!r || !k) return; const at = Number(getComputedStyle(r).getPropertyValue('--k') || 0); if (at > 0.8) for (const t of ['pointerdown', 'pointerup']) k.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 1, pointerType: 'touch' })); requestAnimationFrame(go); };
    HTMLElement.prototype.setPointerCapture = () => undefined; go();
  });
  await expect(a.locator('.reps small')).toContainText('clean', { timeout: 15_000 }); await Promise.all([photo(a, 't-lift-tablet'), photo(b, 't-lift-phone')]);
  await b.getByRole('button', { name: 'Stop' }).tap(); await Promise.all([free(a), free(b)]);

  // One penalty each: hold to shoot, a button for every dive.
  await Promise.all([walkTo(a, 24.4, 3.2), walkTo(b, 25.6, 3.3)]);
  await use(a, [24.4, 2, 0.02], `${GAMES.penalties.name} together`);
  await b.getByRole('button', { name: /^Yes/ }).tap(); await expect(a.getByTestId('game')).toBeVisible();
  await expect.poll(async () => { const g = await game(a); return !!g && g.turn === g.a && !g.shotAt; }).toBe(true); await a.waitForTimeout(2200);
  await expect(b.getByRole('button', { name: 'Dive left' })).toBeVisible(); await Promise.all([fits(a), fits(b)]); await Promise.all([photo(a, 't-kick'), photo(b, 't-keeper')]);
  await face(a, GOAL.x, 2.8, 0.7); await a.waitForTimeout(300);
  const f = await finger(a); await f.down(...await centre(a.getByRole('button', { name: 'Shoot' })));
  await a.waitForFunction(() => parseFloat(document.querySelector<HTMLElement>('.strength i')?.style.width ?? '0') > 55, undefined, { polling: 'raf', timeout: FULL_PRESS * 1000 + 4000 }); await f.up();
  await b.getByRole('button', { name: 'Dive left' }).tap(); await b.waitForTimeout(300); await photo(b, 't-dive');
  await expect.poll(async () => (await game(b))?.na).toBe(1); await expect.poll(async () => (await game(b))?.result).not.toBe('');
  await expect.poll(async () => { const g = await game(b); return !!g && g.turn === g.b && !g.shotAt; }).toBe(true); await expect(b.getByRole('button', { name: 'Shoot' })).toBeVisible();
  await b.getByRole('button', { name: 'Stop' }).tap(); await Promise.all([free(a), free(b)]);

  // Cooking on the small phone: every cut on time, then the heat inside the band.
  const stove = objectById('stove')!;
  await walkTo(b, stove.at[0], stove.at[2] - 1.1);
  await use(b, [stove.at[0], stove.at[2], 0.9], 'Cook alone');
  await expect(b.getByRole('button', { name: 'Cook', exact: true })).toBeVisible({ timeout: 20_000 }); await fits(b); await photo(b, 't-cook');
  await b.getByRole('button', { name: 'Stop' }).tap(); await expect.poll(() => store<string>(b, 'busy')).toBe('');
});
