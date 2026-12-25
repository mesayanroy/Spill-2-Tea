import { expect, test, type Browser, type Page } from '@playwright/test';
import { DOINGS, OBJECTS, doing, objectById, spotOf, toHouse, type DoingId, type SharedDoing as Shared } from '@s2t/shared';
import { couple, face, free, photo, pick, snap, together, walkTo } from './helpers';

type Live = { live: { busy: { me: string }; on: Map<string, boolean>; seat: { me: string } } };
const busy = (p: Page) => p.evaluate(() => (window as unknown as { s2t: Live }).s2t.live.busy.me);
const lit = (p: Page, id: string) => p.evaluate((i) => (window as unknown as { s2t: Live }).s2t.live.on.get(i), id);
/** Somewhere to stand in front of an object, a little to one side for the second person. */
function before(id: string, side = 0): [number, number] {
  if (id === 'desk_chair_1') return [9.4, 5.7]; // the desk itself is in front of it
  const o = objectById(id)!, a = o.anchors.find((x) => x.pose === 'stand' && !x.inside), [w, , d] = o.model.size;
  const pair = o.anchors.filter((q) => q.pose === 'stand' && !q.inside);
  const [x, , z] = toHouse(o, side && pair.length > 1 ? pair[side < 0 ? 0 : 1]!.at : a && !side ? a.at : [side * Math.min(0.5, w / 2), 0, d / 2 + 0.75]);
  return [x, z];
}
const middle = (id: string, y?: number): [number, number, number] => { const o = objectById(id)!; return [o.at[0], o.at[2], y ?? Math.min(1.1, o.model.size[1] * 0.7)]; };
async function alone(p: Page, id: string, what: DoingId) {
  await walkTo(p, ...before(id));
  await pick(p, 'e', middle(id), DOINGS[what].label);
  await expect.poll(() => busy(p)).toBe(what);
  await p.waitForTimeout(process.env.SHOTS ? 2600 : 300);
  await photo(p, `d-${what}`);
  await p.keyboard.press('x');
  await expect.poll(() => busy(p)).toBe('');
  if (spotOf(`${id}/${objectById(id)!.anchors[0]!.id}`)?.anchor.pose === 'sit') await p.keyboard.press('x');
  await free(p);
}

test('a person can do every quiet thing in the house, alone', async ({ browser }) => {
  test.setTimeout(420_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  const where = new Map<DoingId, string>();
  for (const o of OBJECTS) for (const d of o.doings ?? []) if (!where.has(d) && !doing(d)!.pet && !(d === 'freshen_up' && o.id !== 'vanity') && !(d === 'watch' && o.id !== 'sofa_main')) where.set(d, o.id);
  expect(where.size).toBe(Object.keys(DOINGS).length - 4); // the pet's own are in pet.spec.ts
  const half = [...where].sort((p, q) => objectById(p[1])!.at[0] - objectById(q[1])!.at[0]), cut = Math.ceil(half.length / 2);
  await Promise.all([(async () => { for (const [d, o] of half.slice(0, cut)) await alone(a, o, d); })(), (async () => { for (const [d, o] of half.slice(cut)) await alone(b, o, d); })()]);
});

test('lamps, curtains and machines change for both, and stay changed', async ({ browser }) => {
  test.setTimeout(180_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await Promise.all([walkTo(a, 21, 10.4), walkTo(b, 5.2, 7.2)]);
  await pick(a, 'e', middle('tv', 1.2), 'Turn the TV on');
  await expect.poll(() => lit(b, 'tv')).toBe(true);
  await pick(b, 'e', middle('curtain_13', 1.2), 'Draw the curtains');
  await expect.poll(() => lit(a, 'curtain_13')).toBe(true);
  await walkTo(b, 6.9, 6.6);
  await pick(b, 'e', middle('nightstand_1'), 'Turn the lamp off');
  await expect.poll(() => lit(a, 'nightstand_1')).toBe(false);
  await a.waitForTimeout(1600);
  await Promise.all([photo(a, 's-tv'), photo(b, 's-curtains')]);
  await Promise.all([walkTo(a, 14.6, 9.0), walkTo(b, ...before('mandir'))]);
  await pick(a, 'e', middle('washer'), 'Start a wash');
  await pick(b, 'e', middle('mandir'), 'Light the diya');
  await expect.poll(() => lit(a, 'mandir')).toBe(true);
  await expect.poll(() => lit(b, 'washer')).toBe(true);
  await a.waitForTimeout(1200);
  await Promise.all([photo(a, 's-washer'), photo(b, 's-diya')]);
  await b.reload();
  await expect(b.locator('.veil')).toHaveCount(0, { timeout: 45_000 });
  await expect.poll(() => lit(b, 'curtain_13')).toBe(true);
});

test('both stairs lead to the gym, and the other one sees it', async ({ browser }) => {
  test.setTimeout(180_000);
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  await walkTo(a, 33, 13);
  await Promise.all([walkTo(a, 24.5, 58), walkTo(b, 28, 12.4)]); // down the east flight
  expect((await snap(a)).room).toBe('gym');
  await expect.poll(async () => (await snap(b)).partner!.z).toBeGreaterThan(51);
  await photo(a, 's-gym');
  await walkTo(a, 8.8, 16.5); // up the west flight
  expect((await snap(a)).room).toBe('stairs_w');
  expect((await snap(a)).correct).toBe(false);
  await walkTo(b, 8.6, 17.2); // and on foot, with the keys
  await face(b, 8.6, 21, 1.2);
  await b.keyboard.down('w');
  await expect.poll(async () => (await snap(b)).room, { timeout: 10_000 }).toBe('gym');
  await b.keyboard.up('w');
});

/** Asks, waits for the yes, looks, and lets go, for one thing after another. */
async function shareAll(browser: Browser, list: readonly (readonly [Shared, string])[]) {
  const { a, b } = await couple(browser, process.env.SHOTS ? 'full' : 'lite');
  for (const [what, id] of list) {
    await Promise.all([walkTo(a, ...before(id, -1)), walkTo(b, ...before(id, 1))]);
    await pick(a, 'e', middle(id), DOINGS[what].together.label);
    await expect(b.getByTestId('asked')).toBeVisible();
    await b.keyboard.press('y');
    await together(a);
    await a.waitForTimeout(process.env.SHOTS ? 2600 : 200);
    await Promise.all([photo(a, `t-${what}-a`), photo(b, `t-${what}-b`)]);
    await (what === 'fold' ? b : a).keyboard.press('x');
    await Promise.all([free(a), free(b)]);
  }
  await face(a, 0, 0);
}
test('what has a version for two can be shared', async ({ browser }) => {
  test.setTimeout(300_000);
  await shareAll(browser, [['bath', 'bathtub'], ['brush_teeth', 'double_basin'], ['fold', 'fold_table'], ['stretch', 'yoga_mats'], ['sit_quietly', 'temple_seat'], ['watch', 'sofa_main'], ['stargaze', 'telescope'], ['swing', 'jhula'], ['barre', 'barre']]);
});
test('they train together on everything in the gym', async ({ browser }) => {
  test.setTimeout(300_000);
  await shareAll(browser, [['run', 'treadmills'], ['squat', 'squat_rack'], ['bench', 'bench_press'], ['curl', 'dumbbells'], ['deadlift', 'deadlift_bar'], ['swing_bell', 'kettlebells'], ['cycle', 'bikes'], ['box', 'punch_bag']]);
});
