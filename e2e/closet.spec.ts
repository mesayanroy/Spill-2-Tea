import { expect, test, type Page } from '@playwright/test';
import { objectById, toHouse } from '@s2t/shared';
import { couple, face, inside, photo, pick, snap, walkTo } from './helpers';

type S = { s2t: { store: { getState: () => { avatar: string; partner: { avatar: string } | null; looks: Record<'me' | 'partner', { top?: { base: string }; worn: string[]; face: { hair: string; lips: string } }> } } } };
const looks = (p: Page) => p.evaluate(() => { const s = (window as unknown as S).s2t.store.getState(); return { ...s.looks, avatar: s.avatar, other: s.partner?.avatar }; });
const front = (id: string, away = 0.8): [number, number] => { const o = objectById(id)!, [x, , z] = toHouse(o, [0, 0, o.model.size[2] / 2 + away]); return [x, z]; };
const at = (id: string, y: number): [number, number, number] => { const o = objectById(id)!; return [o.at[0], o.at[2], y]; };

test('they dress in front of the mirror, design for each other, and still look so tomorrow', async ({ browser }) => {
  test.setTimeout(300_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await walkTo(a, 38.7, 1.8);
  await pick(a, 'e', at('shop_terminal', 0.9), 'Browse the shop');
  await a.getByRole('tab', { name: 'Clothes' }).click();
  await a.getByRole('button', { name: /^Buy Round glasses/ }).click();
  await a.keyboard.press('Escape');
  await Promise.all([walkTo(a, ...front('closet_mirror', 1.1)), walkTo(b, ...front('closet_wardrobe', 0.7))]);

  await pick(b, 'e', at('closet_wardrobe', 1.2), 'Change clothes');
  const his = b.getByRole('dialog', { name: 'In front of the mirror' });
  await his.getByRole('tab', { name: 'Design' }).click();
  await his.getByRole('radio', { name: 'Marigold' }).first().check({ force: true });
  await his.getByLabel('What is it called?').fill('Monsoon shirt');
  await his.getByLabel(/Make it for Asha/).check();
  await b.waitForTimeout(800);
  await photo(b, 'c-design');
  await his.getByRole('button', { name: /Have it made/ }).click();
  await expect(a.getByRole('status')).toContainText('Monsoon shirt');
  await his.getByRole('button', { name: 'Close' }).click();
  await expect.poll(() => looks(b).then((l) => l.me.top)).toBeUndefined(); // trying on changes nothing

  await pick(a, 'e', at('closet_mirror', 1.2), 'Change clothes');
  const hers = a.getByRole('dialog', { name: 'In front of the mirror' });
  await hers.getByRole('radio', { name: /Monsoon shirt/ }).check({ force: true });
  await a.waitForTimeout(900);
  await photo(a, 'c-clothes');
  await hers.getByRole('tab', { name: 'Hair' }).click();
  await hers.getByRole('radio', { name: 'Auburn' }).first().check({ force: true });
  await hers.getByRole('tab', { name: 'Make-up' }).click();
  await hers.getByRole('radio', { name: 'Berry' }).check({ force: true });
  await a.waitForTimeout(1200);
  await photo(a, 'c-face');
  await hers.getByRole('tab', { name: 'Extras' }).click();
  await hers.getByRole('checkbox', { name: 'Round glasses' }).check({ force: true });
  await hers.getByRole('tab', { name: 'Who I am' }).click();
  await photo(a, 'c-who');
  expect((await looks(b)).partner.top, 'nothing shows before "Wear it"').toBeUndefined();
  await hers.getByRole('button', { name: 'Wear it' }).click();
  await expect.poll(() => looks(b).then((l) => l.partner)).toMatchObject({ top: { base: 'marigold' }, worn: ['round_glasses'], face: { hair: 'auburn', lips: 'berry' } });

  await face(a, ...at('closet_mirror', 1.25));
  const me = (await snap(a)).me;
  await face(b, me.x, me.z, 1.3);
  await a.waitForTimeout(1500);
  await Promise.all([photo(a, 'c-mirror'), photo(b, 'c-seen')]);
  await a.reload();
  await inside(a);
  await expect.poll(() => looks(a).then((l) => l.me)).toMatchObject({ top: { base: 'marigold' }, worn: ['round_glasses'] });

  // Somebody else altogether, and the clothes come along.
  await walkTo(a, ...front('closet_mirror', 1.1));
  await pick(a, 'e', at('closet_mirror', 1.2), 'Change clothes');
  await a.getByRole('tab', { name: 'Who I am' }).click();
  await a.locator('.person input').nth(1).check({ force: true });
  await a.waitForTimeout(2500);
  await photo(a, 'c-other');
  await a.getByRole('button', { name: 'Wear it' }).click();
  await expect.poll(() => looks(b).then((l) => l.other)).not.toBe('Female_Adult_08');
});
