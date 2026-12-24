import { expect, test } from '@playwright/test';
import { couple, fill, goTo, inside, open, snap } from './helpers';

test('two people share a house, see each other walk smoothly, and hear each other', async ({ browser }) => {
  const { a, b } = await couple(browser, 'full');
  // Watch Asha from Ben's side, frame by frame, while she walks.
  const watch = b.evaluate(() => new Promise<{ t: number; x: number; z: number }[]>((done) => {
    const { live } = (window as unknown as { s2t: { live: { partnerAt: number; partner: { x: number; z: number } | null } } }).s2t;
    const out: { t: number; x: number; z: number }[] = [], t0 = performance.now();
    const step = () => {
      const t = performance.now() - t0;
      if (live.partner) out.push({ t: live.partnerAt, x: live.partner.x, z: live.partner.z });
      if (t < 9000) requestAnimationFrame(step); else done(out);
    };
    step();
  }));
  await goTo(a, 'main_kitchen');
  const seen = await watch;
  let far = 0, worst = -Infinity, longest = 0;
  for (let i = 1; i < seen.length; i++) {
    const [p, q] = [seen[i - 1]!, seen[i]!], d = Math.hypot(q.x - p.x, q.z - p.z);
    far += d;
    longest = Math.max(longest, q.t - p.t);
    worst = Math.max(worst, d - 2.1 * 1.35 * ((q.t - p.t) / 1000)); // beyond what hurrying allows in that frame
  }
  console.log(`partner seen moving ${far.toFixed(1)} m over ${seen.length} frames, worst step ${(worst * 100).toFixed(2)} cm over the allowance, longest frame ${longest.toFixed(0)} ms`);
  expect(far).toBeGreaterThan(4);
  expect(worst).toBeLessThan(0.01);
  await expect.poll(async () => (await snap(a)).route, { timeout: 20_000 }).toBe(0);
  const [sa, sb] = [await snap(a), await snap(b)];
  expect(Math.hypot(sa.me.x - sb.partner!.x, sa.me.z - sb.partner!.z)).toBeLessThan(0.1);
  expect(sa.room).toBe('main_kitchen');

  test.info().annotations.push({ type: 'voice', description: process.env.LIVEKIT_URL ? 'tested' : 'no LiveKit, label checked only' });
  for (const p of [a, b]) {
    if (process.env.LIVEKIT_URL) {
      await expect(p.getByTestId('voice')).toHaveText('Mic on');
      await expect.poll(async () => (await snap(p)).talk, { intervals: [50] }).toBeGreaterThan(0.02);
    } else await expect(p.getByTestId('voice')).toHaveText('Voice is not set up on this server');
  }
});

test('chat reaches both, can be deleted by its author only, and survives a reload', async ({ browser }) => {
  const { a, b } = await couple(browser);
  for (const p of [a, b]) await p.getByRole('button', { name: 'Chat' }).click();
  await a.getByLabel('Message').fill('chai is ready');
  await a.getByRole('button', { name: 'Send' }).click();
  await expect(b.getByTestId('chat')).toContainText('chai is ready');
  await expect(b.getByRole('button', { name: 'Delete message' })).toHaveCount(0);
  await b.reload();
  await inside(b);
  await expect(a.getByTestId('partner')).toHaveText('Ben is home');
  await b.getByRole('button', { name: /Chat|new/ }).click();
  await expect(b.getByTestId('chat')).toContainText('chai is ready');
  await a.getByText('chai is ready').hover();
  await a.getByRole('button', { name: 'Delete message' }).click();
  await expect(b.getByTestId('chat')).not.toContainText('chai is ready');
});

test('a third person cannot get in, and a second window takes over from the first', async ({ browser }) => {
  const { a, code } = await couple(browser);
  const c = await open(browser);
  await fill(c, 'Cy', 'Male_Adult_04', code);
  await expect(c.getByRole('alert')).toContainText('does not open a home');

  const second = await a.context().newPage();
  await second.goto('/?debug=lite');
  await inside(second);
  await expect(a.getByText('You are home in another window')).toBeVisible();
  await expect(second.getByTestId('partner')).toHaveText('Ben is home');
});
