import { DOINGS, TRUST_PER_DAY, BOND_START, COINS_START, DAILY_COST, itemById, pairCoins, pay } from '@s2t/shared';
import { TASKS } from '@s2t/shared/work';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Accounts } from '../src/accounts';
import { openDb, type Db } from '../src/db';
import { Life } from '../src/life';

const HOUR = 3600_000, DAY = 24 * HOUR;
let db: Db, clock = Date.parse('2026-06-01T12:00:00Z'), accounts: Accounts, life: Life, n = 0;
const now = () => clock;
beforeAll(async () => { db = await openDb(null, null); accounts = new Accounts(db, null, now); life = new Life(db, now); }, 30_000);
afterAll(() => db.close());

const person = async (name: string) => (await accounts.person(await accounts.localSignIn(`${name}${n++}@example.test`)))!;
const card = (name: string) => ({ name, avatar: 'Female_Adult_08', timeZone: 'UTC' });
async function home(id: string) { const w = await accounts.where(id); if (w.state !== 'home') throw new Error('no home'); return w; }
async function couple() {
  const [a, b] = [await person('asha'), await person('ben')];
  await accounts.create(a, card('Asha'));
  const h = (await home(a)).homeId;
  expect(await accounts.knock(b, (await home(a)).code!, card('Ben'))).toBe(h);
  await accounts.answer(h, b, true);
  return { a, b, h };
}
const sums = () => db.sql('select w.member_id, w.coins, coalesce(sum(l.amount), 0)::int as booked from wallets w left join ledger l on l.member_id = w.member_id group by 1, 2 having w.coins <> coalesce(sum(l.amount), 0)');

describe('pairing', () => {
  it('lets nobody in without a yes, and gives a fresh code after a no', async () => {
    const [a, b, c] = [await person('a'), await person('b'), await person('c')];
    await accounts.create(a, card('Asha'));
    const { homeId, code } = await home(a);
    await accounts.knock(c, code!, card('Cy'));
    expect((await accounts.where(c)).state).toBe('asking');
    expect((await home(a)).asking?.name).toBe('Cy');
    expect(await accounts.knock(b, code!, card('Ben')), 'a code works once').toBeNull();
    await accounts.answer(homeId, c, false);
    expect((await accounts.where(c)).state).toBe('new');
    const next = (await home(a)).code!;
    expect(next).not.toBe(code);
    await accounts.knock(b, next, card('Ben'));
    await accounts.answer(homeId, b, true);
    expect((await home(b)).homeId).toBe(homeId);
    expect((await home(a)).code, 'no more codes for a full home').toBeNull();
    expect(await accounts.freshCode(homeId)).toBeNull();
    await expect(db.sql('insert into home_members (home_id, member_id, seat) values ($1,$2,2)', [homeId, c])).rejects.toThrow();
    await expect(db.sql('insert into home_members (home_id, member_id, seat) values ($1,$2,1)', [homeId, c])).rejects.toThrow();
  });
  it('codes expire after 48 hours', async () => {
    const [a, b] = [await person('a'), await person('b')];
    await accounts.create(a, card('Asha'));
    const code = (await home(a)).code!;
    clock += 49 * HOUR;
    expect(await accounts.knock(b, code, card('Ben'))).toBeNull();
    expect(await accounts.freshCode((await home(a)).homeId)).not.toBe(code);
  });
});

describe('love and money', () => {
  it('a hug counts for both, and repeating it fades', async () => {
    const { a, b, h } = await couple();
    await life.care(h, 'hug', a, { together: true, key: 'k1' });
    const [va, vb] = [await life.view(h, a), await life.view(h, b)];
    const first = va.bond - BOND_START;
    expect(first).toBeCloseTo(1 * 1.15 * (1 - 0.09), 5);
    expect([va.hearts, vb.hearts]).toEqual([10, 10]); expect([va.coins, vb.coins]).toEqual([COINS_START + pairCoins(1), COINS_START + pairCoins(1)]);
    await life.care(h, 'hug', b, { together: true, key: 'k2' });
    expect((await life.view(h, a)).bond - va.bond).toBeCloseTo(0.6 * 1.15 * (1 - (va.bond / 100) ** 2), 5);
  });
  it('eating together what they cooked together is good for health, love and trust', async () => {
    const { a, b, h } = await couple(), see = async () => ({ a: await life.view(h, a), b: await life.view(h, b) });
    for (const id of [a, b]) await life.feel(h, id, { food: -45, energy: -30, fitness: -20 });
    const v0 = await see(), dish = await life.cooked(h, 'dal', [a, b], 1, 'c'); await life.place(h, 'dish', dish, 'dining_table'); await life.eaten(h, dish, [a, b]);
    const v1 = await see(); for (const w of ['a', 'b'] as const) { expect(v1[w].health - v0[w].health).toBeGreaterThan(12); expect(v1[w].bond).toBeGreaterThan(v0[w].bond + 2); expect(v1[w].trust - v0[w].trust).toBe(5); }
  });
  it('training is good for health, love and trust, and for two even more', async () => {
    const { a, b, h } = await couple(), see = async () => ({ a: await life.view(h, a), b: await life.view(h, b) }), v1 = await see();
    await life.train(h, a, DOINGS.curl.needs);
    const v2 = await see(), alone = v2.a.health - v1.a.health; expect(alone).toBeGreaterThan(1); expect(v2.b.health).toBe(v1.b.health); expect(v2.a.trust - v1.a.trust).toBe(1); expect(v2.a.bond).toBeGreaterThan(v1.a.bond); expect(v2.a.coins).toBe(v1.a.coins);
    await life.care(h, 'sport', a, { together: true, key: 's', needs: DOINGS.curl.needs });
    const v3 = await see(); for (const w of ['a', 'b'] as const) { expect(v3[w].health - v2[w].health).toBeGreaterThan(alone); expect(v3[w].trust - v2[w].trust).toBe(2); }
    expect(v3.a.bond - v2.a.bond).toBeGreaterThan((v2.a.bond - v1.a.bond) * 2);
  });
  it('training alone helps before a partner has moved in, and does not count as caring for them later', async () => {
    const id = await person('solo'); await accounts.create(id, card('Asha')); const h1 = (await home(id)).homeId, was = await life.view(h1, id);
    await life.train(h1, id, DOINGS.run.needs); const now1 = await life.view(h1, id); expect(now1.health).toBeGreaterThan(was.health); expect([now1.trust, now1.bond]).toEqual([0, was.bond]);
    const { a, h } = await couple(); clock += 23 * HOUR; await life.train(h, a, DOINGS.run.needs); const before = (await life.view(h, a)).bond; clock += 5 * HOUR;
    expect((await life.view(h, a)).bond, 'a day without the other is still a day without the other').toBeLessThan(before);
  });
  it('never gives more than 4 bond or 120 shared coins in a day', async () => {
    const { a, h } = await couple();
    for (let i = 0; i < 12; i++) for (const c of ['cook', 'cuddle', 'sleep', 'dance'] as const) await life.care(h, c, a, { together: true, key: `${c}${i}` });
    const v = await life.view(h, a);
    expect(v.bond).toBeCloseTo(BOND_START + 4, 5); expect(v.coins).toBe(COINS_START + 120); expect(v.trust).toBe(TRUST_PER_DAY);
  });
  it('pays the right sum for work, three times a day, and only once per session', async () => {
    const { a, h } = await couple();
    const right = (id: string) => { const t = TASKS.engineer.find((x) => x.id === id)!; return t.kind === 'pick' ? [t.answer!] : [...t.items]; };
    for (let i = 0; i < 3; i++) {
      const w = await life.startWork(h, a), before = await life.view(h, a);
      expect(w.tasks).toHaveLength(3);
      const done = await life.finishWork(h, a, w.session, w.tasks.map((t) => right(t.id)), { together: false, tea: false });
      expect(done.quality).toBe(1.5); expect(done.pay).toBe(pay({ quality: 1.5, bond: before.bond }));
      expect((await life.view(h, a)).coins).toBe(before.coins + done.pay);
      await expect(life.finishWork(h, a, w.session, [], { together: false, tea: false })).rejects.toThrow('no_such_session');
    }
    await expect(life.startWork(h, a)).rejects.toThrow('enough_work_today');
  });
  it('a gift: buy, wrap, open, react once', async () => {
    const { a, b, h } = await couple();
    await life.buy(h, a, 'marigolds', 'p1');
    await life.buy(h, a, 'marigolds', 'p1'); // the same click sent twice
    const v = await life.view(h, a);
    expect(v.items).toHaveLength(1); expect(v.coins).toBe(COINS_START - itemById('marigolds')!.price);
    await expect(life.wrap(h, b, v.items[0]!.id, 'mine now')).rejects.toThrow('not_yours');
    const g = await life.wrap(h, a, v.items[0]!.id, 'For you');
    await expect(life.open(h, a, g, true), 'the giver cannot open it').rejects.toThrow('not_for_you');
    expect(await life.open(h, b, g, true)).toMatchObject({ from: 'Asha', item: 'marigolds', card: 'For you' });
    expect((await life.view(h, b)).items.map((i) => i.item)).toEqual(['marigolds']); expect((await life.view(h, a)).items).toHaveLength(0);
    const before = (await life.view(h, a)).bond;
    await life.react(h, b, 'gift', g, 'loved');
    expect((await life.view(h, a)).bond).toBeGreaterThan(before);
    await expect(life.react(h, b, 'gift', g, 'loved')).rejects.toThrow('already_answered');
    await expect(life.buy(h, a, 'television', 'p2')).rejects.toThrow('not_enough_coins');
    await expect(life.buy(h, a, 'free_money', 'p3')).rejects.toThrow('no_such_item');
  });
  it('a meal: cook, serve, eat, wash up, once each', async () => {
    const { a, b, h } = await couple();
    const m = await life.cooked(h, 'vegetable_pulao', [a, b], 1.4, 'c1');
    await expect(life.eaten(h, m, [a, b]), 'it is not on the table yet').rejects.toThrow('nothing_to_eat');
    await life.place(h, 'meal', m, 'dining_table');
    const food = (await life.view(h, b)).needs.food;
    await life.eaten(h, m, [a, b]);
    expect((await life.view(h, b)).needs.food).toBe(Math.min(100, food + 40));
    await expect(life.eaten(h, m, [a, b])).rejects.toThrow('nothing_to_eat');
    expect((await life.things(h)).map((t) => [t.kind, t.dirty])).toEqual([['dish', true]]);
    await life.washed(h, b, [m], true);
    await expect(life.washed(h, b, [m], true)).rejects.toThrow('nothing_to_wash');
    expect(await life.things(h)).toEqual([]);
  });
  it('a full pantry pays for the next meals, and a car waits outside', async () => {
    const { a, b, h } = await couple();
    await life.stock(h, a, 'one');
    await life.stock(h, a, 'one'); // the same press twice
    expect((await life.view(h, b)).pantry).toBe(5);
    const before = (await life.view(h, a)).coins;
    await life.cooked(h, 'dal', [a], 1, 'm1');
    expect(await life.view(h, a)).toMatchObject({ pantry: 4, coins: before });
    await db.sql('update wallets set coins = coins + 20000 where member_id = $1', [a]);
    await db.sql(`insert into ledger (member_id, home_id, amount, why, key, day) select $1, $2, 20000, 'test', 'gift', '2026-06-01'`, [a, h]);
    expect(await life.buy(h, a, 'small_car', 'car')).toBeTruthy();
    await expect(life.buy(h, a, 'small_car', 'car2')).rejects.toThrow('one_car');
    expect((await life.things(h)).find((t) => t.what === 'small_car')).toMatchObject({ place: 'floor', spot: { y: 0 } });
    expect(await life.buy(h, a, 'roses', 'r')).toBeNull();
  });
  it('neglect waits a day, spares the caring partner, and welcomes back', async () => {
    const { a, b, h } = await couple();
    await life.care(h, 'hug', a, { together: true, key: 'x' });
    const start = await life.view(h, a);
    clock += DAY;
    expect((await life.view(h, a)).bond).toBeCloseTo(start.bond, 5);
    await life.care(h, 'chore', a, { together: false, key: 'y' }); // Asha cares, Ben is away
    const kept = await life.view(h, a);
    clock += DAY;
    const later = await life.view(h, a), ben = await life.view(h, b);
    expect(later.bond).toBeCloseTo(kept.bond - 6, 4); expect(later.hearts).toBe(kept.hearts); expect(ben.hearts).toBe(0);
    expect(later.coins).toBe(start.coins - 2 * DAILY_COST);
    await life.arrive(h, b);
    expect((await life.view(h, b)).welcome).toBe(3);
    clock += 60 * DAY;
    const empty = await life.view(h, a);
    expect(empty.bond).toBe(10); expect(empty.coins).toBe(0);
  });
  it('health moves only for those at home', async () => {
    const { a, b, h } = await couple();
    await life.pass(h, [a], 1);
    expect((await life.view(h, a)).needs.food).toBe(60); expect((await life.view(h, b)).needs.food).toBe(75);
  });
  it('every wallet equals the sum of its ledger lines, and the ledger cannot be edited', async () => {
    expect(await sums()).toEqual([]);
    expect((await db.sql<{ n: number }>('select count(*)::int as n from ledger'))[0]!.n).toBeGreaterThan(30);
    await expect(db.sql('update ledger set amount = 1000000')).rejects.toThrow('append-only');
    await expect(db.sql('delete from ledger')).rejects.toThrow('append-only');
  });
});

describe('row level security, with a third account', () => {
  const as = <T>(id: string, q: string, p: unknown[] = []) => db.tx(async (sql) => {
    await sql('set local role authenticated');
    await sql(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id })]);
    return sql<T>(q, p);
  });
  const tables = () => db.sql<{ t: string; rls: boolean }>(`select c.relname as t, c.relrowsecurity as rls from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind = 'r'`);

  it('is on for every table', async () => {
    const all = await tables();
    expect(all.length).toBeGreaterThanOrEqual(15); expect(all.filter((x) => !x.rls)).toEqual([]);
  });
  it('shows a couple their own rows, and a stranger none of them', async () => {
    const { a, b, h } = await couple(), stranger = await couple(), lonely = await person('lonely');
    await life.care(h, 'hug', a, { together: true, key: 'z' });
    await accounts.say(h, a, 'only for you');
    await life.buy(h, a, 'roses', 'r');
    for (const { t } of await tables()) {
      const mine = t === 'homes' ? 'id' : t === 'profiles' ? null : 'home_id';
      const q = mine ? `select 1 from ${t} where ${mine} = '${h}'` : `select 1 from ${t} where id in ('${a}', '${b}')`;
      const there = (await db.sql(q)).length;
      expect((await as(b, q)).length, `${t} for the partner`).toBe(there);
      expect((await as(stranger.a, q)).length, `${t} for a stranger`).toBe(0);
      expect((await as(lonely, `select 1 from ${t}`)).length, `${t} for someone without a home`).toBe(0);
    }
    expect((await as(b, 'select 1 from messages')).length).toBe(1);
  });
  it('lets no browser write anything', async () => {
    const { a, h } = await couple();
    for (const { t } of await tables()) {
      await expect(as(a, `delete from ${t}`), t).rejects.toThrow('permission denied');
      await expect(as(a, `insert into ${t} default values`), t).rejects.toThrow('permission denied');
    }
    await expect(as(a, `update wallets set coins = 99999 where home_id = '${h}'`)).rejects.toThrow('permission denied');
    await expect(as(a, `update bond_state set bond = 100`)).rejects.toThrow('permission denied');
  });
});

describe('the pet at home', () => {
  it('is one for both, remembers its tricks and rules, and is never worse than hungry after a long absence', async () => {
    const { h } = await couple();
    await life.adopt(h, { kind: 'cat', coat: 'ginger', name: 'Miso' });
    await expect(life.adopt(h, { kind: 'dog', coat: 'honey', name: 'Rex' })).rejects.toThrow('one_pet');
    await life.tendPet(h, { trust: 5 }, { tricks: ['come'], rules: [{ id: '1', text: 'every 8h eat' }] });
    expect(await life.pet(h)).toMatchObject({ name: 'Miso', tricks: ['come'], rules: [{ text: 'every 8h eat' }], needs: { trust: 15 } });
    clock += 60 * DAY;
    const later = (await life.pet(h))!;
    expect(later.needs.food).toBe(10); expect(later.needs.trust).toBe(15);
    expect((await life.tendPet(h, { food: 45 }))!.needs.food).toBe(55);
  });
});
