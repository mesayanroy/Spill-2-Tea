import { expect, type Browser, type Page } from '@playwright/test';

export type Snap = { me: P; partner: P | null; room: string | null; route: number; talk: number; correct: boolean };
type P = { x: number; z: number; yaw: number; speed: number };

export async function open(browser: Browser, look: 'full' | 'lite' = 'lite'): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', (e) => { throw new Error(`page crashed: ${e.message}`); });
  await page.goto(look === 'full' ? '/?debug' : '/?debug=lite');
  return page;
}
export async function fill(page: Page, name: string, avatar: string, code?: string) {
  await page.getByRole('button', { name: code ? 'I have a room code' : 'Create our home' }).click();
  if (code) await page.getByLabel('Room code').fill(code);
  await page.getByLabel('Your name').fill(name);
  await page.locator(`input[value=${avatar}]`).check({ force: true });
  await page.getByLabel('I am 18 or over').check();
  await page.getByRole('button', { name: code ? 'Come home' : 'Create our home' }).click();
}
export const inside = (page: Page) => expect(page.locator('.veil')).toHaveCount(0, { timeout: 45_000 }).then(() => expect(page.locator('.hud')).toBeVisible());

export async function couple(browser: Browser, look: 'full' | 'lite' = 'lite'): Promise<{ a: Page; b: Page; code: string }> {
  const a = await open(browser, look);
  await fill(a, 'Asha', 'Female_Adult_08');
  const code = (await a.getByTestId('code').textContent())!;
  const b = await open(browser, look);
  await fill(b, 'Ben', 'Male_Adult_08', code);
  await Promise.all([inside(a), inside(b)]);
  await expect(a.getByTestId('partner')).toHaveText('Ben is home');
  await expect(b.getByTestId('partner')).toHaveText('Asha is home');
  return { a, b, code };
}
export const snap = (p: Page): Promise<Snap> => p.evaluate(() => {
  const { live } = (window as unknown as { s2t: { live: Record<string, unknown> & { route: unknown[]; talk: { partner: number } } } }).s2t;
  return { me: { ...(live.me as object) }, partner: live.partner && { ...(live.partner as object) }, room: live.room, route: live.route.length, talk: live.talk.partner, correct: !!live.correct } as Snap;
});
export const goTo = (p: Page, room: string) => p.evaluate((r) => (window as unknown as { s2t: { goTo: (r: string) => number } }).s2t.goTo(r), room);
