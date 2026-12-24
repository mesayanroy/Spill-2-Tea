import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

export type Snap = { me: P; partner: P | null; room: string | null; route: number; talk: number; correct: boolean };
type P = { x: number; z: number; yaw: number; speed: number };

const opened: BrowserContext[] = [];
/** Contexts made by hand live as long as the browser, which several tests share. Left open, their games keep drawing. */
test.afterEach(async () => { await Promise.all(opened.splice(0).map((c) => c.close())); });
export async function open(browser: Browser, look: 'full' | 'lite' = 'lite'): Promise<Page> {
  const context = await browser.newContext(), page = await context.newPage();
  opened.push(context);
  page.on('pageerror', (e) => { throw new Error(`page crashed: ${e.message}`); });
  if (process.env.SHOTS) await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(look === 'full' ? '/?debug' : '/?debug=lite');
  return page;
}
let people = 0;
/** Signs in as somebody new, or as `email` again. */
export async function signIn(page: Page, email = `p${process.pid}_${Date.now()}_${people++}@example.test`): Promise<string> {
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
export async function couple(browser: Browser, look: 'full' | 'lite' = 'lite'): Promise<Couple> {
  const a = await open(browser, look), ea = await signIn(a);
  await fill(a, 'Asha', 'Female_Adult_08');
  const code = (await a.getByTestId('code').textContent())!;
  const b = await open(browser, look), eb = await signIn(b);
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
