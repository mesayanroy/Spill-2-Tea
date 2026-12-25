import { expect, test } from '@playwright/test';
import { couple, fill, inside, open, signIn } from './helpers';

test('chat reaches both, can be deleted by its author only, and survives a reload', async ({ browser }) => {
  const { a, b } = await couple(browser);
  for (const p of [a, b]) await p.getByRole('button', { name: 'Chat', exact: true }).click();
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
  await signIn(c);
  await fill(c, 'Cy', 'Male_Adult_04', code);
  await expect(c.getByRole('alert')).toContainText('does not open a home');

  const second = await a.context().newPage();
  await second.goto('/?debug=lite');
  await inside(second);
  await expect(a.getByText('You are home in another window')).toBeVisible();
  await expect(second.getByTestId('partner')).toHaveText('Ben is home');
});
