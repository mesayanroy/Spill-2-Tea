import { Client, type Room } from '@colyseus/sdk';
import { COINS_START, isFree, standingPlace, type LifeView, type PairView, type PlayerView, type ThingView } from '@s2t/shared';
import { TASKS } from '@s2t/shared/work';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDb, type Db } from '../src/db';

type State = { players: Map<string, PlayerView>; things: Map<string, ThingView>; pair: PairView; cook: { recipe: string; step: number; stepAt: number } };
const PORT = 2599, URL_ = `http://localhost:${PORT}`;
let db: Db, server: ReturnType<typeof createApp>, n = 0;
beforeAll(async () => {
  db = await openDb(null, null);
  server = createApp({ db, supabase: null, webOrigins: ['http://localhost'], livekit: null, trustProxy: false, codeGuesses: 1000 });
  await server.listen(PORT);
}, 30_000);
afterAll(async () => { await server.gracefullyShutdown(false); await db.close(); });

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
  static async enter(token: string) {
    const r = await post<{ seat: Parameters<Client['consumeSeatReservation']>[0]; memberId: string }>('enter', {}, token);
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
    const step = (x: number, z: number) => a.send('move', { x, y: 0, z, yaw: 0, look: 0, pitch: 0, speed: 0, motion: 'idle', t: Date.now() });
    a.send('stand', { x: 8.66, z: 6.75 });
    step(8.66, 6.75); // sent from the chair, before hearing where they were put
    const to = await until(() => a.last<{ x: number; z: number }>('correct'), 'the place beside the desk');
    step(8.66, 6.75);
    step(to.x, to.z);
    await wait(150);
    expect(isFree(to), 'a place to stand').toBe(true);
    expect(a.count('correct'), 'corrected once, never back').toBe(1);
    expect(Math.hypot(a.me.x - to.x, a.me.z - to.z)).toBeLessThan(0.01);
  });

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
