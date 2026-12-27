import { Client, type Room } from '@colyseus/sdk';
import { type LifeView, type PlayerView } from '@s2t/shared';
import { EXAM, FLIGHT, FLIGHT_PAY, GARAGE, GARAGE_PLACES, MODELS, OUT_JOBS, PILOT_ACTS, airportOf, cityPlan, flatsIn, unitsNear, type CityId, type Shift, type Trip, type Unit } from '@s2t/shared/city';
import { matchMaker } from '@colyseus/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EMPTY_MS } from '../src/accounts';
import { createApp } from '../src/app';
import { openDb, type Db } from '../src/db';
import { HomeRoom, type Car, type Player as Body } from '../src/HomeRoom';
import type { Outside } from '../src/outside';

/** Savings, tasks, vehicles, jobs, rents, notices, and a room that ends when both have left it. */
type State = { players: Map<string, PlayerView>; cars: Map<string, Car>; trip: string };
type Inner = { homeId: string; state: { players: Map<string, Body>; cars: Map<string, Car> }; outside: Outside & { trip: Trip | null } };
const PORT = 2589, URL_ = `http://localhost:${PORT}`, KOLKATA = cityPlan('kolkata'), DAY = 86_400_000;
let db: Db, server: ReturnType<typeof createApp>, n = 0;
beforeAll(async () => { db = await openDb(null, null); server = createApp({ db, supabase: null, webOrigins: ['http://localhost'], livekit: null, trustProxy: false, codeGuesses: 1000 }); await server.listen(PORT); }, 30_000);
afterAll(async () => { await server.gracefullyShutdown(false); await db.close(); });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | undefined | null | false, what: string, ms = 6000): Promise<T> { for (const end = Date.now() + ms; Date.now() < end; await wait(12)) { const v = f(); if (v) return v; } throw new Error(`waited too long for ${what}`); }
async function post<T = Record<string, unknown>>(path: string, body: unknown, token = ''): Promise<{ status: number; body: T }> { const r = await fetch(`${URL_}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) }); return { status: r.status, body: (await r.json()) as T }; }
const key = () => `m${n++}`;

class Player {
  got = new Map<string, unknown[]>();
  constructor(readonly token: string, readonly id: string, readonly room: Room<unknown, State>) { room.onMessage('*', (type, data) => { this.got.set(type as string, [...(this.got.get(type as string) ?? []), data]); }); room.send('hello'); }
  static async enter(token: string) { const r = await post<{ seat: Parameters<Client['consumeSeatReservation']>[0]; memberId: string }>('enter', {}, token); const p = new Player(token, r.body.memberId, (await new Client(URL_).consumeSeatReservation(r.body.seat)) as unknown as Room<unknown, State>); await until(() => p.life, 'the first view of life'); return p; }
  get life() { return this.last<LifeView>('life')!; }
  get me() { return this.room.state.players.get(this.id)!; }
  get inner() { return matchMaker.getLocalRoomById(this.room.roomId) as unknown as Inner; }
  get body() { return this.inner.state.players.get(this.id)!; }
  get shift() { return (this.me.shift ? JSON.parse(this.me.shift) : null) as Shift | null; }
  last<T>(type: string) { return this.got.get(type)?.at(-1) as T | undefined; }
  count = (type: string) => this.got.get(type)?.length ?? 0;
  send = (type: string, data?: unknown) => this.room.send(type, data);
  stand(zone: string, x: number, z: number, y = 0) { Object.assign(this.body, { zone, cx: x, cy: y, cz: z, spot: '', having: '', ride: '' }); }
  at(u: Unit) { this.stand(u.id.split(':')[0]!, u.door.x, u.door.z); }
  async refused(f: () => void, why: string) { const before = this.count('sorry'); f(); await until(() => this.count('sorry') > before, `"${why}"`); expect(this.last('sorry')).toBe(why); }
  /** One step at the wheel. */
  wheel(x: number, z: number, more = {}) { this.send('drive', { x, y: 0, z, yaw: 0, look: 0, pitch: 0, speed: 8, steer: 0, motion: 'idle', t: Date.now(), n: this.last<{ n: number }>('correct')?.n ?? 0, ...more }); }
}
const purse = async (p: Player) => (await db.sql<{ s: number; c: number }>('select (select sum(amount)::int from ledger where member_id = $1) as s, (select coins from wallets where member_id = $1) as c', [p.id]))[0]!;
const right = async (p: Player) => { const w = await purse(p); expect(w.c, 'the purse is what the ledger says').toBe(w.s); expect(w.c).toBeGreaterThanOrEqual(0); return w.c; };
const sign = async () => (await post<{ token: string }>('sign-in', { email: `m${n++}@example.test` })).body.token, card = (name: string) => ({ name, avatar: 'Female_Adult_08', adult: true, timeZone: 'Asia/Kolkata' });
async function rich(p: Player, coins: number) { await db.sql(`insert into ledger (home_id, member_id, amount, why, key, day) select home_id, member_id, $2, 'work', $3, current_date from wallets where member_id = $1`, [p.id, coins, key()]); await db.sql('update wallets set coins = coins + $2 where member_id = $1', [p.id, coins]); const was = p.life.coins; p.send('hello'); await until(() => p.life.coins >= was + coins, 'the coins'); }
async function alone(coins = 0) { const t = await sign(); await post('homes', card('Asha'), t); const a = await Player.enter(t); if (coins) await rich(a, coins); return a; }
async function couple(coins = 0) {
  const a = await alone(), tb = await sign(), code = await until(() => a.last<{ code: string }>('door')?.code, 'the code');
  await post('homes/join', { ...card('Ben'), code }, tb); a.send('admit', { id: (await until(() => a.last<{ asking: { id: string } | null }>('door')?.asking, 'the knock')).id, yes: true });
  for (let i = 0; i < 100 && (await post<{ state: string }>('me', {}, tb)).body.state !== 'home'; i++) await wait(20);
  const b = await Player.enter(tb); await until(() => a.room.state.players.size === 2, 'both at home'); if (coins) for (const p of [a, b]) await rich(p, coins); return { a, b };
}
const campus = (kind: 'bank' | 'cars' | 'bikes' | 'station', city: CityId = 'kolkata') => cityPlan(city).campusFor(kind)!;
const find = (kind: Unit['kind']): Unit => { for (let r = 60; r < 900; r += 60) for (let x = -r; x <= r; x += 60) for (let z = -r; z <= r; z += 60) { const u = unitsNear(KOLKATA, { x: 60 + x, z: 60 + z }, 40).find((q) => q.kind === kind); if (u) return u; } throw new Error(`no ${kind}`); };
const minute = (p: Player) => p.inner.outside.tick();

describe('the same house in every city', () => {
  it('goes out into the city one picks, by the door, the roof or the garage, and home from there', async () => {
    const { a, b } = await couple();
    for (const [i, city] of (['hyderabad', 'haridwar', 'rishikesh', 'dehradun', 'bengaluru'] as const).entries()) {
      Object.assign(a.body, { x: 41.1, z: 20.6 }); a.send('go_out', { roof: i === 1, garage: i === 2, city }); await until(() => a.me.zone === city, city);
      if (i === 1) { expect(a.me.cy).toBeGreaterThan(3); a.send('go_in', { far: true }); } else { if (i === 2) expect(a.me.cx).toBeGreaterThan(GARAGE.x0); a.stand(city, 41, 22.5); a.send('go_in', { far: false }); }
      await until(() => a.me.zone === '', 'home');
    }
    Object.assign(b.body, { x: 41.1, z: 20.6 }); b.send('go_out', { roof: false, city: 'atlantis' }); await wait(120); expect(b.me.zone, 'there is no such city').toBe('');
    Object.assign(a.body, { x: 41.1, z: 20.6 }); a.send('go_out', { roof: false }); await until(() => a.me.zone === 'bengaluru', 'the last one again');
  });
});

describe('the bank', () => {
  it('opens an account at the counter only, fixes 80 of 100, and gives them back whole at any time', async () => {
    const a = await alone(100), had = a.life.coins;
    a.send('save', { kind: 'fixed', plan: 'week', coins: 80, key: key() }); await until(() => a.last('sorry') === 'no_account', 'no account yet');
    a.stand('kolkata', 60, 60); await a.refused(() => { a.send('open_account', {}); }, 'go_to_bank');
    a.at(campus('bank')); a.send('open_account', {}); await until(() => a.life.bank.account, 'the account');
    const k = key(); for (let i = 0; i < 4; i++) a.send('save', { kind: 'fixed', plan: 'week', coins: 80, key: k });
    await until(() => a.life.bank.pots.length === 1, 'the deposit'); await wait(150); expect(a.life.bank.pots).toHaveLength(1); expect(a.life.bank.pots[0]).toMatchObject({ amount: 80, worth: 80, kind: 'fixed' });
    await until(() => a.life.tasks.find((t) => t.id === 'save')?.done, 'the task for saving'); expect(await right(a)).toBe(had - 80 + 100);
    a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home'); // from the phone it works everywhere
    const pot = a.life.bank.pots[0]!.id; a.send('take_out', { pot }); a.send('take_out', { pot }); await until(() => a.life.bank.pots.length === 0, 'the coins back'); await wait(120); expect(await right(a)).toBe(had + 100);
  });
  it('pays the extra after its time, never more, says so, and lets nobody touch the pot of the other', async () => {
    const { a, b } = await couple(500); a.at(campus('bank')); a.send('open_account', {}); await until(() => a.life.bank.account, 'the account');
    a.send('save', { kind: 'fixed', plan: 'three', coins: 200, key: key() }); await until(() => a.life.bank.pots.length === 1, 'the deposit'); const pot = a.life.bank.pots[0]!.id;
    await db.sql('update deposits set at = $2 where id = $1', [pot, new Date(Date.now() - 20 * DAY)]); await minute(a); a.send('hello'); await until(() => a.life.bank.pots[0]?.worth === 216, 'its worth');
    expect(a.life.notices.some((q) => q.kind === 'bank' && q.text.includes('216'))).toBe(true); await minute(a); a.send('hello'); await wait(100); expect(a.life.notices.filter((q) => q.text.includes('216')), 'told once').toHaveLength(1);
    await b.refused(() => { b.send('take_out', { pot }); }, 'gone'); expect(b.life.bank.pots).toEqual([]);
    const before = await right(a); a.send('take_out', { pot }); await until(() => a.life.tasks.find((t) => t.id === 'patience')?.done, 'the task for patience'); expect(await right(a)).toBe(before + 216 + 1000); await right(b);
  });
  it('sells a fund at its price, and refuses what makes no sense', async () => {
    const a = await alone(9000); a.at(campus('bank')); a.send('open_account', {}); await until(() => a.life.bank.account, 'the account');
    a.send('save', { kind: 'fund', plan: 'growth', coins: 300, key: key() }); await until(() => a.life.bank.pots.length === 1, 'the fund'); expect(a.life.bank.pots[0]!.worth).toBeGreaterThanOrEqual(299); expect(a.life.bank.pots[0]!.worth).toBeLessThanOrEqual(300); expect(a.life.bank.pots[0]!.due).toBeNull();
    expect(a.life.bank.funds).toHaveLength(3); expect(JSON.stringify(a.life)).not.toContain((await db.sql<{ seed: string }>('select seed from private.market'))[0]!.seed);
    await a.refused(() => { a.send('save', { kind: 'fixed', plan: 'forever', coins: 50, key: key() }); }, 'no_such_plan'); await a.refused(() => { a.send('save', { kind: 'fixed', plan: 'day', coins: 5, key: key() }); }, 'save_more'); await a.refused(() => { a.send('save', { kind: 'fixed', plan: 'day', coins: 4900, key: key() }); }, 'bank_full');
    for (const coins of [-50, 1.5, 0, 1e9, '80', null]) a.send('save', { kind: 'fixed', plan: 'day', coins, key: key() }); await wait(150); expect(a.life.bank.pots).toHaveLength(1); await right(a);
    const poor = await alone(); poor.at(campus('bank')); poor.send('open_account', {}); await until(() => poor.life.bank.account, 'the account'); await poor.refused(() => { poor.send('save', { kind: 'fixed', plan: 'day', coins: 4000, key: key() }); }, 'not_enough_coins');
  });
});

describe('tasks', () => {
  it('counts a landmark only for whoever stands before it, and pays both once', async () => {
    const { a, b } = await couple(), had = [a.life.coins, b.life.coins]; a.stand('kolkata', 60, 60); await a.refused(() => { a.send('visit', {}); }, 'too_far');
    for (const [i, m] of KOLKATA.marks.entries()) { a.stand('kolkata', m.view.x, m.view.z); a.send('visit', {}); a.send('visit', {}); await until(() => a.count('checked_in') === i + 1, m.name); }
    await until(() => a.life.tasks.find((t) => t.id === 'see_kolkata')?.done && b.life.tasks.find((t) => t.id === 'see_kolkata')?.done, 'the task'); expect([await right(a), await right(b)]).toEqual(had.map((c) => c + 200));
    expect(b.life.notices.some((q) => q.kind === 'task' && q.text.includes('See Kolkata') && q.fresh)).toBe(true); b.send('seen', {}); await until(() => b.life.notices.every((q) => !q.fresh), 'everything read'); expect(a.life.notices.some((q) => q.fresh), 'only my own are read').toBe(true);
    await wait(100); expect(a.life.tasks.find((t) => t.id === 'india')!.seen.filter(Boolean)).toHaveLength(2);
  });
  it('asks for both where it says together', async () => {
    const { a, b } = await couple(), m = cityPlan('haridwar').marks[0]!; a.stand('haridwar', m.view.x, m.view.z); a.send('visit', {}); await until(() => a.count('checked_in') === 1, 'alone'); await wait(80); expect(a.life.tasks.find((t) => t.id === 'river')).toBeUndefined();
    b.stand('haridwar', m.view.x + 2, m.view.z); b.send('visit', {}); await until(() => a.life.tasks.find((t) => t.id === 'river')?.seen[0] === 1, 'together');
  });
});

describe('vehicles', () => {
  it('sells one, lets both ride it, checks every metre, and keeps it where it was left', async () => {
    const { a, b } = await couple(3000), u = campus('bikes'), had = a.life.coins; a.stand('kolkata', 60, 60); await a.refused(() => { a.send('buy_ride', { shop: u.id, model: 'scooter', paint: 1, away: true, key: key() }); }, 'too_far');
    a.at(u); await a.refused(() => { a.send('buy_ride', { shop: u.id, model: 'sedan', paint: 1, away: true, key: key() }); }, 'not_sold_here'); await a.refused(() => { a.send('buy_ride', { shop: u.id, model: 'work_bus', paint: 1, away: true, key: key() }); }, 'not_sold_here');
    const k = key(); a.send('buy_ride', { shop: u.id, model: 'scooter', paint: 1, away: true, key: k }); a.send('buy_ride', { shop: u.id, model: 'scooter', paint: 1, away: true, key: k });
    const [id, car] = await until(() => [...a.room.state.cars.entries()][0], 'the scooter'); await wait(150); expect(a.room.state.cars.size).toBe(1); expect(Math.hypot(car.x - u.door.x, car.z - u.door.z)).toBeLessThan(14);
    await until(() => a.life.tasks.find((t) => t.id === 'wheels')?.done, 'the task'); expect(await right(a)).toBe(had - MODELS.scooter.price + 300); expect(b.life.notices.some((q) => q.kind === 'ride')).toBe(true);
    b.stand('kolkata', 60, 60); await b.refused(() => { b.send('hop_in', { ride: `own:${id}` }); }, 'too_far');
    a.stand('kolkata', car.x + 0.8, car.z); a.send('hop_in', { ride: `own:${id}` }); await until(() => a.me.ride === `own:${id}/0`, 'the wheel'); b.stand('kolkata', car.x - 0.8, car.z); b.send('hop_in', { ride: `own:${id}` }); await until(() => b.me.ride === `own:${id}/1`, 'the back seat');
    await wait(400); a.wheel(car.x, car.z + 3); await until(() => a.room.state.cars.get(id)!.z > car.z - 0.01 && Math.abs(a.room.state.cars.get(id)!.speed) > 1, 'a stretch'); const at = { x: a.room.state.cars.get(id)!.x, z: a.room.state.cars.get(id)!.z };
    b.wheel(at.x + 5, at.z); a.wheel(at.x, at.z + 900); a.wheel(Number.NaN, 0); a.send('roam', { x: at.x, y: 0, z: at.z + 1, yaw: 0, look: 0, pitch: 0, speed: 1, motion: 'walk', t: 1, n: 0 }); await wait(200); expect(a.room.state.cars.get(id)!.z).toBeCloseTo(at.z); expect(b.me.cz).toBeCloseTo(at.z);
    await a.refused(() => { a.send('hop_off', { skip: false }); }, 'still_moving'); a.wheel(at.x, at.z, { speed: 0 }); a.send('hop_off', { skip: false }); await until(() => !a.me.ride && !b.me.ride, 'both on foot'); await wait(120);
    const [kept] = await db.sql<{ slot: number | null; place: { x: number; z: number; city: string } }>('select slot, place from vehicles where id = $1', [id]); expect(kept!.slot).toBeNull(); expect(kept!.place.city).toBe('kolkata'); expect(kept!.place.z).toBeCloseTo(at.z);
    b.send('tow', { ride: id }); await until(() => a.room.state.cars.get(id)!.slot >= 0, 'home in the garage'); expect(GARAGE_PLACES[a.room.state.cars.get(id)!.slot]!.small).toBe(true);
    // It stands in the garage of every city.
    const s = GARAGE_PLACES[a.room.state.cars.get(id)!.slot]!; b.stand('hyderabad', s.x, s.z + 1.6); b.send('hop_in', { ride: `own:${id}` }); await until(() => b.me.ride === `own:${id}/0`, 'out of the garage'); expect(b.room.state.cars.get(id)!.city).toBe('hyderabad'); expect(b.me.cz).toBeGreaterThan(GARAGE.z1 - 1);
    b.wheel(b.me.cx, b.me.cz, { speed: 0 }); b.send('hop_off', { skip: false }); await until(() => b.room.state.cars.get(id)!.slot >= 0 && !b.me.ride, 'back in, right at the door');
  });
  it('fills up, and is not driven by nobody when the driver goes away', async () => {
    const a = await alone(30_000), u = campus('cars'); a.at(u); for (let i = 0; i < 6; i++) { a.send('buy_ride', { shop: u.id, model: 'hatch', paint: 0, away: false, key: key() }); await until(() => a.room.state.cars.size === i + 1, `car ${i + 1}`); }
    await a.refused(() => { a.send('buy_ride', { shop: u.id, model: 'hatch', paint: 0, away: true, key: key() }); }, 'garage_full'); expect(new Set([...a.room.state.cars.values()].map((c) => c.slot)).size).toBe(6);
    const [id, c] = [...a.room.state.cars.entries()][0]!, s = GARAGE_PLACES[c.slot]!; a.stand('dehradun', s.x + 1.4, s.z); a.send('hop_in', { ride: `own:${id}` }); await until(() => a.me.ride.startsWith('own:'), 'the wheel'); await wait(500); a.wheel(a.me.cx, a.me.cz + 6); await wait(100);
    a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home'); expect(a.inner.state.cars.get(id)!.speed).toBe(0); expect(a.inner.outside.garage.riders(id)).toEqual([]); await right(a);
  });
});

describe('jobs', () => {
  it('takes on a courier, lends the scooter, and pays each stop once somebody is there', async () => {
    const { a, b } = await couple(), had = await right(a), post_ = find('post'); a.at(post_); await a.refused(() => { a.send('start_shift', { job: 'courier' }); }, 'no_job');
    a.send('apply_job', { job: 'courier', answers: [] }); await until(() => a.life.outJobs.some((j) => j.job === 'courier'), 'the job'); expect(a.life.notices.some((q) => q.kind === 'job')).toBe(true);
    a.stand('kolkata', 60, 60); await a.refused(() => { a.send('start_shift', { job: 'courier' }); }, 'go_to_work'); a.at(post_); a.send('start_shift', { job: 'courier' }); a.send('start_shift', { job: 'courier' });
    const s = await until(() => a.shift, 'the shift'); expect(s.stops).toHaveLength(OUT_JOBS.courier.stops); expect(a.room.state.cars.get(s.car)?.lent).toBe(a.id); expect(b.room.state.players.get(a.id)!.shift, 'the partner sees it').toContain(s.id);
    const lent = a.room.state.cars.get(s.car)!; b.stand('kolkata', lent.x + 0.8, lent.z); await b.refused(() => { b.send('hop_in', { ride: `own:${s.car}` }); }, 'not_yours'); await b.refused(() => { b.send('tow', { ride: s.car }); }, 'gone');
    await a.refused(() => { a.send('next_stop', {}); }, 'too_far');
    for (let i = 0; i < s.stops.length; i++) { a.stand('kolkata', s.stops[i]!.x, s.stops[i]!.z); a.send('next_stop', {}); a.send('next_stop', {}); await until(() => (i < s.stops.length - 1 ? a.shift?.i === i + 1 : !a.shift), `stop ${i + 1}`); }
    const done = await until(() => a.last<{ pay: number; whole: boolean }>('shift_done'), 'the pay'); expect(done.whole).toBe(true); expect(done.pay).toBeGreaterThan(4 * OUT_JOBS.courier.stop - 1); expect(done.pay).toBeLessThan(250); await until(() => a.life.tasks.find((t) => t.id === 'shift')?.done, 'the task'); expect(await right(a)).toBe(had + done.pay + 300); expect(a.room.state.cars.size).toBe(0); expect(a.life.shiftsToday).toBe(1);
    await db.sql(`insert into shifts (id, home_id, member_id, job, day, pay) select gen_random_uuid(), home_id, member_id, job, day, 1 from shifts, generate_series(1, 4) where member_id = $1`, [a.id]); a.at(post_); await a.refused(() => { a.send('start_shift', { job: 'courier' }); }, 'enough_shifts');
  });
  it('wants the bus driver in the bus, and the guide to know their city', async () => {
    const a = await alone(); for (const job of ['bus', 'guide']) a.send('apply_job', { job, answers: [] }); await until(() => a.life.outJobs.length === 2, 'both jobs'); a.at(campus('station')); a.send('start_shift', { job: 'bus' }); const s = await until(() => a.shift, 'the round');
    a.stand('kolkata', s.stops[0]!.x, s.stops[0]!.z); await a.refused(() => { a.send('next_stop', {}); }, 'in_your_car'); a.send('end_shift', {}); await until(() => !a.shift, 'the end'); expect(a.last<{ pay: number }>('shift_done')!.pay).toBe(0);
    a.at(find('property')); a.send('start_shift', { job: 'guide' }); const g = await until(() => a.shift, 'the tour'); expect(g.stops.map((q) => q.name)).toEqual(KOLKATA.marks.map((m) => m.name));
    const go = (i: number, answer?: number) => { a.stand('kolkata', g.stops[i]!.x, g.stops[i]!.z); a.send('next_stop', answer === undefined ? {} : { answer }); }; await a.refused(() => { go(0); }, 'say_something');
    const good = g.stops[0]!.ask!.answers.indexOf(KOLKATA.marks[0]!.line); go(0, good); const first = await until(() => a.last<{ pay: number; right: boolean }>('stop_done'), 'the first sight'); expect(first.right).toBe(true); go(1, (g.stops[1]!.ask!.answers.indexOf(KOLKATA.marks[1]!.line) + 1) % 3); await until(() => a.count('stop_done') === 2, 'the second'); expect(a.last<{ right: boolean }>('stop_done')!.right).toBe(false); await until(() => !a.shift, 'the end'); await right(a);
  });
  it('examines a pilot, lets them fly, and pays for what was done at its moment', async () => {
    const a = await alone(), port = airportOf('kolkata')!, had = await right(a); a.send('apply_job', { job: 'pilot', answers: [0, 0, 0, 0, 0] }); expect(await until(() => a.last<{ right: number }>('exam'), 'the result')).toMatchObject({ right: 2, of: EXAM.length }); expect(a.life.outJobs).toEqual([]);
    a.send('apply_job', { job: 'pilot', answers: [0, 1, 2, 0, 1] }); await until(() => a.life.outJobs.some((j) => j.job === 'pilot'), 'the licence'); a.stand('kolkata', port.tickets.x, port.tickets.z); await a.refused(() => { a.send('start_shift', { job: 'pilot', to: 'haridwar' }); }, 'no_such_ticket'); expect(a.shift).toBeNull();
    a.send('start_shift', { job: 'pilot', to: 'hyderabad' }); await until(() => a.me.ride && a.inner.outside.trip?.pilot === a.id, 'the cockpit'); a.send('hop_off', { skip: true }); const trip = await until(() => { const t = a.inner.outside.trip; return t && t.at && t.at < Date.now() ? t : null; }, 'the doors');
    await a.refused(() => { a.send('pilot_act', { n: 3 }); }, 'not_now_captain'); for (const [i, act] of PILOT_ACTS.entries()) { trip.at = Date.now() - act.at * 1000; a.send('pilot_act', { n: i }); a.send('pilot_act', { n: i }); await until(() => (a.shift?.acts?.length ?? 0) === i + 1, act.label); }
    trip.at = Date.now() - FLIGHT.end * 1000 + 300; a.send('hop_off', { skip: true }); await until(() => a.me.zone === 'hyderabad' && !a.me.ride, 'Hyderabad'); const done = await until(() => a.last<{ pay: number }>('shift_done'), 'the pay'); expect(done.pay).toBe(FLIGHT_PAY + PILOT_ACTS.length * OUT_JOBS.pilot.stop); await until(() => a.life.tasks.find((t) => t.id === 'captain')?.done, 'the task'); expect(await right(a)).toBe(had + done.pay + 300 + 1000); expect(a.life.tickets).toEqual([]);
  });
});

describe('flats next door', () => {
  it('asks the owner first, then rents by the day, and the key is gone when the rent runs out', async () => {
    const { a, b } = await couple(9000), f = flatsIn('kolkata').find((q) => q.beside)!, let_ = flatsIn('kolkata').find((q) => !q.beside && q.rent)!, not = flatsIn('kolkata').find((q) => !q.rent); a.stand('kolkata', f.door.x, f.door.z);
    await a.refused(() => { a.send('rent_flat', { flat: f.id, days: 1, key: key() }); }, 'ask_first'); await a.refused(() => { a.send('buy_flat', { flat: f.id, key: key() }); }, 'ask_first'); a.send('ask_owner', { flat: f.id }); await until(() => a.life.asked.length === 1, 'the letter'); expect(a.life.asked[0]!.yes).toBe(false); await a.refused(() => { a.send('ask_owner', { flat: f.id }); }, 'asked_already');
    await db.sql('update applications set answer_at = now() where flat = $1', [f.id]); await minute(a); b.send('hello'); await until(() => b.life.asked[0]?.yes, 'the yes'); const had = await right(a), k = key(); for (let i = 0; i < 3; i++) a.send('rent_flat', { flat: f.id, days: 3, key: k }); await until(() => b.life.flats.some((q) => q.flat === f.id && q.until! > Date.now() + 2.9 * DAY), 'the key for both'); await until(() => a.life.tasks.find((t) => t.id === 'keys')?.done, 'the task'); expect(await right(a)).toBe(had - 3 * f.rent! + 1000);
    b.stand('kolkata', f.door.x, f.door.z); b.send('lift', { flat: f.id, up: true }); await until(() => b.me.cy > 3, 'up'); a.send('rent_flat', { flat: f.id, days: 1, key: key() }); await until(() => a.life.flats[0]!.until! > Date.now() + 3.9 * DAY, 'a day more'); a.stand('kolkata', let_.door.x, let_.door.z); if (not) { const p = { x: not.door.x, z: not.door.z }; a.stand('kolkata', p.x, p.z); await a.refused(() => { a.send('rent_flat', { flat: not.id, days: 1, key: key() }); }, 'not_to_let'); }
    a.send('rent_flat', { flat: f.id, days: 2, key: key() }); await db.sql('update rentals set until = now()'); await minute(a); a.send('hello'); await until(() => a.life.flats.length === 0, 'the end of the rent'); expect(a.life.notices.some((q) => q.text.includes('run out'))).toBe(true);
    a.stand('kolkata', f.door.x, f.door.z); a.send('buy_flat', { flat: f.id, key: key() }); await until(() => a.life.flats.some((q) => q.flat === f.id && q.until === undefined), 'our own'); await a.refused(() => { a.send('rent_flat', { flat: f.id, days: 1, key: key() }); }, 'own_flat'); await right(b);
  });
});

describe('leaving the room', () => {
  const homes = async (id: string) => (await db.sql('select 1 from homes where id = $1', [id])).length;
  it('lets the one who left come back while the other is in it, and ends with everything when both have left', async () => {
    const { a, b } = await couple(200), home = a.inner.homeId; a.send('move_out', {}); await until(() => a.count('moved_out') && b.count('partner_left'), 'the leaving'); await a.room.leave(); b.send('hello'); await until(() => b.life.alone, 'alone in it'); expect(await homes(home)).toBe(1);
    const back = await Player.enter(a.token); await until(() => back.room.state.players.size === 2, 'back again'); b.send('hello'); await until(() => !b.life.alone, 'not alone'); expect(back.life.coins).toBeGreaterThan(400);
    b.send('move_out', {}); await until(() => b.count('moved_out'), 'the other leaves'); await b.room.leave(); expect(await homes(home)).toBe(1); back.send('move_out', {}); await until(() => back.count('moved_out'), 'both have left'); await back.room.leave(); expect(await homes(home)).toBe(0);
    for (const t of (await db.sql<{ t: string }>(`select distinct c.table_name as t from information_schema.columns c join information_schema.tables q on q.table_name = c.table_name and q.table_schema = 'public' and q.table_type = 'BASE TABLE' where c.table_schema = 'public' and c.column_name = 'home_id'`)).map((r) => r.t)) expect((await db.sql(`select 1 from ${t} where home_id = $1`, [home])).length, t).toBe(0);
    for (const p of [a, b]) expect((await post<{ state: string }>('me', {}, p.token)).body.state).toBe('new'); expect((await post('enter', {}, a.token)).status).toBe(409); expect((await post('homes', card('Asha'), a.token)).status, 'a new room can be made').toBe(200);
  });
  it('is not left by closing the page, and ends by itself only after a week without anybody, and never for homes from before', async () => {
    const a = await alone(), b = await alone(), home = a.inner.homeId, old = b.inner.homeId, now = new Date(Date.now() - EMPTY_MS - 1000); await db.sql('update homes set expires = false where id = $1', [old]); await a.room.leave(); await b.room.leave(); await wait(100); expect(await homes(home)).toBe(1); await HomeRoom.accounts.sweep(() => false); expect(await homes(home)).toBe(1);
    await db.sql('update homes set seen_at = $2 where id = any($1)', [[home, old], now]); await HomeRoom.accounts.sweep((h) => h === home); expect(await homes(home), 'somebody is in it').toBe(1); await HomeRoom.accounts.sweep(() => false); expect(await homes(home)).toBe(0); expect(await homes(old)).toBe(1);
    await expect(db.sql('delete from ledger where home_id = $1', [old]), 'the ledger is closed again').rejects.toThrow('append-only');
  });
});
