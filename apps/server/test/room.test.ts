import { Client, type Room } from '@colyseus/sdk';
import { GOAL, SPOT, places, sweet, COINS_START, type GameView, FACE_START, PANTRY, TAILOR, type Look, isFree, objectById, toHouse, standingPlace, type LifeView, type PairView, type PlayerView, type ThingView } from '@s2t/shared';
import { TASKS } from '@s2t/shared/work';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDb, type Db } from '../src/db';
import { HomeRoom } from '../src/HomeRoom';

type State = { players: Map<string, PlayerView>; things: Map<string, ThingView>; pair: PairView; cook: { recipe: string; step: number; stepAt: number }; game: GameView; tz: string; rain: boolean; rainy: boolean };
const PORT = 2599, URL_ = `http://localhost:${PORT}`;
let db: Db, server: ReturnType<typeof createApp>, n = 0;
beforeAll(async () => {
  db = await openDb(null, null);
  server = createApp({ db, supabase: null, webOrigins: ['http://localhost'], livekit: null, trustProxy: false, codeGuesses: 1000 });
  await server.listen(PORT);
}, 30_000);
afterAll(async () => { await server.gracefullyShutdown(false); await db.close(); });

const [RX, , RZ] = toHouse(objectById('rack_2')!, [0, 0, objectById('rack_2')!.model.size[2] / 2 + 0.6]), RACK = { x: RX, z: RZ };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until<T>(f: () => T | undefined | null | false, what: string, ms = 6000): Promise<T> {
  for (const end = Date.now() + ms; Date.now() < end; await wait(15)) { const v = f(); if (v) return v; }
  throw new Error(`waited too long for ${what}`);
}
async function post<T = Record<string, unknown>>(path: string, body: unknown, token = ''): Promise<{ status: number; body: T }> {
  const r = await fetch(`${URL_}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  return { status: r.status, body: (await r.json()) as T };
}
const signIn = async (email = `p${n++}@example.test`) => (await post<{ token: string }>('sign-in', { email })).body.token;
const card = (name: string) => ({ name, avatar: 'Female_Adult_08', adult: true, timeZone: 'Asia/Kolkata' });

class Player {
  got = new Map<string, unknown[]>();
  constructor(readonly token: string, readonly id: string, readonly room: Room<unknown, State>) {
    room.onMessage('*', (type, data) => { this.got.set(type as string, [...(this.got.get(type as string) ?? []), data]); });
    room.send('hello');
  }
  static async enter(token: string, timeZone?: string) {
    const r = await post<{ seat: Parameters<Client['consumeSeatReservation']>[0]; memberId: string }>('enter', { timeZone }, token);
    expect(r.status).toBe(200);
    const p = new Player(token, r.body.memberId, (await new Client(URL_).consumeSeatReservation(r.body.seat)) as unknown as Room<unknown, State>);
    await until(() => p.life, 'the first view of life');
    return p;
  }
  get life() { return this.last<LifeView>('life')!; }
  get me() { return this.room.state.players.get(this.id)!; }
  last<T>(type: string) { return this.got.get(type)?.at(-1) as T | undefined; }
  count = (type: string) => this.got.get(type)?.length ?? 0;
  clear() { for (const k of ['asked', 'ask_closed', 'sorry', 'unwrapped', 'rate_meal']) this.got.delete(k); }
  send = (type: string, data?: unknown) => this.room.send(type, data);
}
/** Puts two people next to each other in a room, as if they had walked there. */
function put(room: string, ...who: Player[]) {
  const c = standingPlace(room as never);
  for (const [i, p] of who.entries()) Object.assign(serverPlayer(p), { x: c.x + i * 0.9, z: c.z, seat: '', busy: '' });
}
const rooms = new Map<string, unknown>();
function serverPlayer(p: Player) { return (rooms.get(p.room.roomId) as { state: State }).state.players.get(p.id)!; }

async function couple() {
  const [ta, tb] = [await signIn(), await signIn()];
  expect((await post('homes', card('Asha'), ta)).status).toBe(200);
  const a = await Player.enter(ta);
  const code = (await until(() => a.last<{ code: string }>('door')?.code, 'the code'));
  expect((await post('homes/join', { ...card('Ben'), code }, tb)).status).toBe(200);
  expect((await post('enter', {}, tb)).status, 'nobody enters before the yes').toBe(409);
  const guest = await until(() => a.last<{ asking: { id: string } | null }>('door')?.asking, 'the knock');
  a.send('admit', { id: guest.id, yes: true });
  for (let i = 0; i < 100 && (await post<{ state: string }>('me', {}, tb)).body.state !== 'home'; i++) await wait(20);
  const b = await Player.enter(tb);
  const { matchMaker } = await import('@colyseus/core');
  rooms.set(a.room.roomId, matchMaker.getLocalRoomById(a.room.roomId));
  await until(() => a.room.state.players.size === 2, 'both at home');
  return { a, b, code };
}

describe.concurrent('a home for two, over the network', () => {
  it('has one clock and one weather for both, and knows what time it is for each', async () => {
    const wet = new Set<string>();
    HomeRoom.rains = (home) => wet.has(home);
    const { a, b } = await couple(), room = rooms.get(a.room.roomId) as { homeId: string };
    expect([a.room.state.tz, b.room.state.tz]).toEqual(['Asia/Kolkata', 'Asia/Kolkata']);
    expect(a.room.state.rain).toBe(false);
    wet.add(room.homeId);
    await until(() => a.room.state.rain && b.room.state.rain, 'rain for both', 8000);
    b.send('weather', { rain: false });
    await until(() => !a.room.state.rain && !b.room.state.rainy, 'a dry house');
    a.send('weather', { rain: 'always' }); a.send('weather', { rain: true });
    await until(() => b.room.state.rain, 'rain again');
    // Ben flies to New York. His clock changes, the clock of the house does not. Nonsense changes nothing.
    await b.room.leave();
    const again = await Player.enter(b.token, 'America/New_York');
    await until(() => a.room.state.players.get(again.id)?.tz === 'America/New_York' && a.room.state.tz === 'Asia/Kolkata', 'the clock of the other');
    expect(again.room.state.players.get(a.id)!.tz).toBe('Asia/Kolkata');
    await again.room.leave();
    expect((await Player.enter(b.token, 'Mars/Olympus')).me.tz).toBe('America/New_York');
  }, 30_000);

  it('asks before it hugs: no costs nothing, yes begins, X ends it for both', async () => {
    const { a, b } = await couple();
    put('ball_room', a, b);
    const before = a.life;
    a.send('ask', { action: 'hug' });
    const q = await until(() => b.last<{ id: string; text: string }>('asked'), 'the question');
    expect(q.text).toBe('Asha would like a hug');
    a.send('answer', { id: q.id, yes: true }); // nobody can say yes for the other
    await wait(120);
    expect(a.room.state.pair.id).toBe('');
    b.send('answer', { id: q.id, yes: false });
    expect(await until(() => a.last<{ why: string }>('ask_closed'), 'the answer')).toMatchObject({ why: 'not_now' });
    a.send('hello'); await wait(150);
    expect([a.life.bond, a.life.coins, a.life.hearts, a.life.needs.mood]).toEqual([expect.closeTo(before.bond, 6), before.coins, before.hearts, before.needs.mood]);

    a.clear(); b.clear();
    b.send('ask', { action: 'long_hug' });
    const again = await until(() => a.last<{ id: string }>('asked'), 'the second question');
    a.send('answer', { id: again.id, yes: true });
    await until(() => a.room.state.pair.id && b.room.state.pair.id === a.room.state.pair.id, 'the same moment on both sides');
    expect(b.room.state.pair.startAt).toBe(a.room.state.pair.startAt);
    a.send('stop');
    await until(() => b.room.state.pair.stopAt, 'the end, for the other one');
    await until(() => !a.room.state.pair.id && !b.room.state.pair.id, 'both free again');
    expect(b.life.hearts, 'stopped too early to count').toBe(before.hearts);
  });

  it('counts a hug once, for both, with the server deciding how much', async () => {
    const { a, b } = await couple();
    put('ball_room', a, b);
    a.send('ask', { action: 'hug', gain: 100, coins: 9999 });
    b.send('answer', { id: (await until(() => b.last<{ id: string }>('asked'), 'the question')).id, yes: true });
    await until(() => a.life.hearts === 10 && b.life.hearts === 10, 'hearts for both', 9000);
    expect(a.life.coins).toBe(COINS_START + 6); expect(a.life.bond).toBeGreaterThan(30); expect(a.life.bond).toBeLessThan(32);
    await until(() => !a.room.state.pair.id, 'the hug to end by itself', 9000);
    expect(a.life.hearts).toBe(10);
  }, 25_000);

  it('refuses a third account at every door', async () => {
    const { a, code } = await couple(), stranger = await signIn();
    expect((await post('homes/join', { ...card('Eve'), code }, stranger)).status).toBe(404);
    expect((await post('enter', {}, stranger)).status).toBe(409);
    expect((await post('voice', {}, stranger)).status).toBe(409);
    expect((await post('enter', {}, 'x'.repeat(40))).status).toBe(401);
    await expect(new Client(URL_).joinById(a.room.roomId)).rejects.toThrow();
    await expect(new Client(URL_).joinOrCreate('home', {})).rejects.toThrow();
    expect(a.room.state.players.size).toBe(2);
  });

  it('does not push someone back into the desk they just stood up from', async () => {
    const { a } = await couple();
    put('working_room_1', a);
    Object.assign(serverPlayer(a), { x: 9.9, z: 6.75 });
    a.send('use', { object: 'desk_chair_1', verb: 'sit' });
    await until(() => a.me.seat, 'sitting');
    const step = (x: number, z: number, n = 0) => a.send('move', { x, y: 0, z, yaw: 0, look: 0, pitch: 0, speed: 0, motion: 'idle', t: Date.now(), n });
    a.send('stand', { x: 8.66, z: 6.75 });
    step(8.66, 6.75); // sent from the chair, before hearing where they were put
    const to = await until(() => a.last<{ x: number; z: number; n: number }>('correct'), 'the place beside the desk');
    step(8.66, 6.75);
    step(to.x, to.z, to.n);
    await wait(150);
    expect(isFree(to), 'a place to stand').toBe(true);
    expect(a.count('correct'), 'corrected once, never back').toBe(1);
    expect(Math.hypot(a.me.x - to.x, a.me.z - to.z)).toBeLessThan(0.01);
  });

  it('refuses a step through a wall once, however many steps were on their way, and then lets them walk on', async () => {
    const { a } = await couple();
    Object.assign(serverPlayer(a), { x: 17, z: 9.5 }); // the living room. West of the wall at 16.25 lies the laundry
    const step = (x: number, n: number) => a.send('move', { x, y: 0, z: 9.5, yaw: 0, look: 0, pitch: 0, speed: 0, motion: 'walk', t: Date.now(), n });
    for (const x of [16.7, 15.9, 15.7, 15.5, 16.6]) step(x, 0);
    const to = await until(() => a.last<{ x: number; n: number }>('correct'), 'being put back');
    await wait(150);
    expect(a.count('correct')).toBe(1); expect(to.x).toBeCloseTo(16.7, 5); expect(a.me.x).toBeCloseTo(16.7, 5);
    step(16.9, to.n); await until(() => Math.abs(a.me.x - 16.9) < 0.001, 'walking on at once');
    // Should the message get lost, it is said again.
    step(15.9, to.n); await until(() => a.count('correct') === 2, 'being put back again');
    await wait(1600); step(17.1, to.n);
    await until(() => a.count('correct') === 3, 'the same once more'); expect(a.last<{ n: number }>('correct')!.n).toBe(to.n + 1); expect(a.me.x).toBeCloseTo(16.9, 5);
  }, 20_000);

  it('works, shops, wraps and gives a gift, and it is all there after logging back in', async () => {
    const { a, b } = await couple();
    put('working_room_1', a);
    Object.assign(serverPlayer(a), { x: 9.9, z: 6.75 });
    a.send('use', { object: 'desk_1', verb: 'work' });
    const w = await until(() => a.last<{ session: string; tasks: { id: string }[] }>('work'), 'the tasks');
    expect(JSON.stringify(w)).not.toContain('"why"');
    a.send('work_done', { session: w.session, answers: w.tasks.map(({ id }) => { const t = TASKS.engineer.find((x) => x.id === id)!; return t.kind === 'pick' ? [t.answer] : t.items; }) });
    expect(await until(() => a.last<{ pay: number }>('work_result'), 'the pay')).toMatchObject({ pay: 126, quality: 1.5 });
    a.send('buy', { item: 'roses', key: 'k' });
    await until(() => a.last('sorry') === 'go_to_shop', 'a polite no away from the shop');
    a.send('stop');
    await until(() => !a.me.seat, 'standing up');
    put('inventory', a, b);
    a.send('buy', { item: 'roses', key: 'k' });
    const owned = await until(() => a.life.items[0], 'the roses');
    expect(a.life.coins).toBe(COINS_START + 126 - 45);
    a.send('wrap', { owned: owned.id, card: 'Come home soon' });
    await until(() => a.me.carry, 'the wrapped box');
    a.send('ask', { action: 'give' });
    b.send('answer', { id: (await until(() => b.last<{ id: string }>('asked'), 'the question')).id, yes: true });
    expect(await until(() => b.last('unwrapped'), 'the gift', 9000)).toMatchObject({ item: 'roses', card: 'Come home soon', from: 'Asha' });
    b.send('react', { kind: 'gift', id: b.last<{ gift: string }>('unwrapped')!.gift, reaction: 'loved' });
    await until(() => a.last<{ reaction: string }>('reaction')?.reaction === 'loved', 'the smile');
    await wait(150);
    const was = a.life, { x, z } = serverPlayer(a);
    await Promise.all([a.room.leave(), b.room.leave()]);
    await post('sign-out', {}, a.token);
    expect((await post('enter', {}, a.token)).status).toBe(401);
    const again = await Player.enter(await signIn((await db.sql<{ email: string }>('select email from auth.users where id = $1', [a.id]))[0]!.email));
    expect(again.id).toBe(a.id);
    expect([again.life.coins, again.life.hearts, again.life.bond]).toEqual([was.coins, was.hearts, expect.closeTo(was.bond, 6)]);
    expect(Math.hypot(again.me.x - x, again.me.z - z)).toBeLessThan(0.6);
  }, 30_000);

  it('keeps notes, a pantry and furniture for both, and says no to what does not fit', async () => {
    const { a, b } = await couple();
    put('main_kitchen', a, b);
    Object.assign(serverPlayer(a), { x: 31.8, z: 16 }); Object.assign(serverPlayer(b), { x: 32.6, z: 16 });
    a.send('note', { object: 'stove', text: 'nobody pins a note here' });
    a.send('note', { object: 'fridge', text: 'Dal is in the blue bowl' });
    const [note, seen] = await until(() => [...b.room.state.things.entries()][0], 'the note on the fridge');
    expect(seen).toMatchObject({ kind: 'note', place: 'fridge', by: a.id });
    expect(JSON.stringify([...b.room.state.things.values()]), 'the words stay on the server until it is read').not.toContain('blue bowl');
    b.send('read', { thing: note });
    expect(await until(() => b.last('note_read'), 'the words')).toMatchObject({ from: 'Asha', mine: false, text: 'Dal is in the blue bowl' });
    await until(() => !a.room.state.things.size, 'an empty fridge door');

    put('inventory', a, b);
    a.send('buy', { item: 'floor_cushion', key: 'c' });
    const mine = await until(() => a.life.items[0], 'the cushion');
    Object.assign(serverPlayer(b), { x: 38.4, z: 2.9 }); Object.assign(serverPlayer(a), { x: 39.2, z: 2.9 });
    b.send('fetch', { owned: mine.id });
    await until(() => b.last('sorry') === 'not_yours', 'a no to the wrong owner');
    a.send('fetch', { owned: mine.id });
    await until(() => a.me.carry === mine.id, 'the cushion in hand');
    put('living_room', a);
    Object.assign(serverPlayer(a), { x: 25, z: 9 });
    a.send('set_down', { x: 27.9, z: 7.8, yaw: 0 }); // into the dining table
    await until(() => a.last('sorry') === 'not_there', 'a no to standing inside the table');
    expect(a.me.carry).toBe(mine.id);
    a.send('set_down', { x: 25, z: 10.5, yaw: 0.2 });
    await until(() => !a.me.carry, 'empty hands');
    expect(b.room.state.things.get(mine.id)).toMatchObject({ kind: 'item', what: 'floor_cushion', place: 'floor', x: 25, z: 10.5, yaw: 0 });
    expect(await db.sql('select state, place, spot from owned_items where id = $1', [mine.id])).toEqual([{ state: 'placed', place: 'floor', spot: { x: 25, y: 0, z: 10.5, yaw: 0 } }]);

    put('inventory', a);
    Object.assign(serverPlayer(a), RACK);
    const before = a.life.coins;
    a.send('use', { object: 'rack_2', verb: 'stock' });
    await until(() => a.life.pantry === PANTRY.meals, 'full shelves');
    expect(a.life.coins).toBe(before - PANTRY.price);
    expect(b.life.pantry, 'one pantry for both').toBe(PANTRY.meals);
    put('inventory', a);
    a.send('buy', { item: 'small_car', key: 'v' });
    await until(() => a.last('sorry') === 'not_enough_coins', 'the price of a car');
  }, 30_000);

  it('dresses both, makes garments for each other, and never dresses anyone in what is not theirs', async () => {
    const { a, b } = await couple(), outfit = (seen: Player, who: Player) => JSON.parse(seen.room.state.players.get(who.id)!.outfit || '{}') as Partial<Look>;
    b.send('design', { name: 'Monsoon shirt', region: 'top', base: 'teal', second: 'cream', pattern: 'block', partner: true });
    await until(() => a.last<{ name: string }>('garment')?.name === 'Monsoon shirt', 'the news of a new shirt');
    const shirt = await until(() => a.life.garments[0], 'the shirt in the wardrobe');
    expect(shirt.by).toBe('Ben'); expect(b.life.garments).toEqual([]);
    expect(b.life.coins).toBe(COINS_START - TAILOR.price); expect(a.life.coins).toBe(COINS_START);
    const choice = { ...a.life.choice, avatar: 'Female_Adult_01', top: shirt.id, face: { ...FACE_START, hair: 'auburn' as const } };
    a.send('wear', choice);
    await until(() => outfit(b, a).top?.base === 'teal' && b.room.state.players.get(a.id)!.avatar === 'Female_Adult_01', 'the partner to see it');
    expect(outfit(b, a).face?.hair).toBe('auburn');
    b.send('wear', { ...b.life.choice, avatar: 'Male_Adult_08', top: shirt.id }); // hers, not his
    await until(() => b.me.avatar === 'Male_Adult_08', 'his own change');
    expect(outfit(a, b).top).toBeUndefined();
    b.send('wear', { ...b.life.choice, avatar: 'Male_Child_01' });
    await wait(200);
    expect(b.me.avatar).toBe('Male_Adult_08');
  });
  it('shows who is away asleep in bed, and lets them wake up where they were', async () => {
    const { a, b } = await couple();
    put('ball_room', a, b);
    const was = { x: serverPlayer(b).x, z: serverPlayer(b).z };
    await b.room.leave(true);
    const bed = await until(() => { const p = a.room.state.players.get(b.id); return p?.asleep && p; }, 'the partner in bed');
    expect([bed.online, bed.seat, a.me.asleep]).toEqual([false, 'main_bed/right', false]); expect(bed.outfit.length).toBeGreaterThan(2);
    a.clear(); a.send('ask', { action: 'cuddle', object: 'main_bed' }); expect(await until(() => a.last('sorry'), 'no answer from a sleeper')).toBe('partner_away');
    put('main_bedroom', a); a.send('use', { object: 'main_bed', verb: 'lie' }); await until(() => a.me.seat === 'main_bed/left', 'the free side');
    const again = await Player.enter(b.token);
    await until(() => !a.room.state.players.get(b.id)!.asleep, 'waking up');
    expect([again.me.online, again.me.seat]).toEqual([true, '']); expect(Math.hypot(again.me.x - was.x, again.me.z - was.z)).toBeLessThan(0.8);
    await a.room.leave(true); await again.room.leave(true); await wait(200);
    const first = await Player.enter(a.token); // an empty house, with the other one asleep from the start
    expect(first.room.state.players.get(b.id)).toMatchObject({ name: 'Ben', asleep: true, online: false });
  });
  it('keeps what is painted, and does not sell it', async () => {
    const { a } = await couple(), coins = a.life.coins;
    put('inventory', a); a.send('buy', { item: 'painting_1', key: 'k1234567' }); await wait(150); expect(a.life.items).toEqual([]);
    put('studio', a); Object.assign(serverPlayer(a), { x: 32.6, z: 9.9 }); a.send('use', { object: 'easel', verb: 'paint_picture' });
    await until(() => a.me.carry, 'the finished picture', 20_000);
    await until(() => a.life.items.length, 'it in the list');
    expect([a.room.state.things.get(a.me.carry)!.what, a.life.items[0]!.item, a.life.coins]).toEqual(['painting_1', 'painting_1', coins]);
  }, 30_000);
  it('has one remote control for both: the station, and one thing at a time in a room', async () => {
    const { a, b } = await couple(), s = b.room.state as unknown as { on: Map<string, boolean>; tuned: Map<string, string> };
    expect(s.tuned.get('tv')).toBe('sea');
    put('entry', a); a.send('tune', { set: 'tv', station: 'match' }); await wait(120);
    expect([s.tuned.get('tv'), s.on.get('tv')], 'not from another room').toEqual(['sea', false]);
    put('living_room', a, b);
    a.send('tune', { set: 'tv', station: 'nonsense' }); a.send('tune', { set: 'tv', station: 'match' });
    await until(() => s.tuned.get('tv') === 'match' && s.on.get('tv'), 'the match');
    b.send('tune', { set: 'speaker_1', station: 'sunday' });
    await until(() => s.on.get('speaker_1') && !s.on.get('tv'), 'music, and a quiet television');
    a.send('power', { object: 'tv', on: true });
    await until(() => s.on.get('tv') && !s.on.get('speaker_1'), 'the television, and quiet speakers');
    expect(await HomeRoom.life.stations((rooms.get(a.room.roomId) as { homeId: string }).homeId)).toEqual(new Map([['tv', 'match'], ['speaker_1', 'sunday']])); // both are kept
  }, 30_000);
  it('passes voice signals and speech on only while both have joined, and only to the other', async () => {
    const { a, b } = await couple(), hi = { kind: 'offer', data: 'v=0' }, sound = new Uint8Array([1, 2, 3, 250]);
    a.send('signal', hi); a.room.sendBytes('speech', sound); await wait(80);
    a.send('voice', { on: true }); await until(() => (b.room.state.players.get(a.id) as PlayerView).voice, 'the news that Asha joined');
    a.send('signal', hi); a.room.sendBytes('speech', sound); await wait(100);
    expect([b.count('signal'), b.count('speech')]).toEqual([0, 0]);
    b.send('voice', { on: true }); await until(() => (a.room.state.players.get(b.id) as PlayerView).voice, 'both');
    a.send('signal', hi); a.send('signal', { kind: 'gossip', data: 'x' }); a.room.sendBytes('speech', sound); a.room.sendBytes('speech', new Uint8Array(9000));
    await until(() => b.count('speech') && b.count('signal'), 'the voice'); await wait(80);
    expect(b.last('signal')).toEqual(hi); expect([...(b.last<Uint8Array>('speech')!)]).toEqual([...sound]);
    expect([b.count('signal'), b.count('speech'), a.count('signal'), a.count('speech')]).toEqual([1, 1, 0, 0]);
    b.send('voice', { on: false }); await until(() => !(a.room.state.players.get(b.id) as PlayerView).voice, 'Ben leaving');
    a.room.sendBytes('speech', sound); await wait(80); expect(b.count('speech')).toBe(1);
  }, 30_000);
  it('sees a jump and a run, keeps feet from flying, and passes on an invitation to a place', async () => {
    const { a, b } = await couple();
    put('passage_s', a, b); await wait(60);
    const { x, z } = serverPlayer(a), at = { x, z }, move = (x: number, y: number, speed: number) => { a.send('move', { x, y, z: at.z, yaw: 0, look: 0, pitch: 0, speed, motion: speed > 2.5 ? 'run' : 'idle', t: Date.now(), n: 0 }); };
    move(at.x, 0.4, 0); await until(() => Math.abs(b.room.state.players.get(a.id)!.y - 0.4) < 0.001, 'the jump');
    move(at.x, 5, 0); await until(() => b.room.state.players.get(a.id)!.y > 0.45, 'something'); expect(b.room.state.players.get(a.id)!.y).toBeLessThan(0.6);
    move(at.x + 0.2, 0, 3.4); await until(() => b.room.state.players.get(a.id)!.motion === 'run', 'the run');
    a.send('meet', { x: 16, z: 18 }); expect(await until(() => b.last('meet'), 'the invitation')).toEqual({ x: 16, z: 18, from: 'Asha' }); expect(a.count('meet')).toBe(0);
  }, 30_000);
  it('plays for two: only the one with the ball shoots, the server keeps score, X ends it for both', async () => {
    const { a, b } = await couple(), g = a.room.state.game, hearts = b.life.hearts;
    put('indoor_games', a, b);
    a.send('ask', { action: 'penalties', object: 'court' }); await wait(120);
    expect(b.last('asked'), 'no football on the basketball court').toBeUndefined();
    a.send('ask', { action: 'penalties', object: 'turf' });
    b.send('answer', { id: (await until(() => b.last<{ id: string }>('asked'), 'the dare')).id, yes: true });
    await until(() => g.kind === 'penalties' && a.me.seat === 'play/shooter' && b.me.seat === 'play/other', 'both in their places');
    expect([a.me.x, b.me.busy]).toEqual([expect.closeTo(SPOT.x + 0.5, 3), 'play']);
    b.send('shoot', { a: 2, b: 0.5, power: 0.6 }); a.send('guard', { to: 'up' }); await wait(120);
    expect([g.shotAt, g.guard], 'not their ball, not their goal').toEqual([0, '']);
    a.send('move', { x: 24, y: 0, z: 2, yaw: 0, look: 0, pitch: 0, speed: 0, motion: 'idle', at: 1 }); // nobody walks about in between
    a.send('shoot', { a: GOAL.z1 - 0.3, b: 0.6, power: 0.7 });
    await until(() => g.result, 'the first result'); expect([g.result, g.sa, g.na, g.turn]).toEqual(['goal', 1, 1, a.id]);
    a.send('shoot', { a: 2.6, b: 0.6, power: 0.7 }); await wait(120); expect(g.na, 'one ball at a time').toBe(1);
    await until(() => g.turn === b.id && !g.shotAt, 'the other one’s turn');
    expect(a.me.x).toBeCloseTo(GOAL.x + 0.22, 3);
    b.send('shoot', { a: GOAL.z0 + 0.4, b: 0.6, power: 0.5 }); await wait(80); a.send('guard', { to: 'left' });
    await until(() => g.result, 'the second result'); expect([g.result, g.sb, g.nb]).toEqual(['saved', 0, 1]);
    b.send('stop');
    await until(() => !g.kind && !a.me.busy && !b.me.seat, 'the end for both');
    a.send('hello'); await wait(150); expect(b.life.hearts, 'far too short to count').toBe(hearts);
  }, 20_000);
  it('counts five free throws alone, and gives no coins for them, only health and a little trust', async () => {
    const { a, b } = await couple(), g = a.room.state.game, before = a.life;
    put('indoor_games', a); a.send('use', { object: 'court', verb: 'one_on_one' }); await wait(100); expect(g.kind, 'one-on-one needs two').toBe('');
    a.send('use', { object: 'court', verb: 'free_throws' }); await until(() => g.kind, 'the start');
    for (let n = 0; n < 5; n++) {
      await until(() => g.na === n && !g.shotAt, `ball ${n + 1}`);
      if (n === 1) { put('indoor_games', b); b.clear(); b.send('use', { object: 'turf', verb: 'penalties' }); await until(() => b.last('sorry'), 'one game at a time'); }
      a.send('shoot', { a: 0, b: 0, power: n === 2 ? 1 : sweet(places('free_throws', n).shooter) }); await until(() => g.result, 'the result');
      expect(g.result).toBe(n === 2 ? 'long' : 'swish');
    }
    await until(() => g.over, 'the final score'); expect([g.sa, g.na]).toEqual([4, 5]);
    a.send('stop'); await until(() => !g.kind && !a.me.seat, 'the end');
    await until(() => a.life.needs.fitness > before.needs.fitness, 'a little fitter');
    expect([a.life.coins, a.life.hearts, a.life.trust, a.life.needs.energy < before.needs.energy, a.life.health > before.health]).toEqual([before.coins, before.hearts + 3, before.trust + 1, true, true]);

  }, 40_000);
  it('cooks together, carries the dish, eats, and washes up', async () => {
    const { a, b } = await couple();
    put('main_kitchen', a, b);
    a.send('ask', { action: 'cook' });
    b.send('answer', { id: (await until(() => b.last<{ id: string }>('asked'), 'the question')).id, yes: true });
    await until(() => a.room.state.cook.recipe, 'the stove');
    expect([a.me.seat, b.me.seat]).toEqual(['stove/stir', 'stove/chop']);
    a.send('cook_step', { step: 0, score: 1 }); // not their step
    b.send('cook_step', { step: 0, score: 1 }); // too fast
    await wait(100);
    expect(a.room.state.cook.step).toBe(0);
    const cook = (rooms.get(a.room.roomId) as { state: State }).state.cook;
    for (let step = 0; step < 4; step++) {
      cook.stepAt = Date.now() - 60_000; // as if the time had passed
      (step % 2 ? a : b).send('cook_step', { step, score: 0.9 });
      await until(() => (step < 3 ? a.room.state.cook.step === step + 1 : a.me.carry), `step ${step}`);
    }
    const dish = a.me.carry;
    expect(a.life.hearts).toBe(25);
    Object.assign(serverPlayer(a), { x: 29.6, z: 7.8 }); Object.assign(serverPlayer(b), { x: 26.2, z: 7.8 });
    a.send('use', { object: 'dining_table', verb: 'put_down' });
    await until(() => a.room.state.things.get(dish)?.place === 'dining_table', 'the dish on the table');
    a.clear(); b.clear();
    a.send('ask', { action: 'eat', object: 'dining_table' });
    b.send('answer', { id: (await until(() => b.last<{ id: string }>('asked'), 'the call to dinner')).id, yes: true });
    await until(() => a.me.seat.startsWith('dining_chair') && b.me.seat.startsWith('dining_chair'), 'both seated');
    expect(a.me.seat).not.toBe(b.me.seat);
    await until(() => a.room.state.things.get(dish)?.dirty, 'an empty plate', 12_000);
    b.send('react', { kind: 'meal', id: (await until(() => b.last<{ meal: string }>('rate_meal'), 'the question about the meal')).meal, reaction: 'loved' });
    a.send('stop');
    await until(() => !a.room.state.pair.id, 'the end of the meal');
    b.send('stop');
    await until(() => !b.me.seat, 'getting up');
    put('main_kitchen', b);
    Object.assign(serverPlayer(b), { x: 35.4, z: 16 });
    b.send('use', { object: 'sink', verb: 'wash' });
    await until(() => !a.room.state.things.size, 'a clean kitchen', 9000);
  }, 45_000);
});
