import { Room, type Client, type Deferred } from '@colyseus/core';
import { schema, t, type SchemaType } from '@colyseus/schema';
import {
  ASK_RANGE, ASK_SECONDS, CODE_REPLACED, ChatMsg, DriveMsg, EXIT_SEC, HURRY_SPEED, LOW_MOOD, MOODS, MoveMsg, OBJECTS, PAIRS, POSES, REACH, RECIPES, STOVE, DRIVE, HANG, itemById, misplaced, spotPrint, RECONNECT_SECONDS, NAP_SECONDS, VERBS, Wish,
  COATS, DOINGS, GAMES, rainsAt, SCORES, WIND_UP, flightOf, isGame, standOf, type GameId, type GameView, type ShootMsg, MAX_RULES, doing, freeNear, isPair, parse, mealQuality, moveAllowed, objectById, reach, roleSpot, roomAt, spotOf, standingPlace, toHouse,
  TRAINS, type Meet, PhotoMsg, RoamMsg, SETS, SET_IDS, SPEECH_MAX, SignalMsg, heightAllowed, setOf, stationOf, type SetId,
  type Asked, type ChatLine, type DoingId, type Doorstep, type FloorSpot, type HouseObject, type NoteRead, type PairId, type ThingKind, type PairView, type Placed, type Event as PetEvent, type PetCard, type PetNeeds, type PetSays, type VerbId, type WishName, type WishOf,
} from '@s2t/shared';
import { randomUUID } from 'node:crypto';
import type { Accounts } from './accounts';
import { Refused, type Life } from './life';
import { ANYWHERE, OUTSIDE, Outside, type CityPlace } from './outside';
import { Brain } from './pet';

export const Player = schema({
  name: t.string().default(''), avatar: t.string().default(''),
  x: t.number().default(41.1), y: t.number().default(0), z: t.number().default(20.2),
  yaw: t.number().default(Math.PI), look: t.number().default(Math.PI), pitch: t.number().default(0),
  speed: t.number().default(0), motion: t.string().default('idle'),
  /** Sender's clock for the last move, in milliseconds. */
  t: t.number().default(0),
  online: t.boolean().default(true),
  /** Not here, but in bed, so that a house is never empty. */
  asleep: t.boolean().default(false),
  seat: t.string().default(''), carry: t.string().default(''), busy: t.string().default(''), outfit: t.string().default(''), tz: t.string().default('UTC'),
  /** Has joined the voice chat. */
  voice: t.boolean().default(false),
  /** Out in the city: which one, where in it, on what seat, having what, and in what vehicle. At home `zone` is empty. */
  zone: t.string().default(''), cx: t.number().default(0), cy: t.number().default(0), cz: t.number().default(0), cyaw: t.number().default(0),
  spot: t.string().default(''), having: t.string().default(''), ride: t.string().default(''), cleared: t.boolean().default(false), /** The shift under way, as JSON. */ shift: t.string().default(''),
}, 'Player');
/** A vehicle of the two, or one lent for a job. In the garage `slot` is its place there and the rest means nothing. */
export const Car = schema({ model: t.string().default(''), paint: t.number().default(0), owner: t.string().default(''), lent: t.string().default(''), slot: t.number().default(-1), city: t.string().default(''), x: t.number().default(0), z: t.number().default(0), yaw: t.number().default(0), speed: t.number().default(0), steer: t.number().default(0) }, 'Car');
export type Car = SchemaType<typeof Car>;
export type Player = SchemaType<typeof Player>;
export const Thing = schema({ kind: t.string().default('gift'), what: t.string().default(''), place: t.string().default(''), by: t.string().default(''), to: t.string().default(''), dirty: t.boolean().default(false),
  /** Only for things on the floor or on a wall, where `place` is "floor". */
  x: t.number().default(0), y: t.number().default(0), z: t.number().default(0), yaw: t.number().default(0) }, 'Thing');
export type Thing = SchemaType<typeof Thing>;
/** The pet as both see it. Its needs and tricks go by message, since they change slowly. */
export const PetState = schema({
  kind: t.string().default(''), coat: t.string().default(''), name: t.string().default(''),
  x: t.number().default(0), z: t.number().default(0), yaw: t.number().default(0), speed: t.number().default(0), act: t.string().default('idle'),
  /** 0 none, 1 lying about, 2 in its mouth. */
  ball: t.number().default(0), bx: t.number().default(0), bz: t.number().default(0),
}, 'Pet');
export type PetState = SchemaType<typeof PetState>;
export const Pair = schema({
  id: t.string().default(''), action: t.string().default(''), a: t.string().default(''), b: t.string().default(''), object: t.string().default(''),
  x: t.number().default(0), z: t.number().default(0), yaw: t.number().default(0),
  askedAt: t.number().default(0), startAt: t.number().default(0), stopAt: t.number().default(0),
}, 'Pair');
export const Cook = schema({ recipe: t.string().default(''), step: t.number().default(0), stepAt: t.number().default(0), chop: t.string().default(''), stir: t.string().default('') }, 'Cook');
export const Game = schema({
  kind: t.string().default(''), a: t.string().default(''), b: t.string().default(''), turn: t.string().default(''),
  na: t.number().default(0), nb: t.number().default(0), sa: t.number().default(0), sb: t.number().default(0),
  shotAt: t.number().default(0), aim: t.number().default(0), high: t.number().default(0), power: t.number().default(0),
  guard: t.string().default(''), guardAt: t.number().default(0), result: t.string().default(''), over: t.number().default(0),
}, 'Game');
export const HomeState = schema({ players: t.map(Player), things: t.map(Thing), /** Their vehicles. */ cars: t.map(Car), pair: Pair, cook: Cook, game: Game, pet: PetState, on: t.map('boolean'), /** Station of the television, the speakers and the gramophone. */ tuned: t.map('string'), /** The cab, coach or plane they have called, as JSON, see `Trip`. */ trip: t.string().default(''), now: t.number().default(0),
  /** The house clock runs in the part of the world where the home was made. `rain` is now, `rainy` is whether it may rain at all. */
  tz: t.string().default('UTC'), rain: t.boolean().default(false), rainy: t.boolean().default(true) }, 'HomeState');
export type HomeState = SchemaType<typeof HomeState>;

export type SeatAuth = { memberId: string; homeId: string; name: string; avatar: string };
type HomeClient = Client<{ auth: SeatAuth }>;
type Place = { x: number; z: number; yaw: number; look: number };
type Handler<K extends WishName> = (me: string, p: Player, m: WishOf<K>, client: HomeClient) => void | Promise<void>;

const SPAWNS = [{ x: 41.6, z: 20.3 }, { x: 40.4, z: 20.3 }];
const SURFACE_ROOM = 4;

export class HomeRoom extends Room<{ state: HomeState; client: HomeClient }> {
  static accounts: Accounts;
  static life: Life;
  /** The weather. Tests put their own here. */
  static rains = rainsAt;
  override maxClients = 2;
  override patchRate = 40;
  override seatReservationTimeout = 10;
  override state = new HomeState();
  homeId = '';
  private chat: ChatLine[] = [];
  private waiting = new Map<string, Deferred<Client>>();
  private replacing = new Set<string>();
  private lastMove = new Map<string, number>();
  private lastChat = new Map<string, number[]>();
  private lastWish = new Map<string, number[]>();
  private question: { id: string; action: string; from: string; to: string; object: string; gift: string; pet?: WishOf<'adopt'>; /** What a yes starts, if it is not a moment for two. */ then?: () => void; timer: { clear: () => void } } | null = null;
  private pairTimers: { clear: () => void }[] = [];
  private scores: number[] = [];
  private passedAt = Date.now();

  override async onCreate(options: { homeId: string }) {
    this.homeId = options.homeId;
    void this.setPrivate(true);
    this.state.now = Date.now();
    this.state.pair = new Pair();
    this.state.cook = new Cook();
    this.state.pet = new PetState();
    this.state.game = new Game();
    this.clock.setInterval(() => { this.lookUp(); }, 5000);
    this.clock.setInterval(() => { this.minute().catch((e: Error) => { console.error('a minute went wrong:', e.message); }); }, 30_000);

    this.onMessage('move', (client, raw) => { this.move(client, raw); });
    this.onMessage('roam', (client, raw) => { this.roam(client, raw); });
    this.onMessage('drive', (client, raw) => { this.drive(client, raw); });
    this.onMessage('photo', (client, raw) => { this.photo(client, raw); });
    this.onMessage('clock', (client, at: unknown) => { client.send('clock', { at, server: Date.now() }); });
    this.onMessage('stop', (client) => { this.stop(client.auth!.memberId); });
    this.onMessage('signal', (client, raw) => { this.signal(client, raw); });
    this.onMessageBytes('speech', (client, sound: Uint8Array) => { this.speech(client, sound); });
    this.onMessage('chat', (client, raw) => { this.say(client, raw).catch((e: Error) => { console.error('a line of chat was not kept:', e.message); client.send('sorry', 'try_again'); }); });
    this.onMessage('chat_delete', (client, line: unknown) => void this.unsay(client, line));
    this.onMessage('hello', (client) => { client.send('chat_history', this.chat); client.send('pet', this.pet); void this.tell(client); this.door().catch((e: Error) => { console.error('the door could not be looked at:', e.message); }); });
    for (const [name, handler] of Object.entries(this.wishes())) this.onMessage(name, (client, raw) => void this.wish(name as WishName, handler as Handler<WishName>, client, raw));

    await this.outside.load();
    this.chat = await HomeRoom.accounts.history(this.homeId);
    const { tz, rain } = await HomeRoom.accounts.sky(this.homeId);
    this.state.tz = tz; this.state.rainy = rain; this.lookUp();
    const kept = await HomeRoom.life.switches(this.homeId);
    for (const o of OBJECTS) if (o.power) this.state.on.set(o.id, kept.get(o.id) ?? o.power.start);
    const tuned = await HomeRoom.life.stations(this.homeId);
    for (const id of SET_IDS) this.state.tuned.set(id, stationOf(id, tuned.get(id)).id);
    const pet = await HomeRoom.life.pet(this.homeId);
    if (pet) this.bringPet(pet);
    this.clock.setInterval(() => { this.petTick(); }, 100);
    for (const x of await HomeRoom.life.things(this.homeId)) this.putThing(x.id, { ...x, place: x.place ?? '', to: x.to ?? '' });
  }

  /** The time, and whether it rains. */
  private lookUp() { this.state.now = Date.now(); this.state.rain = this.state.rainy && HomeRoom.rains(this.homeId, this.state.now); }

  // ---- What players may wish for -------------------------------------------------------------------------------

  private async wish(name: WishName, handler: Handler<WishName>, client: HomeClient, raw: unknown) {
    const id = client.auth!.memberId, p = this.state.players.get(id), msg = Wish[name].safeParse(raw), now = Date.now();
    const recent = (this.lastWish.get(id) ?? []).filter((x) => x > now - 5000);
    if (!msg.success || !p || recent.length > 40) return;
    this.lastWish.set(id, [...recent, now]);
    if (p.zone ? !OUTSIDE.has(name) && !ANYWHERE.has(name) : OUTSIDE.has(name)) return; // the stove cannot be reached from the street
    if (p.zone && this.outside.wishes[name]) handler = this.outside.wishes[name] as unknown as Handler<WishName>;
    try { await handler(id, p, msg.data as never, client); }
    catch (e) {
      if (e instanceof Refused) client.send('sorry', e.message);
      else { console.error(`wish ${name} failed:`, (e as Error).message); client.send('sorry', 'try_again'); }
    }
  }
  private wishes(): { [K in WishName]: Handler<K> } {
    return {
      ...(this.outside.wishes as { [K in WishName]: Handler<K> }),
      use: (me, p, m) => this.use(me, p, m.object, m.verb),
      weather: async (_me, _p, m) => { await HomeRoom.accounts.setRain(this.homeId, m.rain); this.state.rainy = m.rain; this.lookUp(); },
      power: (_me, p, m) => { const o = objectById(m.object); if (o?.power && roomAt(p.x, p.z) === o.room && (setOf(o.id) || reach(o, p.x, p.z) <= REACH + 0.4)) return this.flip(o.id, m.on); }, // the remote reaches through the room
      tune: (_me, p, m) => this.tune(p, m.set, m.station),
      meet: (me, p, m) => { if (roomAt(m.x, m.z)) this.toPartner(me, 'meet', { x: m.x, z: m.z, from: p.name } satisfies Meet); },
      voice: (_me, p, m) => { p.voice = m.on; },
      pet_say: (me, _p, m) => this.petHears(me, m.text),
      pet_stroke: (me, p) => {
        if (!this.brain || this.inPair(me) || p.busy || p.seat || p.carry || Math.hypot(this.brain.x - p.x, this.brain.z - p.z) > REACH) return;
        this.brain.stroked(me);
        this.alone(p, null, 'stroke', DOINGS.stroke.seconds, async () => {
          const first = Date.now() - this.strokedAt > 120_000;
          this.strokedAt = Date.now();
          await this.tend(first ? { trust: 1, play: 3 } : {});
          await HomeRoom.life.feel(this.homeId, me, DOINGS.stroke.needs);
        });
      },
      pet_forget: async (_me, _p, m) => { if (this.pet) await this.tend({}, { rules: this.pet.rules.filter((r) => r.id !== m.rule) }); },
      adopt: (me, p, m) => {
        const you = this.partnerOf(me);
        if (this.pet) throw new Refused('one_pet');
        if (!this.state.players.get(you)?.online) throw new Refused('partner_away');
        if (this.state.pair.id || this.question || !Object.hasOwn(COATS[m.kind], m.coat)) throw new Refused('busy');
        this.putQuestion(me, you, 'adopt', `${p.name} would like to bring home a ${m.kind} with you: ${m.coat}, called ${m.name}`, { pet: m });
      },
      stand: (me, p, m) => { if (!this.inPair(me) && p.seat && p.busy !== 'play') this.leaveSeat(me, p, m); },
      ask: (me, p, m) => { this.ask(me, p, m.action, m.object ?? ''); },
      answer: (me, _p, m) => this.answer(me, m.id, m.yes),
      take: (_me, p, m) => {
        const x = this.state.things.get(m.thing);
        if (!x?.place || x.kind === 'note' || p.carry || p.busy || p.seat || x.dirty || itemById(x.what)?.stands === 'drive' || !this.near(p, x)) return;
        x.place = ''; p.carry = m.thing;
        return HomeRoom.life.place(this.homeId, x.kind as ThingKind, m.thing, null);
      },
      open: async (me, p, m, client) => {
        const x = this.state.things.get(m.thing), o = objectById(x?.place ?? '');
        if (!x || !o || x.kind !== 'gift' || reach(o, p.x, p.z) > REACH) return;
        const got = await HomeRoom.life.open(this.homeId, me, m.thing, this.beside(me));
        this.state.things.delete(m.thing);
        client.send('unwrapped', got);
        this.toPartner(me, 'gift_opened', { item: got.item });
        await this.tellAll();
      },
      note: async (me, p, m) => {
        const o = objectById(m.object);
        if (!o?.verbs.includes('note') || reach(o, p.x, p.z) > REACH || roomAt(p.x, p.z) !== o.room) return;
        const id = await HomeRoom.life.note(this.homeId, me, m.text, o.id, false);
        this.putThing(id, { kind: 'note', what: '', place: o.id, by: me, to: this.partnerOf(me), dirty: false });
        await this.tellAll();
      },
      read: async (me, p, m, client) => {
        const x = this.state.things.get(m.thing);
        if (x?.kind !== 'note' || !this.near(p, x)) return;
        client.send('note_read', await HomeRoom.life.readNote(this.homeId, me, m.thing) satisfies NoteRead);
        this.state.things.delete(m.thing);
        await this.tell(client);
      },
      fetch: async (me, p, m) => {
        if (!OBJECTS.some((o) => o.verbs.includes('store') && o.room === roomAt(p.x, p.z) && reach(o, p.x, p.z) <= REACH + 0.4)) return;
        if (p.carry) throw new Refused('hands_full');
        const what = await HomeRoom.life.fetch(this.homeId, me, m.owned);
        this.putThing(m.owned, { kind: 'item', what, place: '', by: me, to: '', dirty: false });
        p.carry = m.owned;
        await this.tellAll();
      },
      set_down: async (_me, p, m) => {
        const x = this.state.things.get(p.carry), item = itemById(x?.what ?? '');
        if (!x || x.kind !== 'item' || !item) return;
        const spot = { x: m.x, y: item.stands === 'wall' ? HANG : 0, z: m.z, yaw: Math.round(m.yaw / (Math.PI / 2)) * (Math.PI / 2) }, id = p.carry;
        const others = [...this.state.things.values()].flatMap((o) => { const i = itemById(o.what); return o.kind === 'item' && o.place === 'floor' && i ? [{ item: i, spot: { x: o.x, y: o.y, z: o.z, yaw: o.yaw } }] : []; });
        if (Math.hypot(spot.x - p.x, spot.z - p.z) > 5 || roomAt(spot.x, spot.z) !== roomAt(p.x, p.z) || misplaced(item, spot, others)) throw new Refused('not_there');
        const f = spotPrint(item, spot);
        if (item.stands === 'floor' && item.shape !== 'rug' && [...this.state.players.values()].some((q) => q.online && !q.zone && q.x > f.x0 - 0.25 && q.x < f.x1 + 0.25 && q.z > f.z0 - 0.25 && q.z < f.z1 + 0.25)) throw new Refused('not_there');
        Object.assign(x, spot, { place: 'floor' }); p.carry = '';
        await HomeRoom.life.setDown(this.homeId, id, spot);
      },
      cook: (me, p, m) => {
        const recipe = STOVE.find((r) => r.id === m.recipe);
        if (!recipe) return;
        this.wanted = recipe.id;
        if (m.together) this.ask(me, p, 'cook', 'stove'); else return this.use(me, p, 'stove', 'cook');
      },
      wear: async (me, _p, m) => {
        await HomeRoom.life.wear(this.homeId, me, m);
        await this.dress(me);
        await this.tellAll();
      },
      design: async (me, _p, m) => {
        await HomeRoom.life.design(this.homeId, me, m, randomUUID());
        if (m.partner) this.toPartner(me, 'garment', { name: m.name });
        await this.tellAll();
      },
      buy: async (me, p, m) => {
        if (roomAt(p.x, p.z) !== 'inventory') throw new Refused('go_to_shop');
        const parked = await HomeRoom.life.buy(this.homeId, me, m.item, m.key);
        if (parked) this.putThing(parked, { kind: 'item', what: m.item, place: 'floor', by: me, to: '', dirty: false, spot: DRIVE });
        await this.tellAll();
      },
      wrap: async (me, p, m) => {
        if (p.carry) throw new Refused('hands_full');
        const gift = await HomeRoom.life.wrap(this.homeId, me, m.owned, m.card);
        this.putThing(gift, { kind: 'gift', what: '', place: '', by: me, to: this.partnerOf(me), dirty: false });
        p.carry = gift;
        await this.dress(me);
        await this.tellAll();
      },
      react: async (me, _p, m) => { await HomeRoom.life.react(this.homeId, me, m.kind, m.id, m.reaction); this.toPartner(me, 'reaction', { kind: m.kind, reaction: m.reaction }); await this.tellAll(); },
      work_done: async (me, p, m, client) => {
        if (p.busy !== 'work') return;
        p.busy = '';
        const r = await HomeRoom.life.finishWork(this.homeId, me, m.session, m.answers, { together: this.others(me).some((o) => o.busy === 'work'), tea: false });
        client.send('work_result', r);
        await this.tellAll();
      },
      shoot: (me, _p, m) => { this.shoot(me, m); },
      guard: (me, _p, m) => { this.guard(me, m.to); },
      cook_step: (me, _p, m) => this.cookStep(me, m.step, m.score),
      mood: async (me, _p, m) => { await HomeRoom.life.feel(this.homeId, me, {}, MOODS[m.mood]); await this.tellAll(); },
      admit: async (_me, _p, m) => { await HomeRoom.accounts.answer(this.homeId, m.id, m.yes); await this.door(); await this.tellAll(); },
    };
  }

  /** Close enough to touch it, wherever it stands. */
  private near(p: Player, x: Thing): boolean {
    const o = objectById(x.place);
    if (o) return reach(o, p.x, p.z) <= REACH;
    const size = itemById(x.what)?.size ?? [0, 0, 0];
    return x.place === 'floor' && Math.hypot(x.x - p.x, x.z - p.z) <= REACH + Math.max(size[0], size[2]) / 2;
  }
  private wanted = STOVE[0]!.id;
  private async dress(id: string) {
    const p = this.state.players.get(id), { avatar, look } = await HomeRoom.life.look(id);
    if (p) { p.avatar = avatar; p.outfit = JSON.stringify(look); }
  }

  /** Another station, and on it goes if it was off. */
  private async tune(p: Player, set: SetId, station: string) {
    if (!SETS[set].stations.some((s) => s.id === station) || roomAt(p.x, p.z) !== objectById(set)!.room) return;
    const was = this.state.tuned.get(set);
    this.state.tuned.set(set, station);
    if (!SETS[set].with.some((id) => this.state.on.get(id))) await this.flip(set, true);
    if (was !== station) await HomeRoom.life.tune(this.homeId, set, station);
  }
  private async flip(id: string, on: boolean) {
    if (this.state.on.get(id) === on) return;
    const set = on && setOf(id); // one thing at a time plays in a room
    if (set) for (const other of SET_IDS) if (other !== set && objectById(other)!.room === objectById(set)!.room) for (const x of SETS[other].with) if (this.state.on.get(x)) await this.flip(x, false);
    this.state.on.set(id, on);
    await HomeRoom.life.flip(this.homeId, id, on);
  }

  /** Whoever sits down to watch finds something on: the big screen if it is down, or else the television. */
  private async watch() { if (!this.state.on.get('film_screen')) await this.flip('tv', true); }

  private async use(me: string, p: Player, oid: string, verb: string) {
    const o = objectById(oid), v = VERBS[verb as VerbId], d = o?.doings?.includes(verb as DoingId) ? doing(verb) : undefined;
    if (o && d) {
      if (this.inPair(me) || p.busy || reach(o, p.x, p.z) > REACH + 0.4 || roomAt(p.x, p.z) !== o.room) return;
      if (p.carry) throw new Refused('hands_full');
      if (d.pet) { if (!this.pet) throw new Refused('no_pet'); this.brain?.visit(o.id); }
      if (verb === 'watch') await this.watch();
      if (verb === 'juggle' && this.state.game.kind === 'penalties') throw new Refused('taken');
      if (verb === 'bake') {
        if (this.state.cook.recipe || this.taken('stove/bake')) throw new Refused('taken');
        this.alone(p, o.id, verb, d.seconds, async () => { const cake = await HomeRoom.life.cooked(this.homeId, 'lemon_cake', [me], 1.1, randomUUID()); this.putThing(cake, { kind: 'dish', what: 'lemon_cake', place: '', by: me, to: '', dirty: false }); if (p.carry) await this.lay(cake, 'counter_mid'); else p.carry = cake; });
        return;
      }
      this.alone(p, o.id, verb, d.seconds, async () => { await ((d.needs.fitness ?? 0) >= TRAINS ? HomeRoom.life.train(this.homeId, me, d.needs) : HomeRoom.life.feel(this.homeId, me, d.needs));
        if (verb === 'paint_picture') { const x = await HomeRoom.life.painted(this.homeId, me); if (x) { this.putThing(x.id, { kind: 'item', what: x.item, place: '', by: me, to: '', dirty: false }); if (p.carry) { this.state.things.delete(x.id); await HomeRoom.life.store(this.homeId, x.id); } else p.carry = x.id; } }
        if (d.pet) { await this.tend(d.pet); if (d.pet.food) this.brain?.obey([{ do: 'eat', times: 1 }], me); } });
      return;
    }
    if (!o || !v || !o.verbs.includes(v.id) || this.inPair(me) || p.busy) return;
    if (reach(o, p.x, p.z) > REACH + 0.4 || roomAt(p.x, p.z) !== o.room) return;
    switch (v.id) {
      case 'sit': case 'lie': this.sit(me, p, o); break;
      case 'work': {
        const chair = `desk_chair_${o.id.at(-1)}/seat`;
        if (p.seat !== chair && this.taken(chair)) throw new Refused('taken');
        const w = await HomeRoom.life.startWork(this.homeId, me);
        this.takeSeat(p, chair);
        p.busy = 'work';
        this.clientOf(me)?.send('work', w);
        break;
      }
      case 'put_down': {
        const x = this.state.things.get(p.carry);
        if (!x || (x.kind === 'item' && itemById(x.what)?.stands !== 'top')) return;
        if (this.thingsOn(o.id).length >= SURFACE_ROOM) throw new Refused('no_room');
        const thing = p.carry;
        x.place = o.id; p.carry = '';
        await HomeRoom.life.place(this.homeId, x.kind as ThingKind, thing, o.id);
        break;
      }
      case 'cook': if (this.state.cook.recipe || objectById('stove')!.anchors.some((a) => this.taken(`stove/${a.id}`))) throw new Refused('taken'); this.startCook(me, null); break;
      case 'tea': this.alone(p, 'tea_counter', 'tea', 6, async () => { await HomeRoom.life.feel(this.homeId, me, { mood: 3 }); }); break;
      case 'wash': {
        const dirty = [...this.state.things.entries()].filter(([, x]) => x.dirty).map(([id]) => id);
        if (!dirty.length) throw new Refused('nothing_to_wash');
        this.alone(p, 'sink', 'wash', 6, async () => {
          await HomeRoom.life.washed(this.homeId, me, dirty, this.beside(me));
          for (const id of dirty) this.state.things.delete(id);
        });
        break;
      }
      case 'eat': {
        const [meal] = this.mealOn(o.id);
        if (!meal) throw new Refused('nothing_to_eat');
        const chair = this.chairs(p)[0];
        if (!chair) throw new Refused('taken');
        this.takeSeat(p, chair);
        this.alone(p, null, 'eat', 7, async () => { await this.finishMeal(meal, [me]); });
        break;
      }
      case 'store': {
        const id = p.carry, x = this.state.things.get(id);
        if (x?.kind !== 'item') return;
        p.carry = '';
        this.state.things.delete(id);
        await HomeRoom.life.store(this.homeId, id);
        await this.tellAll();
        break;
      }
      case 'stock': await HomeRoom.life.stock(this.homeId, me, randomUUID()); await this.tellAll(); break;
      case 'load': {
        const dirty = [...this.state.things.entries()].filter(([, x]) => x.dirty).map(([id]) => id);
        if (!dirty.length) throw new Refused('nothing_to_wash');
        this.alone(p, o.id, 'load', 5, async () => {
          for (const id of dirty) this.state.things.delete(id);
          this.state.on.set(o.id, true); // it hums for a minute, then it is done
          this.clock.setTimeout(() => { this.state.on.set(o.id, false); }, 60_000);
          await HomeRoom.life.washed(this.homeId, me, dirty, this.beside(me));
        });
        break;
      }
      default: if (isGame(v.id) && GAMES[v.id].alone) this.startGame(v.id, me, ''); break;
    }
  }
  /** A thing done alone for a few seconds. X stops it, and then nothing has happened. */
  private alone(p: Player, station: string | null, busy: string, seconds: number, done: () => Promise<void>) {
    const stays = !!station && (p.seat.startsWith(`${station}/`) || busy === 'watch'); // already sitting there, or on a sofa with something on, so stay sitting
    if (station) {
      const spot = p.seat.startsWith(`${station}/`) ? p.seat : objectById(station)!.anchors.map((a) => `${station}/${a.id}`).sort((a, b) => Number(b.endsWith(`/${busy}`)) - Number(a.endsWith(`/${busy}`))).find((s) => !this.taken(s));
      if (!spot) throw new Refused('taken');
      this.takeSeat(p, spot);
    }
    p.busy = busy;
    const seat = p.seat;
    this.clock.setTimeout(() => {
      if (p.busy !== busy || p.seat !== seat || !p.online) return;
      p.busy = '';
      if (station && !stays) this.leaveSeat(this.idOf(p), p);
      done().then(() => this.tellAll(), (e: Error) => { console.error(`${busy} failed:`, e.message); });
    }, seconds * 1000);
  }

  private idOf = (p: Player): string => [...this.state.players.entries()].find(([, q]) => q === p)?.[0] ?? '';

  // ---- Seats ----------------------------------------------------------------------------------------------------

  private taken(seat: string): boolean {
    return [...this.state.players.values()].some((q) => q.seat === seat) || (!!this.state.pair.id && !!this.state.pair.object && this.state.pair.object === seat.split('/')[0]);
  }
  private takeSeat(p: Player, seat: string) {
    const s = spotOf(seat)!;
    p.seat = seat; p.x = s.at[0]; p.z = s.at[2]; p.yaw = s.yaw; p.speed = 0; p.motion = 'idle';
  }
  private sit(me: string, p: Player, o: HouseObject) {
    const free = o.anchors.map((a) => ({ seat: `${o.id}/${a.id}`, at: toHouse(o, a.at) })).filter((s) => !this.taken(s.seat))
      .sort((s, u) => Math.hypot(s.at[0] - p.x, s.at[2] - p.z) - Math.hypot(u.at[0] - p.x, u.at[2] - p.z))[0];
    if (!free) throw new Refused('taken');
    this.takeSeat(p, free.seat);
    this.petNotices('i sit', me);
  }
  /** Puts someone somewhere. Steps they sent before hearing of it are still on the way, and do not count: each placing has a number, which comes back with every step taken after it. */
  private putAt(id: string, p: Player, to: { x: number; z: number }) {
    if (p.zone) { p.cx = to.x; p.cz = to.z; this.place(id, { x: to.x, z: to.z, y: p.cy, n: (this.placed.get(id)?.n ?? 0) + 1 }); return; }
    p.x = to.x; p.z = to.z;
    this.place(id, { x: to.x, z: to.z, n: (this.placed.get(id)?.n ?? 0) + 1 });
  }
  private place(id: string, to: Placed) {
    this.placed.set(id, { ...to, at: Date.now() });
    this.clientOf(id)?.send('correct', to satisfies Placed);
  }
  private placed = new Map<string, Placed & { at: number }>();
  private leaveSeat(me: string, p: Player, to?: { x: number; z: number }) {
    const s = spotOf(p.seat);
    p.seat = ''; p.busy = '';
    if (!s) return;
    const near = to && Math.hypot(to.x - p.x, to.z - p.z) < 2.2 && roomAt(to.x, to.z) === s.object.room ? to : { x: s.at[0] + Math.sin(s.yaw) * 0.6, z: s.at[2] + Math.cos(s.yaw) * 0.6 };
    const free = freeNear(near);
    this.putAt(me, p, free);
  }
  /** Where they are on the map they are on. */
  private stands = (p: Player) => (p.zone ? { x: p.cx, z: p.cz } : { x: p.x, z: p.z });
  private chairs(p: Player): string[] {
    return [1, 2, 3, 4, 5, 6].map((i) => `dining_chair_${i}/seat`).filter((s) => !this.taken(s) || p.seat === s)
      .sort((s, u) => { const d = (k: string) => { const q = spotOf(k)!.at; return Math.hypot(q[0] - p.x, q[2] - p.z); }; return d(s) - d(u); });
  }

  // ---- Asking and answering ---------------------------------------------------------------------------------------

  private inPair = (id: string): boolean => !!this.state.pair.id && (this.state.pair.a === id || this.state.pair.b === id);
  private others = (me: string): Player[] => [...this.state.players.entries()].filter(([id, q]) => id !== me && q.online).map(([, q]) => q);
  /** The other is here, and not out while this one is at home. */
  private beside = (me: string): boolean => { const p = this.state.players.get(me); return this.others(me).some((q) => q.zone === p?.zone); };
  private partnerOf = (me: string): string => [...this.state.players.keys()].find((id) => id !== me) ?? this.partnerId.get(me) ?? '';
  private partnerId = new Map<string, string>();

  private ask(me: string, p: Player, action: string, object: string) {
    if (!isPair(action)) return;
    const you = this.partnerOf(me), q = this.state.players.get(you), a = PAIRS[action], o = objectById(object);
    if (!q?.online) throw new Refused('partner_away');
    if (this.state.pair.id || this.question || this.state.cook.recipe) throw new Refused('busy');
    if (p.busy || q.busy) throw new Refused('partner_busy');
    if (p.zone !== q.zone) throw new Refused(q.zone ? 'partner_out' : 'partner_home');
    if (p.zone) { // out in the city there is no furniture, only the two of them
      if (a.where !== 'stand' || action === 'give') return;
      if (p.having || q.having || p.ride || q.ride) throw new Refused('partner_busy');
      if (Math.hypot(p.cx - q.cx, p.cz - q.cz) > ASK_RANGE || Math.abs(p.cy - q.cy) > 1) throw new Refused('too_far');
      this.whenLow(me, a, () => { this.putQuestion(me, you, action, a.ask.replace('{name}', p.name)); });
      return;
    }
    const room = roomAt(p.x, p.z);
    if (a.where === 'stand' ? Math.hypot(p.x - q.x, p.z - q.z) > ASK_RANGE || roomAt(q.x, q.z) !== room : roomAt(q.x, q.z) !== room) throw new Refused('too_far');
    const wanted = { stand: null, sofa: 'sofa', bed: 'bed', table: 'table', stove: null, game: null, tea: 'tea_counter', spots: null }[a.where];
    if (wanted && (o?.model.kind !== wanted || o.room !== room)) return;
    if (a.where === 'spots' && (o?.room !== room || !o.doings?.includes(action as DoingId))) return;
    if (doing(action)?.pet && !this.pet) throw new Refused('no_pet');
    if (a.where === 'stove' && room !== 'main_kitchen') return;
    if (a.where === 'game' && (o?.room !== room || !o.verbs.includes(action as VerbId))) return;
    if (a.where === 'table' && !this.mealOn(object).length) throw new Refused('nothing_to_eat');
    if (['sofa', 'bed', 'spots'].includes(a.where) && o!.anchors.some((s) => { const u = `${o!.id}/${s.id}`; return this.taken(u) && p.seat !== u && q.seat !== u; })) throw new Refused('taken');
    const gift = action === 'give' ? p.carry : '';
    if (action === 'give' && this.state.things.get(gift)?.to !== you) return;
    if (action !== 'give' && a.where !== 'table' && (p.carry || q.carry)) throw new Refused('hands_full');
    this.whenLow(me, a, () => { this.putQuestion(me, you, action, a.ask.replace('{name}', p.name), { object, gift }); });
  }
  /** Some things are only offered to somebody who feels low. */
  private whenLow(me: string, a: { needsLowMood?: boolean }, go: () => void) {
    if (!a.needsLowMood) { go(); return; }
    void HomeRoom.life.view(this.homeId, me).then((v) => { if (this.question || this.state.pair.id) return; if ((v.partner?.mood ?? 100) < LOW_MOOD) go(); else this.clientOf(me)?.send('sorry', 'mood_is_fine'); }).catch((e: Error) => { this.clientOf(me)?.send('sorry', e instanceof Refused ? e.message : 'try_again'); });
  }
  private putQuestion(from: string, to: string, action: string, text: string, more: { object?: string; gift?: string; pet?: WishOf<'adopt'>; then?: () => void } = {}) {
    if (this.state.pair.id || this.question) throw new Refused('busy');
    const id = randomUUID(), until = Date.now() + ASK_SECONDS * 1000;
    this.question = { id, action, from, to, object: '', gift: '', ...more, timer: this.clock.setTimeout(() => { this.closeQuestion('no_answer'); }, ASK_SECONDS * 1000) };
    this.clientOf(to)?.send('asked', { id, action, text, until } satisfies Asked);
    this.clientOf(from)?.send('ask_sent', { id, action, until });
  }
  private closeQuestion(why: 'no_answer' | 'not_now' | 'yes' | 'left') {
    const k = this.question;
    if (!k) return;
    k.timer.clear();
    this.question = null;
    this.broadcast('ask_closed', { id: k.id, why });
  }
  private answer(me: string, id: string, yes: boolean) {
    const k = this.question;
    if (!k || k.id !== id || k.to !== me) return;
    this.closeQuestion(yes ? 'yes' : 'not_now'); // a "not now" changes nothing else, by design
    if (!yes) return;
    if (k.then) { k.then(); return; }
    if (k.action === 'adopt') { void this.adopted(k.pet!); return; }
    if (isGame(k.action)) { this.startGame(k.action, k.from, me); return; }
    if (k.action === 'cook') { this.startCook(k.from, me); return; }
    if (!isPair(k.action)) return;
    const [a, b] = PAIRS[k.action].askerIsB ? [me, k.from] : [k.from, me];
    if (this.state.players.get(a)?.zone !== this.state.players.get(b)?.zone) return; // one of them has gone out meanwhile
    this.begin(k.action, a, b, k.object, k.gift);
  }

  // ---- Moments for two --------------------------------------------------------------------------------------------

  /** Where the moment takes place: a city, or the house. Whoever has left that place meanwhile stays where they are. */
  private pairZone = '';
  private begin(action: PairId, a: string, b: string, object: string, gift: string) {
    const p = this.state.players.get(a)!, q = this.state.players.get(b)!, def = PAIRS[action], o = objectById(object), now = Date.now(), s = this.state.pair;
    const [f, g] = [this.stands(p), this.stands(q)];
    let anchor = { x: (f.x + g.x) / 2, z: (f.z + g.z) / 2, yaw: Math.atan2(g.x - f.x, g.z - f.z) };
    if (def.where === 'table') {
      const first = this.chairs(p)[0], n = Number(first?.match(/\d/)?.[0]), across = `dining_chair_${n > 3 ? n - 3 : n + 3}/seat`;
      if (!first) return;
      this.takeSeat(p, first);
      this.takeSeat(q, this.taken(across) && q.seat !== across ? this.chairs(q)[0]! : across);
    } else if (def.where === 'tea') { this.takeSeat(p, 'tea_counter/a'); this.takeSeat(q, 'tea_counter/b'); }
    else if (def.where === 'spots') {
      const [first, second] = o!.anchors;
      this.takeSeat(p, `${o!.id}/${first!.id}`); this.takeSeat(q, `${o!.id}/${second!.id}`);
      if (action === 'watch') void this.watch().catch(() => {});
      if (doing(action)?.pet) this.brain?.visit(o!.id);
    }
    else {
      p.seat = q.seat = ''; p.spot = q.spot = '';
      if (p.zone) q.cy = p.cy = Math.min(p.cy, q.cy);
      else if (o) anchor = { x: o.at[0], z: o.at[2], yaw: o.yaw }; else Object.assign(anchor, freeNear(anchor));
    }
    const pose = POSES[action];
    const walk = pose && !def.where.startsWith('t') && def.where !== 'spots' ? Math.max(...([[p, pose.a], [q, pose.b]] as const).map(([who, r]) => { const at = roleSpot(anchor, r); return Math.hypot(at.x - this.stands(who).x, at.z - this.stands(who).z); })) : 0;
    const startAt = now + 350 + Math.min(4, walk / (HURRY_SPEED * 0.7)) * 1000;
    Object.assign(s, { id: randomUUID(), action, a, b, object: def.where === 'stand' ? '' : object, ...anchor, askedAt: now, startAt, stopAt: 0 } satisfies PairView);
    this.pairZone = p.zone;
    const id = s.id;
    const at = (ms: number, f: () => void) => this.pairTimers.push(this.clock.setTimeout(() => { if (s.id === id && !s.stopAt) f(); }, startAt - now + ms));
    at(def.minSec * 1000, () => void this.count(action, id, a, b, object, gift));
    if (def.maxSec) at(def.maxSec * 1000, () => { this.stop(a, true); });
  }
  /** The moment has lasted long enough to mean something. Happens at most once per moment. */
  private async count(action: PairId, id: string, a: string, b: string, object: string, gift: string) {
    try {
      const care = PAIRS[action].care;
      if (action === 'photo' && this.state.players.get(a)?.zone) this.outside.deed({ kind: 'photo', together: true });
      if (care) await HomeRoom.life.care(this.homeId, care, a, { together: true, key: id, needs: { ...doing(action)?.needs, mood: (doing(action)?.needs.mood ?? 0) + (care === 'comfort' ? 15 : 3) } });
      const forPet = doing(action)?.pet;
      if (forPet) await this.tend(forPet);
      if (action === 'give') {
        const got = await HomeRoom.life.open(this.homeId, b, gift, true), p = this.state.players.get(a);
        if (p?.carry === gift) p.carry = '';
        this.state.things.delete(gift);
        this.clientOf(b)?.send('unwrapped', got);
        this.clientOf(a)?.send('gift_opened', { item: got.item });
      }
      if (action === 'eat') { const [meal] = this.mealOn(object); if (meal) await this.finishMeal(meal, [a, b]); }
      await this.tellAll();
    } catch (e) { console.error(`${action} could not be counted:`, (e as Error).message); }
  }
  /** Either person, at any time, for both. Also ends whatever they were doing alone. */
  private stop(me: string, over = false) {
    const s = this.state.pair, p = this.state.players.get(me);
    if (this.question?.from === me) this.closeQuestion('left');
    if (this.state.game.kind && [this.state.game.a, this.state.game.b].includes(me)) this.endGame();
    else if (this.state.cook.recipe && (this.state.cook.chop === me || this.state.cook.stir === me)) this.endCook();
    else if (p?.seat && !this.inPair(me)) this.leaveSeat(me, p);
    else if (p?.zone && !this.inPair(me)) this.outside.stop(me, p);
    if (!this.inPair(me) || s.stopAt) return;
    s.stopAt = Date.now();
    for (const x of this.pairTimers.splice(0)) x.clear();
    const id = s.id, { a, b, action } = s;
    this.clock.setTimeout(() => {
      if (s.id !== id) return;
      const pose = POSES[action as PairId], anchor = { x: s.x, z: s.z, yaw: s.yaw }, onObject = !!s.object;
      s.id = ''; s.action = ''; s.object = '';
      for (const [who, r] of [[a, pose?.a], [b, pose?.b]] as const) {
        const q = this.state.players.get(who);
        if (!q || q.zone !== this.pairZone) continue;
        if (q.seat) { if (action !== 'eat' && !(over && action === 'watch')) this.leaveSeat(who, q); continue; } // people stay at the table after a meal, and on the sofa after a film
        if (action === 'hold_hands' || !r) continue;
        const at = roleSpot(anchor, r);
        if (q.zone) { q.cyaw = at.yaw; this.putAt(who, q, at); continue; }
        const free = freeNear(onObject ? { x: at.x + Math.sin(anchor.yaw) * 1.1, z: at.z + Math.cos(anchor.yaw) * 1.1 } : at);
        q.yaw = at.yaw;
        this.putAt(who, q, free);
      }
    }, EXIT_SEC * 1000);
  }

  // ---- Games ------------------------------------------------------------------------------------------------------

  private gameTimers: { clear: () => void }[] = [];
  private guardedAt = 0;
  private startGame(kind: GameId, a: string, b: string) {
    const g = this.state.game, both = [a, b].filter(Boolean).map((id) => this.state.players.get(id));
    if (g.kind || (kind === 'penalties' && (this.state.pair.action === 'juggle' || [...this.state.players.values()].some((q) => q.busy === 'juggle')))) throw new Refused('taken');
    if (both.some((q) => !q || q.busy || q.carry)) { this.clientOf(a)?.send('sorry', 'hands_full'); return; }
    Object.assign(g, { kind, a, b, turn: a, na: 0, nb: 0, sa: 0, sb: 0, shotAt: 0, aim: 0, high: 0, power: 0, guard: '', guardAt: 0, result: '', over: 0 } satisfies GameView);
    this.lineUp();
  }
  /** Everybody to their place for the next ball. */
  private lineUp() {
    const g = this.state.game;
    for (const id of [g.a, g.b]) { const p = this.state.players.get(id); if (p) Object.assign(p, standOf(g, id), { seat: `play/${id === g.turn ? 'shooter' : 'other'}`, busy: 'play', speed: 0, motion: 'idle' }); }
  }
  private shoot(me: string, m: ShootMsg) {
    const g = this.state.game, now = Date.now();
    if (!g.kind || g.turn !== me || g.shotAt || g.over) return;
    const early = g.guardAt && now - g.guardAt < 1000; // a keeper already on the way down stays there
    Object.assign(g, { shotAt: now, aim: m.a, high: m.b, power: m.power, result: '', ...(early ? {} : { guard: '', guardAt: 0 }) });
    const later = (s: number, f: () => void) => { this.gameTimers.push(this.clock.setTimeout(f, s * 1000)); };
    later(WIND_UP + flightOf(g).crossAt, () => { // now a dive or a jump can no longer change anything
      const f = flightOf(g);
      later(Math.max(0, f.decided - f.crossAt), () => {
        g.result = f.result;
        const first = g.turn === g.a, won = SCORES.has(f.result) ? 1 : 0;
        if (first) { g.na++; g.sa += won; } else { g.nb++; g.sb += won; }
        later(2.1, () => { this.nextBall(first); });
      });
    });
  }
  private nextBall(first: boolean) {
    const g = this.state.game, most = GAMES[g.kind as GameId].shots, id = `${g.a}${g.sa}`;
    this.gameTimers = [];
    if (g.na >= most && (!g.b || g.nb >= most)) { g.over = Date.now(); this.gameTimers.push(this.clock.setTimeout(() => { if (`${g.a}${g.sa}` === id) this.endGame(); }, 6000)); return; }
    Object.assign(g, { turn: g.b && first ? g.b : g.a, shotAt: 0, guard: '', guardAt: 0, result: '' });
    this.lineUp();
  }
  private guard(me: string, to: 'left' | 'right' | 'up') {
    const g = this.state.game, now = Date.now();
    if (!g.b || ![g.a, g.b].includes(me) || g.turn === me || g.over || g.result || !['penalties', 'one_on_one'].includes(g.kind) || now - this.guardedAt < 1200) return;
    if (g.shotAt && now > g.shotAt + (WIND_UP + flightOf(g).crossAt) * 1000) return;
    this.guardedAt = now;
    g.guard = g.kind === 'penalties' ? to : 'up'; g.guardAt = now;
  }
  /** Everyone who had a fair go feels better for it, whoever won and however it ended. */
  private endGame() {
    const g = this.state.game, { a, b, na, nb } = g;
    for (const x of this.gameTimers.splice(0)) x.clear();
    for (const id of [a, b]) { const p = this.state.players.get(id); if (!p) continue; p.seat = ''; p.busy = ''; this.putAt(id, p, freeNear({ x: p.x, z: p.z })); }
    Object.assign(g, { kind: '', a: '', b: '', turn: '', shotAt: 0, result: '', over: 0 });
    const good = b ? Math.min(na, nb) >= 3 : na >= 3, needs = { fitness: 6, energy: -5, mood: 5 };
    if (good) void (b ? HomeRoom.life.care(this.homeId, 'sport', a, { together: true, key: randomUUID(), needs }) : HomeRoom.life.train(this.homeId, a, needs)).then(() => this.tellAll()).catch((e: Error) => { console.error('a game could not be counted:', e.message); });
  }

  // ---- The pet ----------------------------------------------------------------------------------------------------

  private pet: PetCard | null = null;
  private brain: Brain | null = null;
  private strokedAt = 0;
  private ranAt = new Map<string, number>();
  private bringPet(p: PetCard, at?: { x: number; z: number }) {
    this.pet = p;
    Object.assign(this.state.pet, { kind: p.kind, coat: p.coat, name: p.name });
    this.brain = new Brain(p.kind, {
      people: () => [...this.state.players.entries()].filter(([, q]) => q.online && !q.zone).map(([id, q]) => ({ id, x: q.x, z: q.z, yaw: q.look, seat: q.seat, busy: q.busy, low: this.low.has(id) })),
      needs: () => this.pet!.needs,
      feed: () => { void this.tend({ food: 12 }).catch(() => {}); }, played: () => { void this.tend({ play: 15, trust: 0.5 }).catch(() => {}); },
    }, at);
    this.petTick();
  }
  private low = new Set<string>();
  private async adopted(m: WishOf<'adopt'>) {
    try {
      await HomeRoom.life.adopt(this.homeId, m);
      this.bringPet((await HomeRoom.life.pet(this.homeId))!, standingPlace('entry'));
      this.brain!.obey([{ do: 'come', times: 1 }, { do: 'greet', times: 1 }], '');
      this.broadcast('pet', this.pet);
    } catch (e) { this.broadcast('sorry', e instanceof Refused ? e.message : 'try_again'); }
  }
  private async tend(d: Partial<PetNeeds>, more: { rules?: PetCard['rules']; tricks?: string[] } = {}) {
    this.pet = await HomeRoom.life.tendPet(this.homeId, d, more) ?? this.pet;
    this.broadcast('pet', this.pet);
  }
  private petAt = Date.now();
  private petTick() {
    const b = this.brain, s = this.state.pet, now = Date.now(), dt = Math.min(0.3, (now - this.petAt) / 1000);
    this.petAt = now;
    if (!b || !this.clients.length) return;
    b.tick(dt);
    const round = (v: number) => Math.round(v * 100) / 100;
    Object.assign(s, { x: round(b.x), z: round(b.z), yaw: round(b.yaw), speed: round(b.speed), act: b.act, ball: b.ball ? (b.ball.held ? 2 : 1) : 0, bx: round(b.ball?.at.x ?? 0), bz: round(b.ball?.at.z ?? 0) });
  }
  private async petHears(me: string, text: string) {
    const p = this.pet, b = this.brain;
    if (!p || !b) throw new Refused('no_pet');
    const heard = parse(text), says = (say: string, ok: boolean) => { this.broadcast('pet_says', { text, say, by: me, ok } satisfies PetSays); };
    if (!heard.ok) { this.clientOf(me)?.send('pet_says', { text, say: heard.say, by: me, ok: false } satisfies PetSays); return; }
    if (heard.needs > p.needs.trust) { this.clientOf(me)?.send('pet_says', { text, say: `${p.name} would like to understand that. It opens at trust ${heard.needs}, now ${Math.floor(p.needs.trust)}`, by: me, ok: false } satisfies PetSays); return; }
    const { program } = heard, line = text.toLowerCase().trim();
    if (program.when || program.everyHours) {
      if (p.rules.length >= MAX_RULES) throw new Refused('enough_rules');
      const rule = { id: randomUUID(), text: line };
      this.ranAt.set(rule.id, Date.now());
      await this.tend({}, { rules: [...p.rules, rule] });
      says(`${p.name} will remember that`, true);
      return;
    }
    if (!b.hears(program.steps, me, p.needs.trust)) { says(p.kind === 'cat' ? `${p.name} heard you, and looks away` : `${p.name} tilts their head`, false); return; }
    const trick = program.steps.map((s) => s.do).join(' then '), fresh = !p.tricks.includes(trick) && p.tricks.length < 60;
    await this.tend({ trust: fresh ? 2.5 : 0.4 }, fresh ? { tricks: [...p.tricks, trick] } : {});
    says(fresh ? `New in the trick book: ${trick}` : '', true);
  }
  /** Something happened that a rule may be waiting for. */
  private petNotices(event: PetEvent, who: string) {
    for (const r of this.pet?.rules ?? []) { const q = parse(r.text); if (q.ok && q.program.when === event) { this.brain?.obey(q.program.steps, who); return; } }
  }
  private hourSeen = -1;
  private async petMinute() {
    if (!this.pet) return;
    const now = Date.now(), hour = new Date().getHours();
    if (this.hourSeen >= 0 && hour !== this.hourSeen) { if (hour === 21) this.petNotices('night', ''); if (hour === 7) this.petNotices('morning', ''); }
    this.hourSeen = hour;
    for (const r of this.pet.rules) {
      const q = parse(r.text), last = this.ranAt.get(r.id) ?? this.passedAt;
      this.ranAt.set(r.id, last);
      if (q.ok && q.program.everyHours && now - last > q.program.everyHours * 3600_000) { this.ranAt.set(r.id, now); this.brain?.obey(q.program.steps, ''); break; }
    }
    await this.tend({});
  }

  // ---- Cooking ----------------------------------------------------------------------------------------------------

  private startCook(a: string, b: string | null) {
    const c = this.state.cook, now = Date.now();
    Object.assign(c, { recipe: this.wanted, step: 0, stepAt: now + 1500, chop: b ?? a, stir: a });
    this.scores = [];
    this.takeSeat(this.state.players.get(a)!, b ? 'stove/stir' : 'stove/chop');
    this.state.players.get(a)!.busy = 'cook';
    if (b) { const q = this.state.players.get(b)!; this.takeSeat(q, 'stove/chop'); q.busy = 'cook'; }
  }
  private endCook() {
    const c = this.state.cook, who = new Set([c.chop, c.stir]);
    c.recipe = '';
    for (const id of who) { const p = this.state.players.get(id); if (p) this.leaveSeat(id, p); }
  }
  private async cookStep(me: string, step: number, score: number) {
    const c = this.state.cook, r = RECIPES.find((x) => x.id === c.recipe), s = r?.steps[c.step], now = Date.now();
    if (!r || !s || step !== c.step || c[s.role] !== me || now < c.stepAt + s.seconds * 700) return; // no step can be rushed
    this.scores.push(score);
    if (c.chop === c.stir) this.takeSeat(this.state.players.get(me)!, r.steps[c.step + 1]?.role === 'chop' ? 'stove/chop' : 'stove/stir');
    if (c.step + 1 < r.steps.length) { c.step++; c.stepAt = now + 1200; return; }
    const cooks = [...new Set([c.stir, c.chop])];
    this.endCook();
    const meal = await HomeRoom.life.cooked(this.homeId, r.id, cooks, mealQuality(this.scores), randomUUID());
    this.petNotices('food is ready', cooks[0]!);
    this.putThing(meal, { kind: 'dish', what: r.id, place: '', by: cooks[0]!, to: '', dirty: false });
    const p = this.state.players.get(cooks[0]!);
    if (p && !p.carry) p.carry = meal; else await this.lay(meal, 'counter_mid');
    await this.tellAll();
  }
  private mealOn = (object: string): string[] => this.thingsOn(object).filter((id) => { const x = this.state.things.get(id)!; return x.kind === 'dish' && !x.dirty; });
  private thingsOn = (object: string): string[] => [...this.state.things.entries()].filter(([, x]) => x.place === object).map(([id]) => id);
  private async finishMeal(meal: string, eaters: string[]) {
    const { cooks } = await HomeRoom.life.eaten(this.homeId, meal, eaters), x = this.state.things.get(meal);
    if (x) x.dirty = true;
    if (eaters.length === 2) for (const e of eaters.filter((id) => id !== cooks[0])) this.clientOf(e)?.send('rate_meal', { meal, cook: this.state.players.get(cooks[0]!)?.name ?? '' });
  }

  // ---- Moving, talking, coming and going ------------------------------------------------------------------------

  private move(client: HomeClient, raw: unknown) {
    const msg = MoveMsg.safeParse(raw), id = client.auth!.memberId, p = this.state.players.get(id);
    if (!msg.success || !p || p.zone) return;
    const m = msg.data, now = Date.now();
    p.look = m.look; p.pitch = m.pitch; p.t = m.t;
    const held = p.seat || (this.inPair(id) && this.state.pair.action !== 'hold_hands');
    if (held) { this.lastMove.set(client.sessionId, now); return; } // the seat or the pose decides where they are
    const placed = this.placed.get(id);
    if (placed && m.n !== placed.n) { // from before they were placed. Should the message have been lost, say it again
      if (now - placed.at > 1500) this.place(id, { x: p.x, z: p.z, n: placed.n });
      return;
    }
    if (!moveAllowed(p, m, (now - (this.lastMove.get(client.sessionId) ?? now)) / 1000)) { this.putAt(id, p, p); return; }
    this.lastMove.set(client.sessionId, now);
    p.x = m.x; p.y = heightAllowed(m, m.y); p.z = m.z; p.yaw = m.yaw; p.speed = m.speed; p.motion = m.motion;
  }
  /** The same for the streets. */
  private roam(client: HomeClient, raw: unknown) {
    const msg = RoamMsg.safeParse(raw), id = client.auth!.memberId, p = this.state.players.get(id);
    if (!msg.success || !p?.zone) return;
    const m = msg.data, now = Date.now(), placed = this.placed.get(id);
    p.look = m.look; p.pitch = m.pitch; p.t = m.t;
    if (this.outside.held(p) || (this.inPair(id) && this.state.pair.action !== 'hold_hands')) { this.outside.touch(id, now); return; }
    if (placed && m.n !== placed.n) { if (now - placed.at > 1500) this.place(id, { x: p.cx, z: p.cz, y: p.cy, yaw: p.cyaw, n: placed.n }); return; }
    if (!this.outside.roam(id, p, m, now)) this.putAt(id, p, { x: p.cx, z: p.cz });
  }
  /** The same for whoever is at the wheel of something of their own. */
  private drive(client: HomeClient, raw: unknown) {
    const msg = DriveMsg.safeParse(raw), id = client.auth!.memberId, p = this.state.players.get(id); if (!msg.success || !p?.zone) return;
    const m = msg.data, now = Date.now(), placed = this.placed.get(id), o = this.outside.garage.carOf(p); if (!o || o.seat) return;
    p.look = m.look; p.pitch = m.pitch; p.t = m.t;
    if (placed && m.n !== placed.n) { if (now - placed.at > 1500) this.place(id, { x: p.cx, z: p.cz, y: p.cy, yaw: p.cyaw, n: placed.n }); return; }
    if (!this.outside.garage.drive(id, p, m, now)) this.place(id, { x: o.car.x, z: o.car.z, y: p.cy, yaw: o.car.yaw, n: (this.placed.get(id)?.n ?? 0) + 1 });
  }
  /** A photograph for the other, in pieces. It is handed on, and nothing of it stays here. */
  private photo(client: HomeClient, raw: unknown) {
    const msg = PhotoMsg.safeParse(raw), id = client.auth!.memberId, now = Date.now(), sent = this.photos.get(id), a = sent && sent.until > now ? sent : { until: now + 60_000, parts: 0 };
    this.photos.set(id, a);
    if (!msg.success || msg.data.part >= msg.data.of) return;
    if (++a.parts > 160) { if (a.parts === 161) client.send('sorry', 'enough_photos'); return; }
    this.toPartner(id, 'photo', msg.data);
  }
  private photos = new Map<string, { until: number; parts: number }>();
  /** The streets, shops and rides beyond the garden gate. */
  private outside = new Outside({
    id: () => this.homeId, state: () => this.state, life: () => HomeRoom.life, accounts: () => HomeRoom.accounts,
    later: (ms, f) => this.clock.setTimeout(f, ms), send: (id, type, data) => { this.clientOf(id)?.send(type, data); }, partnerOf: (id) => this.partnerOf(id), tellAll: () => this.tellAll(),
    moved: (id, p) => { this.outside.touch(id, Date.now()); this.place(id, p.zone ? { x: p.cx, y: p.cy, z: p.cz, yaw: p.cyaw, n: (this.placed.get(id)?.n ?? 0) + 1 } : { x: p.x, z: p.z, yaw: p.yaw, n: (this.placed.get(id)?.n ?? 0) + 1 }); },
    busy: (id) => this.inPair(id) || [this.question?.from, this.question?.to].includes(id), ask: (from, to, action, text, then) => { this.putQuestion(from, to, action, text, { then }); },
    keepNote: async (from, text) => { const place = 'fridge', id = await HomeRoom.life.note(this.homeId, from, text, place, false); this.putThing(id, { kind: 'note', what: '', place, by: from, to: this.partnerOf(from), dirty: false }); },
    newCar: () => new Car(), moveOut: async (id) => { await HomeRoom.accounts.moveOut(this.homeId, id); this.clientOf(id)?.send('moved_out', {}); this.toPartner(id, 'partner_left', {}); await this.tellAll().catch(() => {}); },
    letGo: (id) => { if (this.inPair(id)) this.stop(id, true); },
    park: (id, item, by) => { this.putThing(id, { kind: 'item', what: item, place: 'floor', by, to: '', dirty: false, spot: DRIVE }); },
  });
  // Voice chat. Nothing of it is kept, looked at or written down: it goes from one of the two to the other, and only while both have joined.
  private talking = (): boolean => this.state.players.size === 2 && [...this.state.players.values()].every((p) => p.voice);
  private spoken = new Map<string, { until: number; bytes: number; signals: number }>();
  private allowance(id: string) { const now = Date.now(), was = this.spoken.get(id), a = was && was.until > now ? was : { until: now + 5000, bytes: 0, signals: 0 }; this.spoken.set(id, a); return a; }
  private signal(client: HomeClient, raw: unknown) {
    const id = client.auth!.memberId, msg = SignalMsg.safeParse(raw), a = this.allowance(id);
    if (msg.success && this.talking() && ++a.signals <= 80) this.toPartner(id, 'signal', msg.data);
  }
  private speech(client: HomeClient, sound: Uint8Array) {
    const id = client.auth!.memberId, a = this.allowance(id);
    if (!(sound instanceof Uint8Array) || !sound.length || sound.length > SPEECH_MAX || !this.talking()) return;
    if ((a.bytes += sound.length) > 60_000) return; // twelve kilobytes a second is plenty for speech
    for (const c of this.clients) if (c.auth?.memberId !== id) c.sendBytes('speech', sound);
  }
  private async say(client: HomeClient, raw: unknown) {
    const msg = ChatMsg.safeParse(raw), id = client.auth!.memberId, now = Date.now();
    const recent = (this.lastChat.get(id) ?? []).filter((x) => x > now - 10_000);
    if (!msg.success || recent.length >= 15) return;
    this.lastChat.set(id, [...recent, now]);
    try {
      const line: ChatLine = { id: await HomeRoom.accounts.say(this.homeId, id, msg.data.text), from: id, name: client.auth!.name, text: msg.data.text, at: now };
      this.chat = [...this.chat, line].slice(-200);
      this.broadcast('chat', line);
    } catch { client.send('sorry', 'try_again'); }
  }
  private async unsay(client: HomeClient, line: unknown) {
    if (!this.chat.some((l) => l.id === line && l.from === client.auth!.memberId)) return;
    if (!(await HomeRoom.accounts.unsay(this.homeId, client.auth!.memberId, line as string).catch(() => false))) return;
    this.chat = this.chat.filter((l) => l.id !== line);
    this.broadcast('chat_deleted', line);
  }

  private clientOf = (id: string): HomeClient | undefined => this.clients.find((c) => c.auth?.memberId === id);
  private toPartner(me: string, type: string, data: unknown) { for (const c of this.clients) if (c.auth?.memberId !== me) c.send(type, data); }
  private async tell(client: HomeClient) { try { client.send('life', await HomeRoom.life.view(this.homeId, client.auth!.memberId)); } catch (e) { console.error('the state of things could not be read:', (e as Error).message); } }
  private async tellAll() { await Promise.all(this.clients.map((c) => this.tell(c))); }
  /** Who is knocking, and the code while there is still a free room. */
  async door() {
    const [first] = this.clients;
    if (!first?.auth) return;
    const w = await HomeRoom.accounts.where(first.auth.memberId);
    if (w.state === 'home') this.broadcast('door', { code: w.code, asking: w.asking } satisfies Doorstep);
  }
  private greeted = new Set<string>();
  private putThing(id: string, x: { kind: ThingKind; what: string; place: string; by: string; to: string; dirty: boolean; spot?: FloorSpot | null }) {
    const s = new Thing();
    Object.assign(s, { kind: x.kind, what: x.what, ...(x.spot ?? {}), place: x.place, by: x.by, to: x.to, dirty: x.dirty });
    this.state.things.set(id, s);
  }
  private async lay(id: string, where: string) {
    const x = this.state.things.get(id);
    if (!x) return;
    x.place = where;
    await HomeRoom.life.place(this.homeId, x.kind as ThingKind, id, where);
  }

  private async minute() {
    const now = Date.now(), hours = (now - this.passedAt) / 3600_000;
    this.passedAt = now;
    const here = [...this.state.players.entries()].filter(([, p]) => p.online);
    if (!here.length) return;
    try {
      const resting = here.filter(([id, p]) => spotOf(p.seat)?.anchor.pose === 'lie' || p.spot === 'rest:lie' || (this.inPair(id) && PAIRS[this.state.pair.action as PairId].where === 'bed')).map(([id]) => id);
      await HomeRoom.life.pass(this.homeId, here.map(([id]) => id), hours, resting);
      await Promise.all(here.map(([id, p]) => this.savePlace(id, p)));
      this.low = new Set((await Promise.all(here.map(async ([id]) => ((await HomeRoom.life.view(this.homeId, id)).needs.mood < LOW_MOOD ? id : '')))).filter(Boolean));
      await this.petMinute();
      await this.outside.tick(); await HomeRoom.accounts.stillHere(this.homeId);
      await this.tellAll();
    } catch (e) { console.error('the regular save failed:', (e as Error).message); }
  }
  private async savePlace(id: string, p: Player) {
    await HomeRoom.accounts.saveCityPlace(id, this.outside.placeOf(p));
    const s = spotOf(p.seat), at = s ? freeNear({ x: s.at[0] + Math.sin(s.yaw) * 0.6, z: s.at[2] + Math.cos(s.yaw) * 0.6 }) : { x: p.x, z: p.z };
    return HomeRoom.accounts.savePlace(id, { ...at, yaw: p.yaw, look: p.look } satisfies Place);
  }

  /** Seats are given out by `POST /api/enter`, which checks the token and sets `auth`. Nobody else gets in. */
  override onAuth(client: HomeClient): SeatAuth | false {
    return client.auth?.memberId && client.auth.homeId === this.homeId ? client.auth : false;
  }

  override async onJoin(client: HomeClient, _options: unknown, auth?: SeatAuth) {
    if (!auth?.memberId || auth.homeId !== this.homeId) throw new Error('not a member');
    const id = auth.memberId;
    await HomeRoom.life.arrive(this.homeId, id); if (await HomeRoom.accounts.isBack(id)) this.tellAll().catch((e: Error) => { console.error('the other was not told:', e.message); });
    let p = this.state.players.get(id);
    if (!p || p.asleep) {
      const was = p; p ??= new Player();
      if (was) Object.assign(p, { asleep: false, seat: '', busy: '', carry: '', t: 0, pitch: 0, speed: 0, motion: 'idle' });
      const last = await HomeRoom.accounts.lastPlace<Place>(id), spawn = SPAWNS[this.state.players.size % 2]!;
      Object.assign(p, last ? { x: last.x, z: last.z, yaw: last.yaw, look: last.look } : spawn);
      const other = this.others(id)[0];
      if (other && Math.hypot(other.x - p.x, other.z - p.z) < 0.5) Object.assign(p, freeNear({ x: p.x + 0.7, z: p.z }));
      if (!roomAt(p.x, p.z)) Object.assign(p, standingPlace('entry'));
      this.outside.restore(p, await HomeRoom.accounts.cityPlace<CityPlace>(id));
      // What was in their hands is still there. Anything else left in the air goes on the counter.
      for (const [thing, x] of this.state.things.entries()) if (!x.place && x.by === id) { if (p.carry) await this.lay(thing, 'counter_mid'); else p.carry = thing; }
      this.state.players.set(id, p);
    }
    if (this.state.players.size < 2) { const o = await HomeRoom.accounts.other(this.homeId, id); if (o && !this.state.players.has(o.id)) await this.toBed(o.id, o.name); }
    for (const other of this.state.players.keys()) if (other !== id) { this.partnerId.set(id, other); this.partnerId.set(other, id); }
    if (!p.online || this.clients.length === 1 || !this.greeted.has(id)) { this.greeted.add(id); this.brain?.sees(id); this.petNotices('partner enters', id); }
    this.placed.delete(id); // a new page counts from nought
    p.name = auth.name; p.online = true; p.voice = false; p.tz = await HomeRoom.accounts.zone(id);
    await this.dress(id);
    this.lastMove.set(client.sessionId, Date.now());
  }

  /** Someone who is not here lies asleep in the big bed, or in the guest bed when it is taken. */
  private async toBed(id: string, name: string) {
    const tz = await HomeRoom.accounts.zone(id);
    const seat = ['main_bed/right', 'main_bed/left', 'guest_bed/left'].find((s) => !this.taken(s)), s = seat && spotOf(seat);
    if (!s) return;
    const p = this.state.players.get(id) ?? new Player();
    this.outside.gone(p);
    Object.assign(p, { name, tz, voice: false, online: false, asleep: true, seat, busy: '', carry: '', x: s.at[0], z: s.at[2], y: 0, yaw: s.yaw, look: s.yaw, pitch: 0, speed: 0, motion: 'idle' });
    if (!this.state.players.has(id)) this.state.players.set(id, p);
    await this.dress(id);
  }
  override onDrop(client: HomeClient, code?: number) {
    const id = client.auth!.memberId;
    this.stop(id);
    if (code === CODE_REPLACED || this.replacing.has(id)) return; // no seat is held for a window that was replaced
    const p = this.state.players.get(id);
    if (p) { p.online = false; p.speed = 0; p.motion = 'idle'; }
    if (this.question?.to === id) this.closeQuestion('left');
    this.clock.setTimeout(() => {
      if (!p || p.online || p.asleep || this.state.players.get(id) !== p || !this.others(id).length) return;
      void this.savePlace(id, p).then(() => { if (!p.online && this.state.players.get(id) === p) return this.toBed(id, p.name); }).catch((e: Error) => { console.error('going to bed failed:', e.message); });
    }, NAP_SECONDS * 1000);
    const d = this.allowReconnection(client, RECONNECT_SECONDS);
    this.waiting.set(id, d);
    d.then(() => this.waiting.delete(id), () => this.waiting.delete(id));
  }
  override async onReconnect(client: HomeClient) {
    const id = client.auth!.memberId, p = this.state.players.get(id);
    if (p?.asleep) {
      const at = await HomeRoom.accounts.lastPlace<Place>(id);
      Object.assign(p, { ...at, asleep: false, seat: '' });
      for (const [thing, x] of this.state.things.entries()) if (!p.carry && !x.place && x.by === id) p.carry = thing;
      if (at) this.putAt(id, p, at);
      if (this.outside.restore(p, await HomeRoom.accounts.cityPlace<CityPlace>(id))) this.place(id, { x: p.cx, y: p.cy, z: p.cz, yaw: p.cyaw, n: (this.placed.get(id)?.n ?? 0) + 1 });
    }
    if (p) p.online = true;
    this.lastMove.set(client.sessionId, Date.now());
  }
  override async onLeave(client: HomeClient) {
    this.lastMove.delete(client.sessionId);
    const id = client.auth?.memberId;
    if (!id) return;
    this.stop(id);
    if (this.question && [this.question.from, this.question.to].includes(id)) this.closeQuestion('left');
    const p = this.state.players.get(id);
    if (p && !p.asleep) await this.savePlace(id, p).catch((e: Error) => { console.error('a place could not be saved:', e.message); });
    if (this.clients.some((c) => c !== client && c.auth?.memberId === id)) return;
    if (p?.asleep && !this.replacing.has(id)) return;
    if (p && !this.replacing.has(id) && this.others(id).length) await this.toBed(id, p.name); else this.state.players.delete(id);
  }

  /** Frees this member's own old seat, live or held for reconnection, so a reload can never lock them out. */
  async freeSeat(memberId: string) {
    this.replacing.add(memberId);
    this.waiting.get(memberId)?.reject(new Error('replaced'));
    for (const c of this.clients.filter((x) => x.auth?.memberId === memberId)) c.leave(CODE_REPLACED);
    for (let i = 0; i < 40 && (this.waiting.has(memberId) || this.clients.some((c) => c.auth?.memberId === memberId)); i++)
      await new Promise((r) => setTimeout(r, 25));
    this.replacing.delete(memberId);
  }
}
