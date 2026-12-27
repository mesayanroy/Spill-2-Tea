import { Client, type Room } from '@colyseus/sdk';
import { ITEMS, SPEECH_MAX, type LifeView, type PairView, type PlayerView } from '@s2t/shared';
import { FARE, FRONT_DOOR, NEAR, ROOF, SERVICES, TOP_SPEED, airportOf, busAt, cityPlan, coachStation, flatSpots, flatsIn, flightPrice, isCity, onFlat, rideOf, trafficNear, newCar, unitsNear, type Flat, type Plan, type Trip, type Unit } from '@s2t/shared/city';
import { matchMaker } from '@colyseus/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { openDb, type Db } from '../src/db';
import { HomeRoom, type Player as Body } from '../src/HomeRoom';
import type { Outside } from '../src/outside';

/**
 * Attacks on the rules of the city: too little money, the same thing twice, somebody who is not there, things that happen while the server waits for the database.
 */
type State = { players: Map<string, PlayerView>; things: Map<string, { kind: string; place: string }>; pair: PairView; trip: string };
type Inner = { homeId: string; state: { players: Map<string, Body> }; outside: Outside & { trip: Trip | null } };
const PORT = 2594, URL_ = `http://localhost:${PORT}`, KOLKATA = cityPlan('kolkata');
let raw: Db, db: Db, server: ReturnType<typeof createApp>, n = 0;

// The database of the server, with a gate in front: a test can hold back one question and let something else happen meanwhile.
type Gate = { when: (q: string, p: unknown[]) => boolean; open: Promise<void>; reached: () => void };
const gates: Gate[] = [];
async function pass(q: string, p: unknown[] = []) { for (const g of [...gates]) if (g.when(q, p)) { g.reached(); await g.open; } }
function hold(when: Gate['when']) {
  let open = () => {}, reached = () => {}; const o = new Promise<void>((r) => { open = r; }), here = new Promise<void>((r) => { reached = r; }), g: Gate = { when, open: o, reached }; gates.push(g);
  return { reached: here, release: () => { const k = gates.indexOf(g); if (k >= 0) gates.splice(k, 1); open(); } };
}
/** The database gives this couple nothing but errors until the answer is called. */
function broken(...ids: string[]) { const g: Gate = { when: (_q, p) => ids.includes(p[0] as string), open: Promise.reject(new Error('the connection was lost')), reached: () => {} }; g.open.catch(() => {}); gates.push(g); return () => { gates.splice(gates.indexOf(g), 1); }; }
beforeAll(async () => {
  raw = await openDb(null, null);
  db = { ...raw, sql: async (q, p) => { await pass(q, p); return raw.sql(q, p); }, tx: (work) => raw.tx((sql) => work(async (q, p) => { await pass(q, p); return sql(q, p); })) };
  server = createApp({ db, supabase: null, webOrigins: ['http://localhost'], livekit: null, trustProxy: false, codeGuesses: 1000 }); await server.listen(PORT);
}, 30_000);
afterAll(async () => { await server.gracefullyShutdown(false); await raw.close(); });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | undefined | null | false, what: string, ms = 6000): Promise<T> { for (const end = Date.now() + ms; Date.now() < end; await wait(10)) { const v = f(); if (v) return v; } throw new Error(`waited too long for ${what}`); }
async function post<T = Record<string, unknown>>(path: string, body: unknown, token = ''): Promise<{ status: number; body: T }> { const r = await fetch(`${URL_}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) }); return { status: r.status, body: (await r.json()) as T }; }
const key = () => `x${n++}`;

class Player {
  got = new Map<string, unknown[]>(); speech = 0;
  constructor(readonly token: string, readonly id: string, readonly room: Room<unknown, State>) { room.onMessage('*', (type, data) => { this.got.set(type as string, [...(this.got.get(type as string) ?? []), data]); }); room.send('hello'); }
  static async enter(token: string) { const r = await post<{ seat: Parameters<Client['consumeSeatReservation']>[0]; memberId: string }>('enter', {}, token); const p = new Player(token, r.body.memberId, (await new Client(URL_).consumeSeatReservation(r.body.seat)) as unknown as Room<unknown, State>); await until(() => p.life, 'the first view of life'); return p; }
  get life() { return this.last<LifeView>('life')!; }
  get me() { return this.room.state.players.get(this.id)!; }
  get trip() { return (this.room.state.trip ? JSON.parse(this.room.state.trip) : null) as Trip | null; }
  /** The room itself, on the server. */
  get inner() { return matchMaker.getLocalRoomById(this.room.roomId) as unknown as Inner; }
  get body() { return this.inner.state.players.get(this.id)!; }
  last<T>(type: string) { return this.got.get(type)?.at(-1) as T | undefined; }
  count = (type: string) => this.got.get(type)?.length ?? 0;
  send = (type: string, data?: unknown) => this.room.send(type, data);
  stand(zone: string, x: number, z: number, y = 0) { Object.assign(this.body, { zone, cx: x, cy: y, cz: z, spot: '', having: '', ride: '' }); }
  at(u: Unit) { this.stand(u.id.split(':')[0]!, u.door.x, u.door.z); }
  async refused(f: () => void, why: string) { const before = this.count('sorry'); f(); await until(() => this.count('sorry') > before, `"${why}"`); expect(this.last('sorry')).toBe(why); }
  /** What this one has, by the database and not by what was sent to the browser. */
  async coins() { return (await raw.sql<{ coins: number }>('select coins from wallets where member_id = $1', [this.id]))[0]!.coins; }
  /** Coins without what optional tasks have paid, which come on their own. */
  async bare() { return (await this.coins()) - (await this.paid('task:%')).s; }
  async paid(like: string) { return (await raw.sql<{ n: number; s: number }>('select count(*)::int as n, coalesce(sum(amount), 0)::int as s from ledger where member_id = $1 and key like $2', [this.id, like]))[0]!; }
  walk(dx: number, dz: number, more: Record<string, unknown> = {}) { const b = this.body; this.send('roam', { x: b.cx + dx, y: b.cy, z: b.cz + dz, yaw: 0, look: 0, pitch: 0, speed: 1.3, motion: 'walk', t: Date.now(), n: this.last<{ n: number }>('correct')?.n ?? 0, ...more }); }
  /** The line breaks, without a word. */
  cut() { (this.room as unknown as { reconnection: { enabled: boolean } }).reconnection.enabled = false; (this.room as unknown as { connection: { transport: { ws: { terminate?: () => void; close: () => void } } } }).connection.transport.ws.close(); }
}
/** What nobody catches while `f` runs. Colyseus answers such an error by closing every room there is. Here it is only written down. */
async function uncaught(f: () => Promise<void>): Promise<string[]> {
  const lost: string[] = [], was = process.listeners('unhandledRejection'); process.removeAllListeners('unhandledRejection'); process.on('unhandledRejection', (e) => { lost.push(String(e)); });
  try { await f(); } finally { process.removeAllListeners('unhandledRejection'); for (const x of was) process.on('unhandledRejection', x); } return lost;
}
/** Sets what is in a purse, with a line in the ledger, as everything has. */
async function purse(p: Player, coins: number) {
  const by = coins - (await p.coins()); if (!by) return;
  await raw.sql(`insert into ledger (home_id, member_id, amount, why, key, day) select home_id, member_id, $2, 'work', $3, current_date from wallets where member_id = $1`, [p.id, by, `test:${key()}`]); await raw.sql('update wallets set coins = coins + $2 where member_id = $1', [p.id, by]);
}
async function sign() { return (await post<{ token: string }>('sign-in', { email: `x${n++}@example.test` })).body.token; }
const card = (name: string) => ({ name, avatar: 'Female_Adult_08', adult: true, timeZone: 'Asia/Kolkata' });
async function couple(coins = 300) {
  const [ta, tb] = [await sign(), await sign()]; await post('homes', card('Asha'), ta); const a = await Player.enter(ta), code = await until(() => a.last<{ code: string }>('door')?.code, 'the code');
  await post('homes/join', { ...card('Ben'), code }, tb); a.send('admit', { id: (await until(() => a.last<{ asking: { id: string } | null }>('door')?.asking, 'the knock')).id, yes: true });
  for (let i = 0; i < 100 && (await post<{ state: string }>('me', {}, tb)).body.state !== 'home'; i++) await wait(20);
  const b = await Player.enter(tb); await until(() => a.room.state.players.size === 2, 'both at home'); for (const p of [a, b]) await purse(p, coins);
  return { a, b, code, home: a.inner.homeId };
}
async function out(...who: Player[]) { for (const p of who) { Object.assign(p.body, { x: 41.1, z: 20.6, seat: '', busy: '' }); p.send('go_out', { roof: false }); } for (const p of who) await until(() => p.me.zone === 'kolkata', 'being out'); }
function find(kind: Unit['kind'], plan: Plan = KOLKATA, from = { x: 60, z: 60 }): Unit { for (const r of [120, 260, 500, 900]) for (let x = from.x - r; x <= from.x + r; x += 60) for (let z = from.z - r; z <= from.z + r; z += 60) { const u = unitsNear(plan, { x, z }, 45).find((q) => q.kind === kind); if (u) return u; } throw new Error(`no ${kind}`); }
const COFFEE = SERVICES.find((s) => s.id === 'coffee')!, ROSES = ITEMS.find((i) => i.kind === 'flowers')!, FLATS = flatsIn('kolkata'), below = (f: Flat) => [f.door.x + Math.sin(f.door.yaw), f.door.z + Math.cos(f.door.yaw)] as const;
/** A cab that is there at once. */
async function cab(p: Player, to = { x: 294, z: 96 }) { const had = p.trip?.id; p.send('cab', { kind: 'cab', ...to, name: 'Somewhere' }); const t = await until(() => p.trip && p.trip.id !== had && p.trip, 'the cab'); p.inner.outside.trip!.comes = Date.now() - 1; return t; }
const order = (p: Player, u: Unit, k = key(), treat = false) => { p.send('order', { shop: u.id, service: 'coffee', key: k, treat }); };
const invited = (p: Player, had: number) => until(() => p.count('asked') > had && p.last<{ id: string }>('asked')!, 'the invitation');
async function flight(p: Player, more: Player[] = []) {
  const port = airportOf('kolkata')!; p.stand('kolkata', port.tickets.x, port.tickets.z);
  for (const q of [p, ...more]) { q.stand('kolkata', port.security.x, port.security.z); q.send('ticket', { to: 'dehradun', by: 'flight', two: false, key: key() }); await until(() => q.life.tickets.length, 'a ticket'); q.send('check_in', {}); await until(() => q.me.cleared, 'security'); q.stand('kolkata', port.gate.x, port.gate.z); }
  return p.life.tickets[0]!.id;
}
const used = async (p: Player) => (await raw.sql<{ n: number }>('select count(*)::int as n from tickets where owner_id = $1 and used_at is not null', [p.id]))[0]!.n;

describe('money', () => {
  it('gives nothing to somebody without the coins for it, and takes nothing', async () => {
    const { a, b } = await couple(3), cafe = find('cafe'), florist = find('flowers'), bank = find('bank'), office = find('post'), f = FLATS[0]!, port = airportOf('kolkata')!; await out(a, b);
    const poor = (f_: () => void) => a.refused(f_, 'not_enough_coins');
    a.at(cafe); b.stand('kolkata', cafe.door.x + 1, cafe.door.z); await poor(() => { order(a, cafe); }); expect(a.me.having).toBe(''); await poor(() => { order(a, cafe, key(), true); }); expect(b.count('asked')).toBe(0);
    a.at(florist); await poor(() => { a.send('buy', { item: ROSES.id, key: key(), shop: florist.id }); });
    a.at(bank); await poor(() => { a.send('coins_for', { size: 'small', key: key() }); }); a.at(office); await poor(() => { a.send('postcard', { text: 'Hello', key: key() }); });
    a.stand('kolkata', ...below(f)); await poor(() => { a.send('buy_flat', { flat: f.id, key: key() }); });
    a.stand('kolkata', port.tickets.x, port.tickets.z); await poor(() => { a.send('ticket', { to: 'dehradun', by: 'flight', two: false, key: key() }); }); await poor(() => { a.send('ticket', { to: 'dehradun', by: 'flight', two: true, key: key() }); });
    a.stand('kolkata', 41, 27); await poor(() => { a.send('cab', { kind: 'cab', x: 294, z: 96, name: 'Hospital' }); }); expect(a.trip).toBeNull();
    await wait(150); expect(await a.coins()).toBe(3); expect(await b.coins()).toBe(3); expect(a.life.tickets).toEqual([]); expect(b.life.tickets).toEqual([]); expect(a.life.flats).toEqual([]); expect(a.life.items.some((i) => i.item === ROSES.id)).toBe(false); expect([...a.room.state.things.values()].some((t) => t.kind === 'note')).toBe(false);
  });
  it('lets nobody ride a bus without the coins', async () => {
    const { a } = await couple(FARE.bus - 1); await out(a); const cars = Array.from({ length: 900 }, newCar);
    const bus = { ...(await until(() => { const now = Date.now() / 1000, k = trafficNear(KOLKATA, now, 12, { x: 96, z: 60 }, 700, cars); return cars.slice(0, k).find((c) => c.kind === 'bus' && c.standing && c.wait > 1.5); }, 'a bus', 25_000)) };
    a.stand('kolkata', bus.x + 3, bus.z); await a.refused(() => { a.send('hop_in', { ride: `bus:${bus.id}` }); }, 'not_enough_coins'); expect(a.body.ride).toBe(''); expect(Math.hypot(a.body.cx - bus.x - 3, a.body.cz - bus.z)).toBeLessThan(0.1);
  }, 40_000);
  it('books the same key once, also when it comes five times at once', async () => {
    const { a, b } = await couple(2000), cafe = find('cafe'), florist = find('flowers'), bank = find('bank'), office = find('post'), f = FLATS[0]!; await out(a); await purse(a, 20_000);
    const five = async (name: string, data: Record<string, unknown>, like: string, price: number) => { const k = key(), had = await a.bare(); for (let i = 0; i < 5; i++) a.send(name, { ...data, key: k }); await wait(350); expect(await a.paid(`${like}:${k}`), name).toEqual({ n: 1, s: -price }); expect(await a.bare(), name).toBe(had - price); };
    a.at(cafe); await five('order', { shop: cafe.id, service: 'coffee', treat: false }, 'order', COFFEE.price); a.at(florist); await five('buy', { item: ROSES.id, shop: florist.id }, 'buy', ROSES.price); await until(() => a.life.items.some((i) => i.item === ROSES.id), 'the roses'); expect(a.life.items.filter((i) => i.item === ROSES.id).length).toBe(1);
    a.at(bank); const hers = await b.bare(); await five('coins_for', { size: 'medium' }, 'present', 50); expect(await b.bare()).toBe(hers + 50); a.at(office); await five('postcard', { text: 'Once' }, 'card', 6); await until(() => [...a.room.state.things.values()].some((t) => t.kind === 'note'), 'the card'); expect([...a.room.state.things.values()].filter((t) => t.kind === 'note').length).toBe(1);
    await wait(3000); // no more than forty wishes in five seconds
    await five('ticket', { to: 'dehradun', by: 'flight', two: false }, 'ticket', flightPrice('kolkata', 'dehradun')!); await until(() => a.life.tickets.length, 'the ticket'); expect(a.life.tickets.length).toBe(1); a.stand('kolkata', ...below(f)); await five('buy_flat', { flat: f.id }, 'flat', f.price); await until(() => a.life.flats.length, 'the key'); expect(a.life.flats.length).toBe(1);
  }, 20_000);
  it('serves and charges once for two orders at the same moment', async () => {
    const { a } = await couple(), cafe = find('cafe'); await out(a); a.at(cafe); const had = await a.coins();
    order(a, cafe); order(a, cafe); await until(() => a.me.having, 'a cup'); await wait(200);
    expect(had - (await a.coins()), 'one person can have one coffee at a time').toBe(COFFEE.price);
  });
  it('sells one flat to one of the two when both want it at the same moment', async () => {
    const { a, b, home } = await couple(20_000), f = FLATS[0]!; await out(a, b); for (const p of [a, b]) p.stand('kolkata', ...below(f));
    a.send('buy_flat', { flat: f.id, key: key() }); b.send('buy_flat', { flat: f.id, key: key() }); await until(() => a.count('sorry') + b.count('sorry') === 1 && a.life.flats.length && b.life.flats.length, 'one sale'); await wait(100);
    expect([a.last('sorry'), b.last('sorry')].filter(Boolean)).toEqual(['own_flat']); expect((await a.bare()) + (await b.bare())).toBe(40_000 - f.price); expect((await raw.sql('select 1 from flats where home_id = $1', [home])).length).toBe(1);
  });
  it('sells no flat from afar, from another city, or that does not exist', async () => {
    const { a } = await couple(20_000), f = FLATS[0]!, h = flatsIn('haridwar')[0] ?? flatsIn('dehradun')[0]!; await out(a);
    for (const flat of [f.id, h.id, 'nothing', 'constructor', '__proto__']) await a.refused(() => { a.send('buy_flat', { flat, key: key() }); }, 'too_far');
    a.stand('kolkata', ...below(h)); await a.refused(() => { a.send('buy_flat', { flat: h.id, key: key() }); }, 'too_far'); expect(await a.coins()).toBe(20_000);
  });
  it('tells the partner only of flats that were really bought', async () => {
    const { a, b } = await couple(40_000), [f, g] = [FLATS[0]!, FLATS[1]!], k = key(); await out(a, b); a.stand('kolkata', ...below(f)); a.send('buy_flat', { flat: f.id, key: k }); await until(() => b.count('flat_bought') === 1, 'the first flat');
    a.stand('kolkata', ...below(g)); a.send('buy_flat', { flat: g.id, key: k }); await wait(300); expect(a.life.flats.map((q) => q.flat)).toEqual([f.id]);
    expect(b.count('flat_bought'), 'the partner hears of one flat').toBe(1); expect([...a.inner.outside.flats]).toEqual([f.id]);
  });
  it('takes no coins for a postcard when there is no room for another note', async () => {
    const { a, home } = await couple(), office = find('post'); await out(a); a.at(office); for (let k = 0; k < 24; k++) await HomeRoom.life.note(home, a.id, 'a note', 'fridge', false); const had = await a.coins();
    a.send('postcard', { text: 'No room for this one', key: key() }); await until(() => a.last('sorry') === 'enough_notes', 'the refusal'); expect(await a.coins(), 'nothing was sent, so nothing is paid').toBe(had);
  });
  it('takes no coins for a postcard, an order or a present that makes no sense', async () => {
    const { a } = await couple(), office = find('post'), cafe = find('cafe'), bank = find('bank'); await out(a); a.at(office);
    for (const bad of [{ text: '', key: key() }, { text: '   ', key: key() }, { text: 'x'.repeat(301), key: key() }, { text: 7, key: key() }, { text: 'no key' }, { text: 'a key too long', key: 'k'.repeat(500) }, null, 'text', []]) a.send('postcard', bad);
    a.at(cafe); for (const bad of [{ shop: cafe.id, service: 'nothing', key: key(), treat: false }, { shop: cafe.id, service: 'constructor', key: key(), treat: false }, { shop: `${cafe.id}x`, service: 'coffee', key: key(), treat: false }, { shop: 'kolkata:', service: 'coffee', key: key(), treat: false }, { shop: cafe.id, service: 'coffee', key: key(), treat: 'yes' }, { shop: cafe.id, service: 'coffee', key: key() }]) a.send('order', bad);
    a.at(bank); for (const bad of [{ size: 'all', key: key() }, { size: 500, key: key() }, { size: 'small', amount: 9999 }, { size: '__proto__', key: key() }]) a.send('coins_for', bad);
    await wait(300); expect(await a.coins()).toBe(300); expect(a.body.having).toBe(''); expect([...a.room.state.things.values()].some((t) => t.kind === 'note')).toBe(false); expect(a.last('sorry')).not.toBe('try_again');
  });
  it('gives no more than there is when presents come one after the other', async () => {
    const { a, b } = await couple(130), bank = find('bank'); await out(a); a.at(bank); const both = (await a.coins()) + (await b.coins());
    for (let k = 0; k < 6; k++) a.send('coins_for', { size: 'large', key: key() }); await until(() => a.count('sorry') === 5, 'five refusals'); await wait(100); expect(await a.coins()).toBeLessThan(120); expect(await a.coins()).toBeGreaterThanOrEqual(0); expect(b.count('coins_for_you')).toBe(1); expect((await raw.sql<{ s: number }>(`select coalesce(sum(amount), 0)::int as s from ledger where member_id in ($1, $2) and key like 'present:%'`, [a.id, b.id]))[0]!.s).toBe(0); expect((await a.coins()) + (await b.coins())).toBeGreaterThanOrEqual(both);
  });
});

describe('treating', () => {
  async function table(coins = 300) { const { a, b } = await couple(coins), cafe = find('cafe'); await out(a, b); a.at(cafe); b.stand('kolkata', cafe.door.x + 1, cafe.door.z); return { a, b, cafe }; }
  it('costs nobody anything when the other says no', async () => {
    const { a, b, cafe } = await table(); order(a, cafe, key(), true); const q = await invited(b, 0); b.send('answer', { id: q.id, yes: false }); await until(() => a.last<{ why: string }>('ask_closed')?.why === 'not_now', 'the answer'); b.send('answer', { id: q.id, yes: true }); a.send('answer', { id: q.id, yes: true }); await wait(200);
    expect([await a.coins(), await b.coins(), a.body.having, b.body.having]).toEqual([300, 300, '', '']);
  });
  it('asks only somebody who is awake, in the same city and near', async () => {
    const { a, b, cafe } = await table(), no = () => a.refused(() => { order(a, cafe, key(), true); }, 'come_over');
    b.stand('kolkata', cafe.door.x + 30, cafe.door.z); await no(); b.stand('dehradun', cafe.door.x, cafe.door.z); await no(); b.stand('kolkata', cafe.door.x, cafe.door.z, 40); await no(); b.send('go_in', { far: true }); await until(() => b.me.zone === '', 'home'); await no();
    await b.room.leave(); await until(() => a.room.state.players.get(b.id)!.asleep, 'sleep'); await no(); expect(await a.coins()).toBe(300);
  });
  it('serves nobody when the coins are gone by the time the other says yes', async () => {
    const { a, b, cafe } = await table(); order(a, cafe, key(), true); const q = await invited(b, 0); await purse(a, COFFEE.price * 2 - 1); await a.refused(() => { b.send('answer', { id: q.id, yes: true }); }, 'not_enough_coins'); await wait(100);
    expect(await a.coins()).toBe(COFFEE.price * 2 - 1); expect([a.body.having, b.body.having]).toEqual(['', '']);
  });
  it('does not pay for a guest who has gone home before saying yes', async () => {
    const { a, b, cafe } = await table(); order(a, cafe, key(), true); const q = await invited(b, 0); b.send('go_in', { far: true }); await until(() => b.me.zone === '', 'home'); b.send('answer', { id: q.id, yes: true }); await wait(300);
    expect(b.body.having).toBe(''); expect(300 - (await a.coins()), 'whoever is not there is not paid for').toBeLessThanOrEqual(COFFEE.price);
  });
  it('does not pay for a host who has gone home before the guest says yes', async () => {
    const { a, b, cafe } = await table(); order(a, cafe, key(), true); const q = await invited(b, 0); a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home'); b.send('answer', { id: q.id, yes: true }); await wait(300);
    expect(a.body.having).toBe(''); expect(300 - (await a.coins()), 'whoever is not there is not paid for').toBeLessThanOrEqual(COFFEE.price);
  });
  it('leaves somebody where they are who has walked far away meanwhile', async () => {
    const { a, b, cafe } = await table(); order(a, cafe, key(), true); const q = await invited(b, 0); a.stand('kolkata', cafe.door.x + 400, cafe.door.z); b.send('answer', { id: q.id, yes: true }); await wait(300);
    expect(Math.hypot(a.body.cx - cafe.door.x, a.body.cz - cafe.door.z), 'the host stays where they walked to').toBeGreaterThan(300);
  });
});

describe('riding', () => {
  it('lets nobody board with a ticket of another, for another city, without security, or used', async () => {
    const { a, b } = await couple(2000), port = airportOf('kolkata')!, far = airportOf('dehradun')!; await out(a, b); const mine = await flight(a); b.stand('kolkata', port.gate.x, port.gate.z); Object.assign(b.body, { cleared: true });
    await b.refused(() => { b.send('board', { ticket: mine }); }, 'no_ticket'); for (const ticket of ['', 'x', '__proto__', `${mine}'`]) b.send('board', { ticket }); await wait(100); expect(b.body.ride).toBe('');
    a.stand('dehradun', far.gate.x, far.gate.z); await a.refused(() => { a.send('board', { ticket: mine }); }, 'no_ticket'); a.stand('kolkata', port.gate.x + 60, port.gate.z); await a.refused(() => { a.send('board', { ticket: mine }); }, 'too_far');
    a.stand('kolkata', port.gate.x, port.gate.z); a.body.cleared = false; await a.refused(() => { a.send('board', { ticket: mine }); }, 'security_first'); a.body.cleared = true;
    a.send('board', { ticket: mine }); a.send('board', { ticket: mine }); await until(() => a.me.ride, 'a seat'); const ride = a.me.ride; await wait(100); expect(a.body.ride).toBe(ride); a.send('hop_off', { skip: true }); await until(() => a.trip && Date.now() > a.trip.at + 200, 'leaving', 9000); a.send('hop_off', { skip: true }); await until(() => a.me.zone === 'dehradun', 'landing'); expect(await used(a)).toBe(1); expect(a.body.cleared).toBe(false);
    a.stand('kolkata', port.gate.x, port.gate.z); a.body.cleared = true; await a.refused(() => { a.send('board', { ticket: mine }); }, 'no_ticket');
  }, 20_000);
  it('lets nobody into a ride that is not there, not yet there, elsewhere or gone', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); const before = a.trip; expect(before).toBeNull(); a.send('cab', { kind: 'cab', x: 294, z: 96, name: 'Hospital' }); const t = await until(() => a.trip, 'the cab');
    a.stand('kolkata', t.x0, t.z0); await a.refused(() => { a.send('hop_in', { ride: t.id }); }, 'too_far'); a.inner.outside.trip!.comes = Date.now() - 1; await a.refused(() => { a.send('hop_in', { ride: 'other' }); }, 'gone');
    a.stand('kolkata', t.x0 + NEAR.cab + 2, t.z0); await a.refused(() => { a.send('hop_in', { ride: t.id }); }, 'too_far'); a.stand('kolkata', t.x0, t.z0, 40); await a.refused(() => { a.send('hop_in', { ride: t.id }); }, 'too_far'); a.stand('dehradun', t.x0, t.z0); await a.refused(() => { a.send('hop_in', { ride: t.id }); }, 'gone');
    b.stand('kolkata', t.x0 + 200, t.z0); a.stand('kolkata', t.x0, t.z0); a.send('hop_in', { ride: t.id }); await until(() => a.trip!.at && Date.now() > a.trip!.at + 100, 'leaving', 5000); b.stand('kolkata', t.x0, t.z0); await b.refused(() => { b.send('hop_in', { ride: t.id }); }, 'gone');
    for (const ride of ['bus:', 'bus:NaN', 'bus:-1', 'bus:0.5', 'bus:1e9', 'bus:99999999', 'bus:Infinity']) b.send('hop_in', { ride }); await wait(250); expect(b.body.ride).toBe(''); expect(b.last('sorry')).not.toBe('try_again');
  }, 20_000);
  it('moves only the one who skips, and the other rides on', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); const t = await cab(a); for (const p of [a, b]) { p.stand('kolkata', t.x0, t.z0); p.send('hop_in', { ride: t.id }); await until(() => p.me.ride, 'a seat'); }
    await until(() => Date.now() > a.trip!.at + 400, 'leaving', 5000); b.send('hop_off', { skip: true }); await until(() => !b.me.ride, 'being there'); expect(Math.hypot(b.me.cx - t.x1, b.me.cz - t.z1)).toBeLessThan(20); expect(rideOf(a.body.ride)?.id).toBe(t.id); expect(a.trip?.id).toBe(t.id); expect((await a.paid('ride:%')).n).toBe(1); expect((await b.paid('ride:%')).n).toBe(0);
  }, 20_000);
  it('puts somebody who cannot pay the cab at the kerb where they got in', async () => {
    const { a } = await couple(); await out(a); a.stand('kolkata', 41, 27); const t = await cab(a); a.stand('kolkata', t.x0, t.z0); a.send('hop_in', { ride: t.id }); await until(() => a.me.ride, 'a seat'); await purse(a, 1);
    await until(() => a.last('sorry') === 'not_enough_coins', 'the refusal', 5000); await until(() => !a.trip && !a.me.ride, 'the kerb'); expect(await a.coins()).toBe(1); expect(Math.hypot(a.body.cx - t.x0, a.body.cz - t.z0), 'metres from where they got in').toBeLessThan(14);
  }, 12_000);
  it('charges for a cab also when one skips just as it leaves', async () => {
    const { a } = await couple(); await out(a); a.stand('kolkata', 41, 27); const t = await cab(a); a.stand('kolkata', t.x0, t.z0); a.send('hop_in', { ride: t.id }); await until(() => a.trip?.at, 'a seat');
    // Asked in the same moment the doors close, before the clock of the room has come round to it.
    a.inner.outside.trip!.at = Date.now() - 1; const p = a.body; await (a.inner.outside.wishes.hop_off as (me: string, p: Body, m: { skip: boolean }) => void)(a.id, p, { skip: true });
    await wait(3000); expect(Math.hypot(a.body.cx - t.x1, a.body.cz - t.z1), 'they are there').toBeLessThan(20); expect((await a.paid('ride:%')).s, 'and have paid').toBe(-t.fare);
  }, 12_000);
  it('uses up a ticket for every flight, whenever one skips', async () => {
    const { a } = await couple(5000); await out(a); let flown = 0;
    // Nothing but messages a browser can send: "skip", again and again, around the moment the doors close. It works when one of them is read before the clock of the room comes round, so it is tried a few times.
    for (let k = 0; k < 5 && flown === (await used(a)); k++) {
      const ticket = await flight(a), inner = a.inner.outside; a.send('board', { ticket }); await until(() => a.trip?.at, 'a seat'); a.send('hop_off', { skip: true }); const at = await until(() => inner.trip!.at - Date.now() < 700 && inner.trip!.at, 'the doors');
      while (Date.now() < at - 20) await wait(1); while (Date.now() < at + 60 && a.body.ride) { a.send('hop_off', { skip: true }); await wait(3); } await wait(300); if (a.body.zone === 'dehradun') flown++; await wait(3000);
    }
    expect(await used(a), 'every flight uses up a ticket').toBe(flown);
  }, 40_000);
  it('lets whoever called the cab pay, also when only the other rides', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); const t = await cab(a); b.stand('kolkata', t.x0, t.z0); a.stand('kolkata', t.x0 + 300, t.z0); b.send('hop_in', { ride: t.id }); await until(() => Date.now() > (b.trip?.at || Infinity) + 300, 'leaving', 20_000);
    expect(await b.coins(), 'the phone says that whoever called pays').toBe(300);
  }, 25_000);
  it('leaves the cab of the one alone when the other calls one in another city', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); b.stand('dehradun', 41, 27); a.send('cab', { kind: 'cab', x: 294, z: 96, name: 'Hospital' }); const t = await until(() => a.trip, 'the cab');
    b.send('cab', { kind: 'cab', x: 294, z: 96, name: 'Elsewhere' }); await wait(300); expect(a.trip?.id, 'the cab of the one is still on its way').toBe(t.id);
  });
  it('does not let a cab nobody wants any more keep the other from calling one', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); b.stand('dehradun', 41, 27); await cab(a); a.send('go_in', { far: true }); await until(() => a.me.zone === '' && !a.trip, 'home, and no cab');
    b.send('cab', { kind: 'cab', x: 294, z: 96, name: 'Elsewhere' }); await until(() => b.trip?.by === b.id, 'the cab of the other');
  });
  it('comes home from an aeroplane, and the other flies on', async () => {
    const { a, b } = await couple(2000); await out(a, b); const mine = await flight(a, [b]); a.send('board', { ticket: mine }); await until(() => a.me.ride, 'a seat'); b.send('board', { ticket: b.life.tickets[0]!.id }); await until(() => b.me.ride, 'the seat beside'); await until(() => Date.now() > a.trip!.at + 300, 'leaving', 8000);
    a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home'); expect(a.body.ride).toBe(''); expect(a.trip, 'the flight goes on').not.toBeNull(); expect(b.body.ride).not.toBe(''); b.send('hop_off', { skip: true }); await until(() => b.me.zone === 'dehradun', 'landing'); await until(() => !a.trip, 'the end of it'); expect([await used(a), await used(b)]).toEqual([1, 1]); expect([a.body.zone, a.body.cx === b.body.cx]).toEqual(['', false]);
  }, 20_000);
  it('seats nobody in an aeroplane who went home while the tickets were looked at', async () => {
    const { a, b } = await couple(2000); await out(a); const ticket = await flight(a); let seen = 0; const g = hold((q, p) => q.includes('from tickets where owner_id') && !q.includes('order by') && [a.id, b.id].includes(p[0] as string) && ++seen === 2);
    a.send('board', { ticket }); await g.reached; a.send('go_in', { far: true }); await until(() => a.body.zone === '', 'home'); g.release(); await wait(300); expect([a.body.zone, a.body.ride], 'at home, and in nothing').toEqual(['', '']);
  });
  it('survives somebody leaving the city at the moment a cab cannot be paid', async () => {
    const { a, home } = await couple(); await out(a); a.stand('kolkata', 41, 27); const t = await cab(a); a.stand('kolkata', t.x0, t.z0); a.send('hop_in', { ride: t.id }); await until(() => a.me.ride, 'a seat'); await purse(a, 1);
    const lost = await uncaught(async () => { const g = hold((q, p) => q.startsWith('select') && q.includes('wallets') && p[0] === home); await g.reached; a.send('go_in', { far: true }); await until(() => a.body.zone === '', 'home'); g.release(); await wait(400); });
    expect(lost).toEqual([]);
  }, 12_000);
  it('survives a database that does not answer once while a cab leaves', async () => {
    const { a, home } = await couple(); await out(a); a.stand('kolkata', 41, 27); const t = await cab(a); a.stand('kolkata', t.x0, t.z0); a.send('hop_in', { ride: t.id }); await until(() => a.me.ride, 'a seat'); const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    try { expect(await uncaught(async () => { const stop = broken(home, a.id); await wait(3200); stop(); })).toEqual([]); } finally { quiet.mockRestore(); }
  }, 12_000);
  it('survives a database that does not answer once when a page says hello', async () => {
    const { a, home } = await couple(); expect(await uncaught(async () => { const stop = broken(home, a.id); a.send('hello'); await wait(300); stop(); })).toEqual([]);
  });
  it('finds somebody who closes the page in a waiting cab again beside it', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); const t = await cab(a); a.stand('kolkata', t.x0, t.z0); b.stand('kolkata', t.x0 + 20, t.z0); a.send('hop_in', { ride: t.id }); await until(() => a.me.ride, 'a seat'); expect(a.trip!.at).toBeGreaterThan(Date.now() + 5000);
    await a.room.leave(); await until(() => b.room.state.players.get(a.id)?.asleep, 'sleep'); const again = await Player.enter(a.token); expect(Math.hypot(again.body.cx - t.x0, again.body.cz - t.z0), 'metres from the cab').toBeLessThan(14);
  });
  it('goes home while being served, and keeps nothing of it', async () => {
    const { a } = await couple(), cafe = find('cafe'); await out(a); a.at(cafe); order(a, cafe); await until(() => a.me.having, 'a cup'); await a.refused(() => { a.send('cab', { kind: 'cab', x: 294, z: 96, name: 'x' }); }, 'busy'); await a.refused(() => { order(a, cafe); }, 'busy'); a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home'); expect([a.body.having, a.body.spot, a.body.ride]).toEqual(['', '', '']);
  });
});

describe('where one can be', () => {
  it('never believes a place that is not a number, or off the map', async () => {
    const { a } = await couple(); await out(a); await wait(100); const [x, z] = [a.body.cx, a.body.cz];
    for (const bad of [{ x: NaN }, { x: Infinity }, { x: -Infinity }, { z: 1e9 }, { z: -1e9 }, { x: '5' }, { x: null }, { y: NaN }, { y: 1e9 }, { yaw: NaN }, { speed: 1e9 }, { t: NaN }, { motion: 'fly' }, { x: 9000 }, { z: -9000 }]) a.walk(0, 0, bad); a.send('roam', null); a.send('roam', 'x'); await wait(200);
    expect([a.body.cx, a.body.cz, a.body.cy]).toEqual([x, z, 0]); for (const v of [a.body.cx, a.body.cy, a.body.cz, a.body.cyaw, a.body.look, a.body.speed]) expect(Number.isFinite(v)).toBe(true);
    for (const bad of [{ x: NaN, y: 0, z, yaw: 0, pose: 'sit' }, { x, y: 0, z, yaw: NaN, pose: 'sit' }, { x, y: 0, z, yaw: 0, pose: 'stand' }]) a.send('rest', bad); await wait(100); expect(a.body.spot).toBe('');
    const cabs = [{ x: NaN, z: 0 }, { x: 1e12, z: 0 }]; for (const c of cabs) a.send('cab', { kind: 'cab', name: 'x', ...c }); a.send('cab', { kind: 'cab', x: -9000, z: 9000, name: 'the edge of the world' }); const t = await until(() => a.trip, 'a cab to the edge'); expect(Math.abs(t.x1)).toBeLessThanOrEqual(KOLKATA.city.half + 60); expect(Number.isFinite(t.fare) && t.fare > 0).toBe(true);
  });
  it('does not let many small steps be faster than anybody can run', async () => {
    const { a } = await couple(); await out(a); a.stand('kolkata', 96, 60); a.inner.outside.touch(a.id, Date.now()); await wait(60); const from = a.body.cx, began = Date.now();
    for (let k = 1; k <= 300; k++) a.walk(0, 0, { x: from + k * 0.7 }); await wait(400); const s = (Date.now() - began) / 1000;
    expect(a.body.cx - from, `metres in ${s.toFixed(1)} seconds`).toBeLessThan(TOP_SPEED * s + 3);
  });
  it('sits only near, and not on the lap of the other', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 96, 60); b.stand('kolkata', 97, 60); const rest = (p: Player, x: number, y = 0.46, z = 60) => { p.send('rest', { x, y, z, yaw: 0, pose: 'sit' }); };
    await a.refused(() => { rest(a, 100); }, 'too_far'); await a.refused(() => { rest(a, 96, 3); }, 'too_far'); rest(b, 97.5); await until(() => b.me.spot, 'a seat'); await a.refused(() => { rest(a, 97.4); }, 'taken'); expect(a.body.spot).toBe('');
  });
  it('does not let anybody climb into the air by resting again and again', async () => {
    const { a } = await couple(); await out(a); a.stand('kolkata', 96, 60); for (let k = 1; k <= 12; k++) a.send('rest', { x: 96, y: 1.5 * k, z: 60, yaw: 0, pose: 'lie' }); await wait(200); expect(a.body.cy, 'metres above the street').toBeLessThan(2);
  });
  it('takes the lift only at its door', async () => {
    const { a } = await couple(), f = FLATS[0]!, far = flatsIn('dehradun')[0]!; await out(a); for (const flat of [f.id, far.id, 'nothing']) for (const up of [true, false]) await a.refused(() => { a.send('lift', { flat, up }); }, 'too_far');
    a.stand('kolkata', ...below(f)); a.send('lift', { flat: f.id, up: true }); await until(() => a.me.cy === f.y, 'the top'); await a.refused(() => { a.send('lift', { flat: f.id, up: true }); }, 'too_far'); await a.refused(() => { a.send('lift', { flat: FLATS[1]!.id, up: false }); }, 'too_far'); await a.refused(() => { a.send('cab', { kind: 'cab', x: 0, z: 0, name: 'x' }); }, 'down_first');
    a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home'); a.send('lift', { flat: f.id, up: true }); await wait(100); expect(a.body.zone).toBe('');
  });
  it('lets one walk on a flat one only looks at after both have been away', async () => {
    const { a, b } = await couple(), f = FLATS[0]!, mid = onFlat(f, { x: 0, z: 3 }); await out(a); a.stand('kolkata', ...below(f)); a.send('lift', { flat: f.id, up: true }); await until(() => a.me.cy === f.y, 'the top'); a.stand('kolkata', mid.x, mid.z, f.y); await wait(50);
    a.walk(0.3, 0); await until(() => Math.abs(a.body.cx - mid.x - 0.3) < 0.01, 'a step before leaving'); await a.room.leave(); await b.room.leave(); await wait(400); const again = await Player.enter(a.token); expect(again.body.cy).toBeCloseTo(f.y); const x = again.body.cx; await wait(100); again.walk(0.3, 0); await wait(200); expect(again.body.cx - x, 'a step after coming back').toBeCloseTo(0.3);
  });
  it('is found again on the roof and in a flat of our own', async () => {
    const { a, b } = await couple(20_000), f = FLATS[0]!; await out(a, b); a.stand('kolkata', ...below(f)); a.send('buy_flat', { flat: f.id, key: key() }); await until(() => a.life.flats.length, 'the key'); a.send('lift', { flat: f.id, up: true }); await until(() => a.me.cy === f.y, 'the top'); const bed = onFlat(f, flatSpots(f).bed[0]!); a.stand('kolkata', bed.x, bed.z, f.y); a.send('rest', { x: bed.x, y: f.y + 0.56, z: bed.z, yaw: bed.yaw, pose: 'lie' }); await until(() => a.me.spot, 'lying down');
    b.stand('kolkata', 43, 15.2, ROOF.y); await a.room.leave(); await b.room.leave(); await wait(400); const [c, d] = [await Player.enter(a.token), await Player.enter(b.token)]; expect(c.body.cy).toBeCloseTo(f.y); expect(c.body.spot).toBe(''); expect(d.body.cy).toBeCloseTo(ROOF.y); const x = c.body.cx; await wait(80); c.walk(0.3, 0); await until(() => Math.abs(c.body.cx - x - 0.3) < 0.01, 'a step in the flat');
  });
});

describe('two at once, and the line breaking', () => {
  async function hug() { const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 96, 60); b.stand('kolkata', 97, 60); a.send('ask', { action: 'hug' }); b.send('answer', { id: (await invited(b, 0)).id, yes: true }); await until(() => a.room.state.pair.action === 'hug', 'the hug'); return { a, b }; }
  it('ends a hug when one of the two goes home', async () => {
    const { a, b } = await hug(); a.send('go_in', { far: true }); await until(() => a.body.zone === '', 'home'); await wait(900); expect(a.room.state.pair.id, 'nobody hugs somebody in another place').toBe(''); expect(b.body.zone).toBe('kolkata');
  });
  it('and leaves the one at home in the house when that hug ends', async () => {
    const { a, b } = await hug(); a.send('go_in', { far: true }); await until(() => a.body.zone === '', 'home'); b.send('stop'); await wait(1200); expect(Math.hypot(a.body.x - FRONT_DOOR.x, a.body.z - FRONT_DOOR.z), 'metres from their own front door').toBeLessThan(6);
  });
  it('lets the other ride on when the line of one breaks, and puts that one at a kerb', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); const t = await cab(a); for (const p of [a, b]) { p.stand('kolkata', t.x0, t.z0); p.send('hop_in', { ride: t.id }); await until(() => p.me.ride, 'a seat'); } await until(() => Date.now() > a.trip!.at + 1500, 'leaving', 6000);
    b.cut(); await until(() => a.room.state.players.get(b.id)?.online === false, 'the line', 5000); expect(rideOf(a.body.ride)?.id).toBe(t.id); const at = a.inner.state.players.get(b.id)!; expect(at.ride).toBe(''); expect(Number.isFinite(at.cx)).toBe(true); const again = await Player.enter(b.token); expect(again.body.zone).toBe('kolkata'); expect(again.body.cy).toBe(0); a.send('hop_off', { skip: true }); await until(() => !a.trip, 'the end'); expect((await a.paid('ride:%')).n).toBe(1);
  }, 20_000);
  it('leaves no trip and no riders behind when both go in the middle of one', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 41, 27); const t = await cab(a); for (const p of [a, b]) { p.stand('kolkata', t.x0, t.z0); p.send('hop_in', { ride: t.id }); await until(() => p.me.ride, 'a seat'); } await until(() => Date.now() > a.trip!.at + 800, 'leaving', 6000); await a.room.leave(); await until(() => b.room.state.players.get(a.id)?.asleep, 'sleep'); await b.room.leave(); await wait(400);
    const again = await Player.enter(a.token); expect(again.trip).toBeNull(); expect(again.body.zone).toBe('kolkata'); expect(again.body.ride).toBe(''); expect(isCity(again.body.zone)).toBe(true);
  }, 20_000);
});

describe('nobody but the two', () => {
  it('lets no third account in, and shows it nothing', async () => {
    const { a, code } = await couple(), token = await sign(); await post('homes/join', { ...card('Cyn'), code }, token); expect((await post<{ state: string }>('me', {}, token)).body.state).not.toBe('home'); await expect(new Client(URL_).joinById(a.room.roomId)).rejects.toThrow(); await expect(new Client(URL_).joinById(a.room.roomId, { memberId: a.id, homeId: a.inner.homeId, auth: { memberId: a.id } })).rejects.toThrow();
    await post('homes', card('Cyn'), token); const c = await Player.enter(token); expect(c.room.roomId).not.toBe(a.room.roomId); expect(c.room.state.players.has(a.id)).toBe(false);
  });
  it('keeps flats and tickets behind row level security, for reading only', async () => {
    const { a, b, home } = await couple(20_000), stranger = await couple(), f = FLATS[0]!; await out(a); a.stand('kolkata', ...below(f)); a.send('buy_flat', { flat: f.id, key: key() }); a.send('ticket', { to: 'dehradun', by: 'flight', two: true, key: key() }); await until(() => b.life.tickets.length && b.life.flats.length, 'the things');
    const as = <T>(role: string, id: string, q: string) => raw.tx(async (sql) => { await sql(`set local role ${role}`); await sql(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: id })]); return sql<T>(q); });
    for (const t of ['flats', 'tickets']) {
      expect((await as('authenticated', b.id, `select 1 from ${t}`)).length, t).toBe(t === 'flats' ? 1 : 2); expect((await as('authenticated', stranger.a.id, `select 1 from ${t} where home_id = '${home}'`)).length, t).toBe(0); await expect(as('anon', '', `select 1 from ${t}`), t).rejects.toThrow('permission denied');
      await expect(as('authenticated', a.id, `delete from ${t}`), t).rejects.toThrow('permission denied'); await expect(as('authenticated', a.id, `update ${t} set price = 0`), t).rejects.toThrow('permission denied');
    }
    await expect(as('authenticated', a.id, `insert into tickets (home_id, owner_id, from_city, to_city, kind, price) values ('${home}', '${a.id}', 'kolkata', 'dehradun', 'flight', 0)`)).rejects.toThrow('permission denied');
  });
  it('hands photographs and voice signals to the partner alone, small and few, and says nothing about them', async () => {
    const said: string[] = [], spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((k) => vi.spyOn(console, k).mockImplementation((...x: unknown[]) => { said.push(x.map(String).join(' ')); }));
    try {
      const SECRET = 'violet-umbrella', { a, b } = await couple(), stranger = await couple(), office = find('post'); a.send('signal', { kind: 'offer', data: SECRET }); await wait(100); expect(b.count('signal'), 'not before both have joined the voice chat').toBe(0);
      for (const p of [a, b]) p.send('voice', { on: true }); await until(() => a.body.voice && b.body.voice, 'the voice chat'); for (let k = 0; k < 120; k++) a.send('signal', { kind: 'ice', data: SECRET }); a.send('signal', { kind: 'offer', data: 'x'.repeat(20_001) }); a.send('signal', { kind: 'call', data: SECRET }); await wait(300); expect(b.count('signal')).toBeLessThanOrEqual(80); expect(b.count('signal')).toBeGreaterThan(70); expect(a.count('signal') + stranger.a.count('signal')).toBe(0);
      const heard: number[] = []; b.room.onMessageBytes?.('speech', (x: Uint8Array) => { heard.push(x.length); }); a.room.sendBytes('speech', new Uint8Array(SPEECH_MAX + 1)); a.room.sendBytes('speech', new Uint8Array(100)); await wait(200); expect(heard.filter((x) => x > SPEECH_MAX)).toEqual([]);
      for (const bad of [{ data: 'x'.repeat(24_001) }, { part: 5, of: 2 }, { part: -1 }, { of: 65 }, { title: 'x'.repeat(81) }, { id: '' }, { data: 7 }]) a.send('photo', { id: 'p', part: 0, of: 1, data: 'x', title: '', ...bad }); await wait(200); expect(b.count('photo')).toBe(0);
      a.send('photo', { id: 'p', part: 0, of: 1, data: SECRET, title: SECRET }); await until(() => b.count('photo') === 1, 'the picture'); expect(a.count('photo') + stranger.a.count('photo') + stranger.b.count('photo')).toBe(0);
      a.send('chat', { text: SECRET }); await until(() => b.count('chat'), 'the line'); await out(a); a.at(office); a.send('postcard', { text: SECRET, key: key() }); await until(() => [...b.room.state.things.values()].some((t) => t.kind === 'note'), 'the postcard'); a.send('call_over', { x: 1, z: 1, name: SECRET }); await until(() => b.count('meet'), 'the call'); expect(stranger.a.count('meet') + stranger.a.count('chat')).toBe(0);
      expect(said.filter((s) => s.includes(SECRET))).toEqual([]); expect(JSON.stringify([...a.inner.state.players.values()])).not.toContain(SECRET);
    } finally { for (const s of spies) s.mockRestore(); }
  });
});

describe('after all of this', () => {
  it('has in every purse what the ledger says, and nobody owes anything', async () => {
    const wrong = await raw.sql(`select w.member_id from wallets w where w.coins < 0 or w.coins <> (select coalesce(sum(l.amount), 0) from ledger l where l.member_id = w.member_id)`); expect(wrong).toEqual([]);
    expect((await raw.sql<{ n: number }>('select count(*)::int as n from wallets'))[0]!.n).toBeGreaterThan(40); expect(coachStation(cityPlan('dehradun')) && busAt(KOLKATA, 0, 0) !== undefined).toBe(true);
  });
});
