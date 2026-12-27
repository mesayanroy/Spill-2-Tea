import { TASKS } from '@s2t/shared/work';
import { expect, test, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from '@playwright/test';

export type Snap = { me: P; partner: P | null; room: string | null; route: number; talk: number; correct: boolean };
type P = { x: number; z: number; yaw: number; speed: number };

const opened: BrowserContext[] = [];
/** Contexts made by hand live as long as the browser, which several tests share. Left open, their games keep drawing. */
// eslint-disable-next-line no-empty-pattern -- Playwright wants to see which fixtures are asked for
test.afterEach(async ({}, info) => {
  if (info.status !== info.expectedStatus) for (const p of opened.flatMap((c) => c.pages())) console.log(`${info.file.split(/[\\/]/).pop()}: ${await p.evaluate(() => {
    const s = (window as unknown as { s2t?: { stage?: () => string; store: { getState: () => Record<string, unknown> }; live: Record<string, unknown> & { frames: number } } }).s2t, g = s?.store.getState(), l = s?.live, before = l?.frames ?? 0;
    return new Promise<string>((done) => { setTimeout(() => { done(JSON.stringify(l && g ? { name: g.name, phase: g.phase, reconnecting: g.reconnecting, note: g.note, asked: g.asked, waiting: g.waiting, panel: g.panel, moment: g.moment, partner: g.partner, me: l.me, room: l.room, seat: l.seat, busy: l.busy, carry: l.carry, pair: l.pair, route: (l.route as unknown[]).length, placed: l.placed, fps: l.frames - before, door: s?.stage?.(), ring: document.querySelector('.ring')?.textContent } : document.body.innerText.slice(0, 200))); }, 1000); });
  }).catch((e: Error) => e.message)}`);
  await Promise.all(opened.splice(0).map((c) => c.close()));
});
export async function open(browser: Browser, look: 'full' | 'lite' = 'lite', timezoneId?: string, device: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({ timezoneId, ...device }), page = await context.newPage();
  opened.push(context);
  page.on('pageerror', (e) => { throw new Error(`page crashed: ${e.message}`); });
  if (process.env.SHOTS && !device.viewport) await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(look === 'full' ? '/?debug' : '/?debug=lite');
  return page;
}
let people = 0;
/** Signs in as somebody new, or as `email` again. */
export async function signIn(page: Page, email = `p${process.pid}_${Date.now()}_${people++}@example.test`): Promise<string> {
  if (process.env.LIVE) return ''; // the published game has no accounts
  await page.getByLabel('Your email').fill(email);
  await page.getByRole('button', { name: 'Sign in' }).click();
  return email;
}
export async function fill(page: Page, name: string, avatar: string, code?: string) {
  await page.getByRole('button', { name: code ? 'I have a room code' : 'Create our home' }).click();
  if (code) await page.getByLabel('Room code').fill(code);
  await page.getByLabel('Your name').fill(name);
  await page.locator(`input[value=${avatar}]`).check({ force: true });
  await page.getByLabel('I am 18 or over').check();
  await page.getByRole('button', { name: code ? 'Come home' : 'Create our home' }).click();
}
/** Standing in the house: the game is on the page first, and then the loading screen has gone. */
export const inside = async (page: Page) => {
  await expect(page.locator('.hud')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.veil')).toHaveCount(0, { timeout: 45_000 });
};

export type Couple = { a: Page; b: Page; code: string; emails: [string, string] };
export async function couple(browser: Browser, look: 'full' | 'lite' = 'lite', zones: [string?, string?] = [], devices: [BrowserContextOptions?, BrowserContextOptions?] = []): Promise<Couple> {
  const a = await open(browser, look, zones[0], devices[0]), ea = await signIn(a);
  await fill(a, 'Asha', 'Female_Adult_08');
  const code = (await a.getByTestId('code').textContent())!;
  const b = await open(browser, look, zones[1], devices[1]), eb = await signIn(b);
  await fill(b, 'Ben', 'Male_Adult_08', code);
  await expect(b.getByText('You are at the door')).toBeVisible();
  await inside(a);
  await expect(a.getByText('Ben is at the door with your code.')).toBeVisible();
  await a.getByRole('button', { name: 'Let them in' }).click();
  await inside(b);
  await expect(a.getByTestId('partner')).toHaveText('Ben is home');
  await expect(b.getByTestId('partner')).toHaveText('Asha is home');
  return { a, b, code, emails: [ea, eb] };
}
type Hooks = { s2t: { walkTo: (x: number, z: number) => number; face: (x: number, z: number, y?: number) => void } };
/** Waits until a shared moment is over and they can walk again. */
export const free = (p: Page, timeout = 15_000) => expect.poll(() => p.evaluate(() => { const { live } = (window as unknown as { s2t: { live: { pair: unknown; seat: { me: string } } } }).s2t; return !live.pair && !live.seat.me; }), { timeout }).toBe(true);
/** Waits until both have taken up the pose of a shared moment. */
export const together = (p: Page) => expect.poll(() => p.evaluate(() => { const { live } = (window as unknown as { s2t: { live: { clock: number; pair: { startAt: number } | null } } }).s2t; return !!live.pair && Date.now() + live.clock > live.pair.startAt + 900; }), { timeout: 15_000, intervals: [40] }).toBe(true);
export async function walkTo(p: Page, x: number, z: number) {
  await free(p);
  await p.evaluate(([x, z]) => (window as unknown as Hooks).s2t.walkTo(x!, z!), [x, z]);
  await expect.poll(async () => { const s = await snap(p); return s.route === 0 && Math.hypot(s.me.x - x, s.me.z - z) < 0.6 ? 'there' : `${s.route} left, at ${s.me.x.toFixed(1)},${s.me.z.toFixed(1)}`; }, { timeout: 45_000, intervals: [150] }).toBe('there');
}
export const face = (p: Page, x: number, z: number, y?: number) => p.evaluate(([x, z, y]) => { (window as unknown as Hooks).s2t.face(x!, z!, y); }, [x, z, y] as const);
/** Turns to a point, then takes `label`: at once when it is the main choice, otherwise by holding the key and using the ring. */
export async function pick(p: Page, key: 'e' | 'q', at: [number, number, number?], label: string) {
  await face(p, ...at);
  if (key === 'e') {
    await expect(p.getByTestId('looking').locator('kbd').filter({ hasText: 'E' })).toBeVisible();
    const main = await expect(p.getByTestId('looking')).toContainText(`E ${label}`, { timeout: 2500 }).then(() => true, () => false);
    if (main) { await p.keyboard.press('e'); return; }
  }
  const item = p.getByRole('menuitem', { name: new RegExp(`^(\\d )?${label}$`) });
  await expect(async () => {
    await p.keyboard.down(key); await p.waitForTimeout(450);
    await expect(item).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 15_000 }).finally(() => p.keyboard.up(key));
  await item.click();
}
export const snap = (p: Page): Promise<Snap> => p.evaluate(() => {
  const { live } = (window as unknown as { s2t: { live: Record<string, unknown> & { route: unknown[]; talk: { partner: number } } } }).s2t;
  return { me: { ...(live.me as object) }, partner: live.partner && { ...(live.partner as object) }, room: live.room, route: live.route.length, talk: live.talk.partner, correct: !!live.correct } as Snap;
});
export const goTo = (p: Page, room: string) => p.evaluate((r) => (window as unknown as { s2t: { goTo: (r: string) => number } }).s2t.goTo(r), room);

/** Pictures of a run, for looking at: SHOTS=folder pnpm e2e */
export const photo = async (p: Page, name: string) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
const answers = new Map(TASKS.engineer.map((t) => [t.id, t]));
/** A whole session at the desk with every answer right, from sitting down to the pay slip. */
export async function workSession(a: Page) {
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
}
