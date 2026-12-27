import { Client, type Room } from '@colyseus/sdk';
import { type LifeView, type PairView, type PlayerView } from '@s2t/shared';
import { FARE, FRONT_DOOR, ROOF, SERVICES, airportOf, arrivalAt, busAt, cabFare, cityPlan, coachStation, flatIn, flatSpots, flatsIn, flightPrice, newCar, onFlat, rideOf, trafficNear, unitsNear, type Trip, type Unit } from '@s2t/shared/city';
import { matchMaker } from '@colyseus/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDb, type Db } from '../src/db';
import type { Player as Body } from '../src/HomeRoom';

type State = { players: Map<string, PlayerView>; things: Map<string, { kind: string; place: string }>; pair: PairView; trip: string };
const PORT = 2598, URL_ = `http://localhost:${PORT}`, KOLKATA = cityPlan('kolkata');
let db: Db, server: ReturnType<typeof createApp>, n = 0;
beforeAll(async () => { db = await openDb(null, null); server = createApp({ db, supabase: null, webOrigins: ['http://localhost'], livekit: null, trustProxy: false, codeGuesses: 1000 }); await server.listen(PORT); }, 30_000);
afterAll(async () => { await server.gracefullyShutdown(false); await db.close(); });

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | undefined | null | false, what: string, ms = 6000): Promise<T> { for (const end = Date.now() + ms; Date.now() < end; await wait(15)) { const v = f(); if (v) return v; } throw new Error(`waited too long for ${what}`); }
async function post<T = Record<string, unknown>>(path: string, body: unknown, token = ''): Promise<{ status: number; body: T }> { const r = await fetch(`${URL_}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) }); return { status: r.status, body: (await r.json()) as T }; }
const key = () => `k${n++}`;

class Player {
  got = new Map<string, unknown[]>();
  constructor(readonly token: string, readonly id: string, readonly room: Room<unknown, State>) { room.onMessage('*', (type, data) => { this.got.set(type as string, [...(this.got.get(type as string) ?? []), data]); }); room.send('hello'); }
  static async enter(token: string) { const r = await post<{ seat: Parameters<Client['consumeSeatReservation']>[0]; memberId: string }>('enter', {}, token); const p = new Player(token, r.body.memberId, (await new Client(URL_).consumeSeatReservation(r.body.seat)) as unknown as Room<unknown, State>); await until(() => p.life, 'the first view of life'); return p; }
  get life() { return this.last<LifeView>('life')!; }
  get me() { return this.room.state.players.get(this.id)!; }
  get trip() { return (this.room.state.trip ? JSON.parse(this.room.state.trip) : null) as Trip | null; }
  /** The server's own record, to stand somewhere without walking there. */
  get body() { return (matchMaker.getLocalRoomById(this.room.roomId) as unknown as { state: { players: Map<string, Body> } }).state.players.get(this.id)!; }
  last<T>(type: string) { return this.got.get(type)?.at(-1) as T | undefined; }
  count = (type: string) => this.got.get(type)?.length ?? 0;
  send = (type: string, data?: unknown) => this.room.send(type, data);
  stand(zone: string, x: number, z: number, y = 0) { Object.assign(this.body, { zone, cx: x, cy: y, cz: z, spot: '', having: '', ride: '' }); }
  /** Waits for a refusal that comes after `f`. */
  async refused(f: () => void, why: string) { const before = this.count('sorry'); f(); await until(() => this.count('sorry') > before, `"${why}"`); expect(this.last('sorry')).toBe(why); }
}
async function couple(coins = 0) {
  const sign = async () => (await post<{ token: string }>('sign-in', { email: `c${n++}@example.test` })).body.token, card = (name: string) => ({ name, avatar: 'Female_Adult_08', adult: true, timeZone: 'Asia/Kolkata' }), [ta, tb] = [await sign(), await sign()];
  await post('homes', card('Asha'), ta); const a = await Player.enter(ta), code = await until(() => a.last<{ code: string }>('door')?.code, 'the code');
  await post('homes/join', { ...card('Ben'), code }, tb); a.send('admit', { id: (await until(() => a.last<{ asking: { id: string } | null }>('door')?.asking, 'the knock')).id, yes: true });
  for (let i = 0; i < 100 && (await post<{ state: string }>('me', {}, tb)).body.state !== 'home'; i++) await wait(20);
  const b = await Player.enter(tb); await until(() => a.room.state.players.size === 2, 'both at home');
  if (coins) for (const p of [a, b]) { await db.sql(`insert into ledger (home_id, member_id, amount, why, key, day) select home_id, member_id, $2, 'work', 'test', current_date from wallets where member_id = $1`, [p.id, coins]); await db.sql('update wallets set coins = coins + $2 where member_id = $1', [p.id, coins]); p.send('hello'); await until(() => p.life.coins > coins, 'the coins'); }
  return { a, b };
}
/** Out of the front door, the way anybody goes. */
async function out(...who: Player[]) { for (const p of who) { Object.assign(p.body, { x: 41.1, z: 20.6, seat: '', busy: '' }); p.send('go_out', { roof: false }); } for (const p of who) await until(() => p.me.zone === 'kolkata', 'being out'); }
const find = (kind: Unit['kind'], from = { x: 60, z: 60 }, plan = KOLKATA): Unit => { for (const r of [120, 260, 500, 900]) { const u = unitsNear2(plan, from, r).find((q) => q.kind === kind); if (u) return u; } throw new Error(`no ${kind}`); };
function unitsNear2(plan: typeof KOLKATA, at: { x: number; z: number }, r: number): Unit[] { const list: Unit[] = []; for (let x = at.x - r; x <= at.x + r; x += 60) for (let z = at.z - r; z <= at.z + r; z += 60) list.push(...unitsNear(plan, { x, z }, 45)); return list; }
const ledger = async (p: Player) => (await db.sql<{ s: number; c: number }>('select (select sum(amount)::int from ledger where member_id = $1) as s, (select coins from wallets where member_id = $1) as c', [p.id]))[0]!;

describe('out of the door and back', () => {
  it('goes out of the front door, walks, is put back when it cannot be, and comes home', async () => {
    const { a, b } = await couple();
    Object.assign(a.body, { x: 8, z: 8 });
    await a.refused(() => { a.send('go_out', { roof: false }); }, 'go_to_door');
    await out(a);
    expect(a.me.cz).toBeCloseTo(FRONT_DOOR.z + 1.1);
    const step = (x: number, z: number, y = 0) => { a.send('roam', { x, y, z, yaw: 0, look: 0, pitch: 0, speed: 1.3, motion: 'walk', t: Date.now(), n: a.last<{ n: number }>('correct')!.n }); };
    await wait(120); step(a.me.cx, a.me.cz + 0.4); await until(() => a.me.cz > FRONT_DOOR.z + 1.4, 'a step');
    await until(() => b.room.state.players.get(a.id)!.cz > FRONT_DOOR.z + 1.4, 'the partner sees it');
    const at = { x: a.me.cx, z: a.me.cz }; step(at.x, at.z + 60); await wait(150); expect(a.me.cz, 'nobody runs sixty metres in a blink').toBeCloseTo(at.z);
    step(at.x, at.z, 30); await wait(150); expect(a.me.cy, 'nor flies').toBe(0);
    a.send('use', { object: 'stove', verb: 'cook' }); a.send('move', { x: 5, y: 0, z: 5, yaw: 0, look: 0, pitch: 0, speed: 0, motion: 'idle', t: 1, n: 0 }); await wait(150); expect(a.body.seat, 'the stove is not in the street').toBe(''); expect(a.body.x).toBeCloseTo(41.1, 0);
    await b.refused(() => { b.send('ask', { action: 'hug' }); }, 'partner_out');
    a.send('go_in', { far: false }); await until(() => a.me.zone === '', 'being home'); expect(Math.hypot(a.me.x - FRONT_DOOR.x, a.me.z - FRONT_DOOR.z)).toBeLessThan(2.5);
    Object.assign(a.body, { x: 41.1, z: 20.6 }); a.send('go_out', { roof: true }); await until(() => a.me.zone === 'kolkata' && a.me.cy === ROOF.y, 'the roof');
  });
  it('is still out there after coming back, and in bed for the other meanwhile', async () => {
    const { a, b } = await couple(); await out(a, b); a.stand('kolkata', 96, 60);
    await a.room.leave(); await until(() => b.room.state.players.get(a.id)?.asleep, 'the one who left is in bed'); expect(b.room.state.players.get(a.id)!.zone).toBe('');
    const again = await Player.enter(a.token); await until(() => again.me.zone === 'kolkata', 'back in the street'); expect(again.me.cx).toBeCloseTo(96); expect(again.me.asleep).toBe(false);
  });
  it('lets two hug in the street, and either stop it', async () => {
    const { a, b } = await couple(); await out(a, b); b.stand('kolkata', a.me.cx + 1, a.me.cz);
    a.send('ask', { action: 'hug' }); const q = await until(() => b.last<{ id: string; action: string }>('asked'), 'the question'); expect(q.action).toBe('hug');
    b.send('answer', { id: q.id, yes: true }); await until(() => a.room.state.pair.action === 'hug', 'the hug'); expect(Math.abs(a.room.state.pair.x - a.me.cx)).toBeLessThan(1.5);
    b.send('stop'); await until(() => !a.room.state.pair.id, 'the end of it'); expect(Math.hypot(a.me.cx - b.me.cx, a.me.cz - b.me.cz)).toBeGreaterThan(0.2); expect(a.me.zone).toBe('kolkata');
  });
});

describe('shops, flats and the bank', () => {
  it('serves coffee for coins, once, and only to somebody who is there', async () => {
    const { a } = await couple(), cafe = find('cafe'); await out(a);
    await a.refused(() => { a.send('order', { shop: cafe.id, service: 'coffee', key: key(), treat: false }); }, 'too_far');
    a.stand('kolkata', cafe.door.x, cafe.door.z); const had = a.life.coins, k = key(), price = SERVICES.find((s) => s.id === 'coffee')!.price;
    a.send('order', { shop: cafe.id, service: 'coffee', key: k, treat: false }); await until(() => a.me.having === 'coffee', 'the cup'); expect(a.me.spot.startsWith(`${cafe.id}#`)).toBe(true);
    await until(() => a.life.coins === had - price, 'the bill'); a.send('stop'); await until(() => !a.me.spot, 'getting up');
    a.send('order', { shop: cafe.id, service: 'coffee', key: k, treat: false }); await wait(200); expect(a.life.coins, 'the same order is not paid twice').toBe(had - price); expect(a.me.having).toBe('');
    a.send('order', { shop: cafe.id, service: 'biryani', key: key(), treat: false }); await wait(100); expect(a.last('sorry')).toBe('too_far');
    const l = await ledger(a); expect(l.s).toBe(l.c);
  });
  it('asks before treating, and counts a shared table as time together', async () => {
    const { a, b } = await couple(300), stall = find('stall'); await out(a, b); a.stand('kolkata', stall.door.x, stall.door.z); b.stand('kolkata', stall.door.x + 1, stall.door.z);
    const [ca, cb] = [a.life.coins, b.life.coins], chaat = SERVICES.find((s) => s.id === 'chaat')!;
    a.send('order', { shop: stall.id, service: 'chaat', key: key(), treat: true }); const q = await until(() => b.last<{ id: string; text: string }>('asked'), 'the invitation'); expect(b.me.having).toBe(''); expect(q.text).toContain('chaat');
    b.send('answer', { id: q.id, yes: true }); await until(() => a.me.having === 'chaat' && b.me.having === 'chaat', 'two plates'); expect(a.me.spot).not.toBe(b.me.spot);
    await until(() => !a.me.having && !b.me.having, 'eating', 12_000); await wait(200);
    const [e] = await db.sql<{ n: number }>(`select count(*)::int as n from care_events where care = 'eat' and actor_id in ($1, $2)`, [a.id, b.id]); expect(e!.n).toBe(1);
    expect(b.life.coins, 'the guest pays nothing').toBeGreaterThanOrEqual(cb); expect(a.life.coins).toBeGreaterThanOrEqual(ca - chaat.price * 2); expect(a.life.ledger.some((l) => l.amount === -chaat.price * 2)).toBe(true);
  }, 20_000);
  it('sells what a shop has, and nothing else, to the shelves at home', async () => {
    const { a } = await couple(), florist = find('flowers'); await out(a); a.stand('kolkata', florist.door.x, florist.door.z);
    const { ITEMS } = await import('@s2t/shared'), rose = ITEMS.find((i) => i.kind === 'flowers')!, ring = ITEMS.find((i) => i.kind === 'jewellery')!;
    await a.refused(() => { a.send('buy', { item: ring.id, key: key(), shop: florist.id }); }, 'not_sold_here');
    a.send('buy', { item: rose.id, key: key(), shop: florist.id }); await until(() => a.life.items.some((i) => i.item === rose.id && i.state === 'stored'), 'flowers');
  });
  it('sells a flat once per home, with a key for both, and takes them up and down', async () => {
    const { a, b } = await couple(20_000), f = flatsIn('kolkata')[0]!, other = flatsIn('kolkata')[1]!; await out(a, b);
    await a.refused(() => { a.send('buy_flat', { flat: f.id, key: key() }); }, 'too_far');
    a.stand('kolkata', f.door.x + Math.sin(f.door.yaw), f.door.z + Math.cos(f.door.yaw)); const had = a.life.coins;
    a.send('buy_flat', { flat: f.id, key: key() }); await until(() => a.life.flats.some((x) => x.flat === f.id && x.mine), 'the key'); await until(() => b.life.flats.some((x) => x.flat === f.id && !x.mine), 'the other key'); expect(a.life.ledger.some((l) => l.amount === -f.price)).toBe(true); expect(a.life.coins, 'with what the task for it pays').toBe(had - f.price + 1000);
    await a.refused(() => { a.send('buy_flat', { flat: f.id, key: key() }); }, 'own_flat');
    a.send('lift', { flat: f.id, up: true }); await until(() => a.me.cy === f.y, 'the top floor');
    const bed = onFlat(f, flatSpots(f).bed[0]!); a.stand('kolkata', bed.x, bed.z, f.y); a.send('rest', { x: bed.x, y: f.y + 0.56, z: bed.z, yaw: bed.yaw, pose: 'lie' }); await until(() => a.me.spot === 'rest:lie', 'lying down');
    a.send('stop'); await until(() => !a.me.spot, 'getting up'); expect(a.me.cy).toBeCloseTo(f.y); a.send('lift', { flat: f.id, up: false }); await until(() => a.me.cy === 0, 'the street');
    await a.refused(() => { a.send('lift', { flat: other.id, up: true }); }, 'too_far'); expect(flatIn(f.id, 'haridwar')).toBeNull();
  });
  it('hands over coins at the bank, and a postcard that arrives at home', async () => {
    const { a, b } = await couple(), bank = find('bank'), office = find('post', { x: 60, z: 60 }); await out(a); a.stand('kolkata', bank.door.x, bank.door.z);
    const [ca, cb] = [a.life.coins, b.life.coins]; a.send('coins_for', { size: 'small', key: key() }); await until(() => a.life.coins === ca - 20 && b.life.coins === cb + 20, 'the present');
    a.stand('kolkata', office.door.x, office.door.z); a.send('postcard', { text: 'Wish you were here', key: key() }); await until(() => [...b.room.state.things.values()].some((t) => t.kind === 'note'), 'the postcard');
    for (const p of [a, b]) { const l = await ledger(p); expect(l.s).toBe(l.c); }
  });
});

describe('on the way', () => {
  it('calls a cab that both ride, for one fare', async () => {
    const { a, b } = await couple(300); await out(a, b); a.stand('kolkata', 41, 27); b.stand('kolkata', 42, 27); const had = a.life.coins;
    a.send('cab', { kind: 'cab', x: 294, z: 96, name: 'Hospital' }); const t = await until(() => a.trip, 'the cab');
    await a.refused(() => { a.send('hop_in', { ride: t.id }); }, 'too_far'); // it is not there yet
    a.stand('kolkata', t.x0, t.z0); b.stand('kolkata', t.x0 + 1, t.z0); await wait(Math.max(0, t.comes - Date.now()));
    a.send('hop_in', { ride: t.id }); await until(() => rideOf(a.me.ride)?.id === t.id, 'the first seat'); expect(a.trip!.at - Date.now(), 'it waits for the other').toBeGreaterThan(8000);
    b.send('hop_in', { ride: t.id }); await until(() => b.me.ride, 'the second seat'); expect(rideOf(b.me.ride)!.seat).not.toBe(rideOf(a.me.ride)!.seat);
    await until(() => a.life.coins === had - t.fare, 'the fare', 8000); expect(t.fare).toBeGreaterThan(cabFare('cab', 0));
    b.send('hop_off', { skip: false }); await until(() => !b.me.ride, 'getting out on the way'); expect(Math.hypot(b.me.cx - t.x1, b.me.cz - t.z1)).toBeGreaterThan(50); expect(a.me.ride).not.toBe('');
    a.send('hop_off', { skip: true }); await until(() => !a.me.ride, 'being there'); expect(Math.hypot(a.me.cx - t.x1, a.me.cz - t.z1)).toBeLessThan(20); await until(() => !a.trip, 'an empty street'); expect(b.life.ledger.some((l) => l.why.startsWith('cab'))).toBe(false);
  }, 25_000);
  it('gets on a bus that stands, and off when it stands again', async () => {
    const { a } = await couple(); await out(a);
    const cars = Array.from({ length: 900 }, newCar), stands = () => { const now = Date.now(), k = trafficNear(KOLKATA, now / 1000, 12, { x: 96, z: 60 }, 700, cars); return cars.slice(0, k).find((c) => c.kind === 'bus' && c.standing && c.wait > 1.5) ?? null; }, bus = { ...(await until(stands, 'a bus', 25_000)) };
    const same = busAt(KOLKATA, bus.id, Date.now() / 1000)!; expect(Math.hypot(same.x - bus.x, same.z - bus.z)).toBeLessThan(0.5);
    a.stand('kolkata', bus.x + 3, bus.z); a.send('hop_in', { ride: `bus:${bus.id}` }); await until(() => rideOf(a.me.ride)?.bus === bus.id, 'a seat'); await until(() => a.life.ledger.some((l) => l.amount === -FARE.bus), 'the ticket');
    await until(() => !busAt(KOLKATA, bus.id, Date.now() / 1000)!.standing, 'driving on', 32_000); await a.refused(() => { a.send('hop_off', { skip: false }); }, 'bus_moving');
    await until(() => busAt(KOLKATA, bus.id, Date.now() / 1000)!.standing, 'the next stop', 32_000); a.send('hop_off', { skip: false }); await until(() => !a.me.ride, 'getting out'); const b = busAt(KOLKATA, bus.id, Date.now() / 1000)!; expect(Math.hypot(a.me.cx - b.x, a.me.cz - b.z)).toBeLessThan(12);
  }, 100_000);
  it('flies: ticket, security, gate, and another city', async () => {
    const { a, b } = await couple(1000); await out(a, b); const port = airportOf('kolkata')!, had = a.life.coins, price = flightPrice('kolkata', 'dehradun')!;
    a.stand('kolkata', port.gate.x, port.gate.z + 2); await a.refused(() => { a.send('board', { ticket: 'none' }); }, 'no_ticket');
    a.send('ticket', { to: 'dehradun', by: 'flight', two: true, key: key() }); await until(() => a.life.tickets.length === 1 && b.life.tickets.length === 1, 'two tickets'); expect(a.life.coins).toBe(had - 2 * price);
    const ticket = a.life.tickets[0]!.id; await a.refused(() => { a.send('board', { ticket }); }, 'security_first');
    a.stand('kolkata', port.security.x, port.security.z + 2); a.send('check_in', {}); await until(() => a.me.cleared, 'security'); a.stand('kolkata', port.gate.x, port.gate.z + 2);
    a.send('board', { ticket }); await until(() => a.me.ride, 'a seat by the window'); const t = a.trip!; expect(t.kind).toBe('flight'); expect(t.at - Date.now(), 'the doors stay open for the other').toBeGreaterThan(15_000);
    b.stand('kolkata', port.security.x, port.security.z + 2); b.send('check_in', {}); await until(() => b.me.cleared, 'security for the other'); b.stand('kolkata', port.gate.x, port.gate.z + 2); b.send('board', { ticket: b.life.tickets[0]!.id }); await until(() => b.me.ride, 'the seat beside');
    await until(() => Date.now() > a.trip!.at + 300, 'the doors closing', 8000); a.send('stop'); await wait(200); expect(a.me.ride, 'nobody gets out in the air').not.toBe(''); await until(() => !a.life.tickets.length, 'the ticket is used');
    a.send('hop_off', { skip: true }); await until(() => a.me.zone === 'dehradun', 'landing'); const to = arrivalAt('dehradun', 'flight'); expect(Math.hypot(a.me.cx - to.x, a.me.cz - to.z)).toBeLessThan(5); expect(b.me.zone).toBe('kolkata');
    await b.room.leave(); await until(() => a.room.state.players.get(b.id)?.asleep, 'the other leaves in the air'); const again = await Player.enter(b.token); await until(() => again.me.zone === 'dehradun', 'the plane has flown on with them');
    a.send('go_in', { far: true }); await until(() => a.me.zone === '', 'home from anywhere');
  }, 30_000);
  it('goes by coach within the state', async () => {
    const { a } = await couple(); await out(a); const s = coachStation(cityPlan('dehradun'))!; a.stand('dehradun', s.x, s.z); a.send('ticket', { to: 'rishikesh', by: 'coach', two: false, key: key() });
    const t = await until(() => a.life.tickets[0], 'a ticket'); a.send('board', { ticket: t.id }); await until(() => a.me.ride && Date.now() > a.trip!.at, 'setting off', 8000); a.send('hop_off', { skip: true }); await until(() => a.me.zone === 'rishikesh', 'the next city');
    await a.refused(() => { a.send('ticket', { to: 'kolkata', by: 'coach', two: false, key: key() }); }, 'no_such_ticket');
  }, 15_000);
  it('hands a photograph to the other, in pieces, and not too many', async () => {
    const { a, b } = await couple(); a.send('photo', { id: 'p1', part: 0, of: 2, data: 'aaaa', title: 'On the roof' }); a.send('photo', { id: 'p1', part: 1, of: 2, data: 'bbbb', title: 'On the roof' }); await until(() => b.count('photo') === 2, 'both pieces');
    for (let k = 0; k < 170; k++) a.send('photo', { id: 'p2', part: 0, of: 1, data: 'x', title: '' }); await until(() => a.last('sorry') === 'enough_photos', 'the limit'); expect(b.count('photo')).toBeLessThanOrEqual(160); expect(a.count('photo')).toBe(0);
  });
});
