import {
  COACH_SECONDS, FARE, FLIGHT, FIRST_CITY, FRONT_DOOR, GARAGE, JOURNEY, NEAR, POSTCARD, PRESENTS, ROOF, TOP_SPEED, WAIT, airportOf, arrivalAt, atCounter, atDoor, atStation, busAt, cabFare, cityPlan, coachStation, coachesFrom, driveSeconds, driven,
  flatDoor, flatIn, flatSpots, flatsIn, flightPrice, flightsFrom, floorUnder, goodsOf, isCity, kerbBeside, nearKind, nearUnit, onFlat, onWay, rideOf, roadRoute, roamAllowed, seatFor, serviceById, standNear, CITIES,
  EXAM, flatById, markId, ownRide, type CityId, type Deed, type Flat, type Plan, type Service, type Trip, type Unit, type Way,
} from '@s2t/shared/city';
import { hourIn, itemById, type Meet, type RoamMsg, type WishName, type WishOf } from '@s2t/shared';
import { randomUUID } from 'node:crypto';
import type { Accounts } from './accounts';
import type { HomeState, Player } from './HomeRoom';
import { Garage } from './garage';
import { Refused, type Life } from './life';
import { Work } from './work';
import type { Car } from './HomeRoom';

type Timer = { clear: () => void };
type Spot = { x: number; y: number; z: number; yaw: number };
/** Where somebody was when they went away, to come back to. */
export type CityPlace = Spot & { zone: string; at: number };
/** What the streets need from the house: its people, its clock and its book-keeper. */
export type House = {
  id: () => string; state: () => HomeState; life: () => Life; accounts: () => Accounts;
  later: (ms: number, f: () => void) => Timer; send: (id: string, type: string, data: unknown) => void; partnerOf: (id: string) => string; moved: (id: string, p: Player) => void;
  tellAll: () => Promise<void>; busy: (id: string) => boolean; ask: (from: string, to: string, action: string, text: string, then: () => void) => void; keepNote: (from: string, text: string) => Promise<void>; park: (id: string, item: string, by: string) => void; /** Ends what the two are doing together. */ letGo: (id: string) => void; newCar: () => Car; /** One of the two leaves the room for good. */ moveOut: (id: string) => Promise<void>;
};
type Wishes = { [K in WishName]?: (me: string, p: Player, m: WishOf<K>) => void | Promise<void> };
/** Wishes that belong to the city, and those of the house that make sense there too. */
export const OUTSIDE = new Set<WishName>(['go_in', 'order', 'rest', 'buy_flat', 'lift', 'cab', 'hop_in', 'hop_off', 'ticket', 'check_in', 'board', 'coins_for', 'postcard', 'call_over', 'visit', 'open_account', 'rent_flat', 'ask_owner', 'buy_ride', 'start_shift', 'next_stop', 'end_shift', 'pilot_act']);
export const ANYWHERE = new Set<WishName>(['voice', 'answer', 'ask', 'mood', 'admit', 'weather', 'react', 'buy', 'stand', 'save', 'take_out', 'tow', 'apply_job', 'seen', 'move_out']);
/** How near the place one sees a landmark from one has to be to check in. */
const NEAR_MARK = 34;
const LINGER = 12 * 3600_000;

/** Metres a step may be ahead of the clock: messages do not come evenly. */
const SLACK = 1.4;
/** Being out in the city: rides, shops, flats and tickets. Streets, seats and prices come from the shared plan, so the server only has to look whether somebody is where they say. */
export class Outside {
  private trip: Trip | null = null;
  private way: Way | null = null;
  private tripTimers: Timer[] = [];
  private using = new Map<string, string>();
  private had = new Map<string, { unit: string; care: Service['care']; from: number; to: number; counted: boolean }>();
  /** When somebody took their last step, and how many metres they may still make up for. */
  private walked = new Map<string, { at: number; spare: number }>();
  private ordering = new Set<string>();
  flats = new Set<string>();
  readonly garage: Garage; readonly work: Work;
  constructor(readonly house: House) { this.garage = new Garage(this, house.newCar); this.work = new Work(this); }
  async load() { await this.loadFlats(); await this.garage.load(); }
  private async loadFlats() { this.flats = new Set(await this.house.life().flats(this.house.id())); }
  /** Something was done that a task may be waiting for. */
  deed(d: Deed) { this.house.life().means.deed(this.house.id(), d).then(() => this.house.tellAll()).catch((e: Error) => { console.error('a deed was not written down:', e.message); }); }
  /** The other is right here too. */
  private together = (me: string, p: Player, within = 45): boolean => { const q = this.other(me, p); return !!q && Math.hypot(q.cx - p.cx, q.cz - p.cz) < within && Math.abs(q.cy - p.cy) < 6; };
  /** What time brings. */
  async tick() { this.work.tick(Date.now()); if (await this.house.life().means.tick(this.house.id(), (id) => flatById(id)?.name ?? 'the flat')) await this.loadFlats(); }

  // ---- Places ---------------------------------------------------------------------------------------------------

  plan = (p: Player): Plan => cityPlan(p.zone as CityId);
  private flatsAround = (p: Player): Flat[] => [...this.flats, ...(this.viewing.get(p) ? [this.viewing.get(p)!] : [])].flatMap((id) => flatIn(id, p.zone) ?? []);
  /** A flat somebody is only looking at. */
  private viewing = new WeakMap<Player, string>();
  private at = (p: Player) => ({ x: p.cx, z: p.cz });
  put(id: string, p: Player, to: Spot & { zone?: string }) {
    if (to.zone !== undefined) p.zone = to.zone;
    Object.assign(p, { cx: to.x, cy: to.y, cz: to.z, cyaw: to.yaw, spot: '', having: '', ride: '', speed: 0, motion: 'idle', seat: '', busy: '' });
    this.house.moved(id, p);
  }
  private other(me: string, p: Player): Player | undefined { const q = this.house.state().players.get(this.house.partnerOf(me)); return q?.online && q.zone === p.zone ? q : undefined; }
  unit(p: Player, id: string): Unit { const u = id.startsWith(`${p.zone}:`) ? this.plan(p).unit(id) : null; if (!u || p.cy > 3 || !nearUnit(u, this.at(p))) throw new Refused('too_far'); return u; }
  idle(me: string, p: Player) { if (p.ride || p.having || this.house.busy(me)) throw new Refused('busy'); }

  /** One step of somebody walking. False if it cannot be, and they have to be put back. */
  roam(id: string, p: Player, m: RoamMsg, now: number): boolean {
    const w = this.walked.get(id) ?? { at: now, spare: SLACK }, plan = this.plan(p), flats = this.flatsAround(p), far = Math.hypot(m.x - p.cx, m.z - p.cz);
    w.spare = Math.min(SLACK + TOP_SPEED * 5, w.spare + (TOP_SPEED * Math.max(0, now - w.at)) / 1000); w.at = now; this.walked.set(id, w);
    if (far > w.spare || !roamAllowed(plan, { x: p.cx, y: p.cy, z: p.cz }, m, 5, flats)) return false;
    w.spare -= far;
    Object.assign(p, { cx: m.x, cy: m.y, cz: m.z, cyaw: m.yaw, speed: Math.min(TOP_SPEED, m.speed), motion: m.motion });
    return true;
  }
  held = (p: Player): boolean => !!p.spot || !!p.ride;
  touch(id: string, now: number) { this.walked.set(id, { at: now, spare: SLACK }); }

  // ---- What one can wish for ------------------------------------------------------------------------------------

  readonly wishes: Wishes = {
    go_out: (me, p, m) => {
      if (p.zone || p.busy || this.house.busy(me)) throw new Refused('busy');
      if (!atDoor(p)) throw new Refused('go_to_door');
      if (p.carry) throw new Refused('hands_full');
      const side = this.house.partnerOf(me) < me ? -0.45 : 0.45, zone = m.city ?? this.lastCity.get(me) ?? FIRST_CITY; this.lastCity.set(me, zone);
      this.put(me, p, m.roof ? { zone, x: 43, y: ROOF.y, z: 15.2, yaw: -Math.PI / 2 } : m.garage ? { zone, x: GARAGE.inside.x + side, y: 0, z: GARAGE.inside.z, yaw: Math.PI } : { zone, x: FRONT_DOOR.x + side, y: 0, z: FRONT_DOOR.z + 1.1, yaw: 0 });
      if (m.roof) this.deed({ kind: 'roof' });
    },
    go_in: (me, p, m) => {
      if (!m.far && (p.cy > 1 || !atDoor(this.at(p)))) throw new Refused('go_to_door');
      this.goIn(me, p);
    },
    order: async (me, p, m) => {
      const u = this.unit(p, m.shop), s = serviceById(m.service);
      if (!s?.at.includes(u.kind)) throw new Refused('too_far');
      this.idle(me, p);
      if (!m.treat) return this.serve([me], u, s, me, m.key);
      const you = this.house.partnerOf(me), q = this.other(me, p);
      if (!q || q.cy > 3 || Math.hypot(q.cx - p.cx, q.cz - p.cz) > NEAR.treat) throw new Refused('come_over');
      if (q.having || q.ride) throw new Refused('partner_busy');
      if (!(await this.house.life().canPay(me, s.price * 2))) throw new Refused('not_enough_coins');
      this.house.ask(me, you, 'treat', `${p.name} would like to treat you: ${s.name.toLowerCase()} at ${u.name}`, () => {
        // A yes may come after a while: both still have to be there, with their hands free.
        const all = this.house.state().players, [h, g] = [all.get(me), all.get(you)], free = (x?: Player): x is Player => !!x?.online && u.id.startsWith(`${x.zone}:`) && x.cy < 3 && !x.ride && !x.having;
        if (!free(h) || !free(g) || !nearUnit(u, this.at(h)) || Math.hypot(g.cx - h.cx, g.cz - h.cz) > NEAR.treat) { this.sorry(me, new Refused('come_over')); return; }
        this.serve([me, you], u, s, me, m.key).catch((e: Error) => { this.sorry(me, e); });
      });
    },
    buy: async (me, p, m) => {
      const item = itemById(m.item), u = this.unit(p, m.shop ?? '');
      if (!item || !goodsOf(u.kind).includes(item.kind)) throw new Refused('not_sold_here');
      const parked = await this.house.life().buy(this.house.id(), me, m.item, m.key);
      if (parked) this.house.park(parked, m.item, me);
      await this.house.tellAll();
    },
    rest: (me, p, m) => {
      this.idle(me, p);
      if (p.spot) throw new Refused('busy');
      const floor = floorUnder(this.plan(p), this.at(p), p.cy, this.flatsAround(p));
      if (Math.hypot(m.x - p.cx, m.z - p.cz) > NEAR.seat || m.y < floor - 0.4 || m.y > floor + 1.3) throw new Refused('too_far');
      const q = this.other(me, p);
      if (q && Math.hypot(q.cx - m.x, q.cz - m.z) < 0.4 && Math.abs(q.cy - m.y) < 1) throw new Refused('taken');
      Object.assign(p, { spot: `rest:${m.pose}`, cx: m.x, cy: m.y, cz: m.z, cyaw: m.yaw, speed: 0, motion: 'idle' });
    },
    stand: (me, p) => { this.stand(me, p); },
    buy_flat: async (me, p, m) => {
      const f = flatIn(m.flat, p.zone);
      if (!f || (!flatDoor(f, this.at(p)) && !this.onRoofOf(f, p) && !nearKind(this.plan(p), this.at(p), 'property'))) throw new Refused('too_far');
      const had = this.flats.has(f.id);
      await this.house.life().buyFlat(this.house.id(), me, f, m.key);
      await this.loadFlats();
      if (!had && this.flats.has(f.id)) this.house.send(this.house.partnerOf(me), 'flat_bought', { flat: f.id, name: f.name, by: p.name });
      await this.house.tellAll();
    },
    lift: (me, p, m) => {
      const f = flatIn(m.flat, p.zone);
      this.idle(me, p);
      if (!f) throw new Refused('too_far');
      if (m.up) {
        if (p.cy > 3 || !flatDoor(f, this.at(p))) throw new Refused('too_far');
        this.viewing.set(p, f.id);
        const l = flatSpots(f).lift; this.put(me, p, { ...onFlat(f, { x: l.x + (this.other(me, p)?.cy === f.y ? 0.8 : 0), z: l.z }, Math.PI / 2), y: f.y });
      } else {
        if (!this.onRoofOf(f, p)) throw new Refused('too_far');
        const d = f.door; this.put(me, p, { ...standNear(this.plan(p), { x: d.x + Math.sin(d.yaw) * 1.2, z: d.z + Math.cos(d.yaw) * 1.2 }, 0, d.yaw), y: 0, yaw: d.yaw });
      }
    },
    cab: async (me, p, m) => {
      this.idle(me, p);
      if (p.cy > 3) throw new Refused('down_first');
      this.free(me);
      const plan = this.plan(p), far = plan.city.half, to = { x: Math.max(-far, Math.min(far, m.x)), z: Math.max(-far, Math.min(far, m.z)) }, way = roadRoute(plan, this.at(p), to);
      if (way.length < 40) throw new Refused('so_near');
      const fare = cabFare(m.kind, way.length), [a, b] = [way.points[0]!, way.points.at(-1)!];
      if (!(await this.house.life().canPay(me, fare))) throw new Refused('not_enough_coins');
      this.idle(me, p); this.free(me); if (p.zone !== plan.city.id) throw new Refused('gone');
      this.begin({ id: randomUUID(), kind: m.kind, city: plan.city.id, to: plan.city.id, by: me, name: m.name, fare, x0: a.x, z0: a.z, x1: b.x, z1: b.z, comes: Date.now() + WAIT.comes * 1000, at: 0, ms: Math.round(driveSeconds(way.length) * 1000) }, way);
    },
    hop_in: (me, p, m) => (m.ride.startsWith('own:') ? this.garage.getIn(me, p, m.ride.slice(4)) : m.ride.startsWith('bus:') ? this.hopOnBus(me, p, Number(m.ride.slice(4))) : this.hopIn(me, p, m.ride)),
    hop_off: (me, p, m) => { this.hopOff(me, p, m.skip); },
    ticket: async (me, p, m) => {
      const from = p.zone as CityId, to = m.to;
      if (!isCity(to) || !(m.by === 'flight' ? flightsFrom(from) : coachesFrom(from)).includes(to)) throw new Refused('no_such_ticket');
      const price = m.by === 'flight' ? flightPrice(from, to)! : FARE.coach, you = this.house.partnerOf(me);
      if (m.two && !you) throw new Refused('no_partner_yet');
      await this.house.life().buyTickets(this.house.id(), me, { from, to, kind: m.by, price, line: `${m.by} to ${CITIES[to].name}` }, m.two ? [me, you] : [me], m.key);
      if (m.two) this.house.send(you, 'ticket_for_you', { to, by: m.by, from: p.name });
      await this.house.tellAll();
    },
    check_in: async (me, p) => {
      if (!atCounter(p.zone as CityId, 'security', this.at(p))) throw new Refused('too_far');
      if (!(await this.house.life().tickets(me)).some((t) => t.kind === 'flight' && t.from === p.zone)) throw new Refused('no_ticket');
      if (p.zone && atCounter(p.zone as CityId, 'security', this.at(p))) p.cleared = true;
    },
    board: async (me, p, m) => {
      this.idle(me, p);
      const city = p.zone as CityId, t = (await this.house.life().tickets(me)).find((q) => q.id === m.ticket), you = this.house.partnerOf(me), comes = !!t && !!you && (await this.house.life().tickets(you)).some((q) => q.kind === t.kind && q.from === city && q.to === t.to);
      this.idle(me, p); if (p.zone !== city) throw new Refused('gone'); // the books take a moment, and somebody may have gone home meanwhile
      if (!t || t.from !== city || !isCity(t.to)) throw new Refused('no_ticket');
      if (t.kind === 'flight' ? !atCounter(city, 'gate', this.at(p)) : !atStation(city, this.at(p))) throw new Refused('too_far');
      if (t.kind === 'flight' && !p.cleared) throw new Refused('security_first');
      const now = Date.now(), open = this.trip && this.trip.kind === t.kind && this.trip.city === city && this.trip.to === t.to && (!this.trip.at || now < this.trip.at);
      if (!open) {
        this.free(me);
        const s = t.kind === 'flight' ? airportOf(city)!.gate : coachStation(this.plan(p))!;
        this.begin({ id: randomUUID(), kind: t.kind, city, to: t.to, by: me, name: CITIES[t.to].name, fare: 0, x0: s.x, z0: s.z, x1: s.x, z1: s.z, comes: now, at: 0, ms: (t.kind === 'flight' ? FLIGHT.end : COACH_SECONDS) * 1000 }, null);
      }
      this.using.set(me, t.id);
      if (this.trip) this.getIn(me, p, WAIT.gate, comes ? Infinity : 0); // the doors stay open for somebody with the same ticket
    },
    coins_for: async (me, p, m) => {
      if (!nearKind(this.plan(p), this.at(p), 'bank')) throw new Refused('too_far');
      const amount = PRESENTS[m.size];
      if (await this.house.life().giveCoins(this.house.id(), me, amount, m.key)) this.house.send(this.house.partnerOf(me), 'coins_for_you', { amount, from: p.name });
      await this.house.tellAll();
    },
    postcard: async (me, p, m) => {
      if (!nearKind(this.plan(p), this.at(p), 'post')) throw new Refused('too_far');
      if (await this.house.life().charge(this.house.id(), me, POSTCARD, 'postcard', `card:${m.key}`)) try { { await this.house.keepNote(me, m.text); this.deed({ kind: 'card' }); } } catch (e) { await this.house.life().giveBack(this.house.id(), me, POSTCARD, 'postcard not sent', `card:${m.key}`); throw e; }
      await this.house.tellAll();
    },
    visit: (me, p) => {
      const at = this.at(p), mark = this.plan(p).marks.find((k) => Math.hypot(k.view.x - at.x, k.view.z - at.z) < NEAR_MARK || Math.hypot(k.x - at.x, k.z - at.z) < k.r + 10);
      if (!mark || p.cy > 40) throw new Refused('too_far');
      const id = markId(p.zone as CityId, mark.kind), last = this.checked.get(`${me} ${id}`) ?? 0; if (Date.now() - last < 4000) return; this.checked.set(`${me} ${id}`, Date.now());
      this.house.send(me, 'checked_in', { name: mark.name, line: mark.line, together: this.together(me, p) });
      this.deed({ kind: 'visit', what: id, together: this.together(me, p) });
    },
    open_account: async (me, p) => { if (!nearKind(this.plan(p), this.at(p), 'bank')) throw new Refused('go_to_bank'); await this.house.life().means.openAccount(this.house.id(), me); await this.house.tellAll(); },
    save: async (me, _p, m) => { await this.house.life().means.save(this.house.id(), me, m.kind, m.plan, m.coins, m.key); await this.house.tellAll(); },
    take_out: async (me, _p, m) => { this.house.send(me, 'pot_out', await this.house.life().means.takeOut(this.house.id(), me, m.pot)); await this.house.tellAll(); },
    rent_flat: async (me, p, m) => {
      const f = flatIn(m.flat, p.zone); if (!f || (!flatDoor(f, this.at(p)) && !this.onRoofOf(f, p) && !nearKind(this.plan(p), this.at(p), 'property'))) throw new Refused('too_far');
      await this.house.life().means.rent(this.house.id(), me, f, m.days, m.key); await this.loadFlats(); await this.house.tellAll();
    },
    ask_owner: async (me, p, m) => {
      const f = flatIn(m.flat, p.zone); if (!f?.beside) throw new Refused('gone'); const after = 45_000 + Math.random() * 45_000;
      await this.house.life().means.askOwner(this.house.id(), me, f, after); await this.house.tellAll(); this.house.later(after + 400, () => { this.tick().then(() => this.house.tellAll()).catch((e: Error) => { console.error('an answer did not come:', e.message); }); });
    },
    buy_ride: (me, p, m) => this.garage.buy(me, p, m),
    tow: async (_me, _p, m) => { this.garage.tow(m.ride); await this.house.tellAll(); },
    apply_job: (me, _p, m) => this.work.apply(me, { ...m, answers: m.answers.slice(0, EXAM.length) }),
    start_shift: (me, p, m) => this.work.start(me, p, m), next_stop: (me, p, m) => this.work.next(me, p, m), end_shift: (me) => { this.work.giveUp(me); },
    pilot_act: (me, _p, m) => { const t = this.trip; this.work.act(me, m.n, t?.pilot === me && t.at ? (Date.now() - t.at) / 1000 : null); },
    seen: async (me) => { await this.house.life().means.seen(me); await this.house.tellAll(); },
    move_out: (me) => this.house.moveOut(me),
    call_over: (me, p, m) => { this.house.send(this.house.partnerOf(me), 'meet', { x: m.x, z: m.z, from: p.name, name: m.name, zone: p.zone } satisfies Meet); },
  };
  private lastCity = new Map<string, CityId>(); private checked = new Map<string, number>();
  /** The pilot is in the cockpit and the plane is on its way. */
  flying = (me: string): boolean => this.trip?.pilot === me;
  /** The plane of a pilot. It leaves when they are ready, and nobody pays for it. */
  takeOff(me: string, p: Player, to: CityId) {
    const city = p.zone as CityId; this.free(me); const s = airportOf(city)!.gate, now = Date.now();
    this.begin({ id: randomUUID(), kind: 'flight', city, to, by: me, name: CITIES[to].name, fare: 0, x0: s.x, z0: s.z, x1: s.x, z1: s.z, comes: now, at: 0, ms: FLIGHT.end * 1000, pilot: me }, null);
    this.getIn(me, p, WAIT.gate, 0);
  }
  private sorry(me: string, e: Error) { this.house.send(me, 'sorry', e instanceof Refused ? e.message : 'try_again'); if (!(e instanceof Refused)) console.error('out in the city:', e.message); }
  private onRoofOf = (f: Flat, p: Player): boolean => Math.abs(p.cy - f.y) < 1.5 && p.cx > f.roof.x0 - 1 && p.cx < f.roof.x1 + 1 && p.cz > f.roof.z0 - 1 && p.cz < f.roof.z1 + 1;

  goIn(me: string, p: Player) {
    this.house.letGo(me);
    this.leaveRide(p); this.unwanted(me); this.work.giveUp(me); if (isCity(p.zone)) this.lastCity.set(me, p.zone);
    Object.assign(p, { zone: '', spot: '', having: '', ride: '', cleared: false, x: 41.1, y: 0, z: 20.2, yaw: Math.PI, look: Math.PI, speed: 0, motion: 'idle' });
    this.house.moved(me, p);
  }

  // ---- Being served ---------------------------------------------------------------------------------------------

  private async serve(who: string[], u: Unit, s: Service, payer: string, key: string) {
    if (who.some((id) => this.ordering.has(id))) throw new Refused('busy');
    for (const id of who) this.ordering.add(id);
    try { await this.bring(who, u, s, payer, key); } finally { for (const id of who) this.ordering.delete(id); }
  }
  private async bring(who: string[], u: Unit, s: Service, payer: string, key: string) {
    if (!(await this.house.life().charge(this.house.id(), payer, s.price * who.length, `${s.name} at ${u.name}`, `order:${key}`))) return;
    for (const id of who) {
      const p = this.house.state().players.get(id);
      if (!p?.online || !u.id.startsWith(`${p.zone}:`) || p.ride) continue;
      const q = this.other(id, p), seat = seatFor(u, s, this.at(p), q ? { spot: q.spot, at: this.at(q) } : null, Date.now() / 1000, hourIn(Date.now(), this.house.state().tz)), from = Date.now(), mine = { unit: u.id, care: s.care, from, to: 0, counted: false };
      Object.assign(p, { spot: seat.spot, having: s.id, cx: seat.at[0], cy: 0, cz: seat.at[2], cyaw: seat.yaw, speed: 0, motion: 'idle' });
      this.had.set(id, mine);
      this.house.later(s.seconds * 1000, () => { if (p.having === s.id && p.spot === seat.spot && this.had.get(id) === mine) this.finished(id, p, s, mine).catch((e: Error) => { this.sorry(id, e); }); });
    }
    this.deed({ kind: 'order', what: u.kind, together: who.length > 1 || (!!this.other(payer, this.house.state().players.get(payer)!) && this.other(payer, this.house.state().players.get(payer)!)!.spot.startsWith(`${u.id}#`)) });
    await this.house.tellAll();
  }
  /** Eaten, watched, or rested enough. When both had the same at the same table at the same time, it was time together. */
  private async finished(id: string, p: Player, s: Service, mine: { unit: string; care: Service['care']; from: number; to: number; counted: boolean }) {
    p.having = ''; mine.to = Date.now();
    await this.house.life().feel(this.house.id(), id, s.gives);
    const you = this.house.partnerOf(id), theirs = this.had.get(you);
    if (s.care && theirs && theirs.unit === mine.unit && theirs.care === s.care && theirs.to > mine.from && !theirs.counted) {
      theirs.counted = mine.counted = true;
      await this.house.life().care(this.house.id(), s.care, id, { together: true, key: randomUUID(), needs: { mood: 4 } });
    }
    await this.house.tellAll();
  }
  stand(me: string, p: Player) {
    if (!p.spot) return;
    const plan = this.plan(p), y = floorUnder(plan, this.at(p), p.cy, this.flatsAround(p)), at = standNear(plan, { x: p.cx + Math.sin(p.cyaw) * 0.6, z: p.cz + Math.cos(p.cyaw) * 0.6 }, y, p.cyaw);
    this.put(me, p, { ...at, y: floorUnder(plan, at, y, this.flatsAround(p)), yaw: p.cyaw });
  }
  /** Up from the chair, or out of the cab. In the air there is nowhere to get out. */
  stop(me: string, p: Player) { if (p.spot) this.stand(me, p); else if (p.ride && !(this.trip?.at && Date.now() > this.trip.at && (this.trip.kind === 'flight' || this.trip.kind === 'coach'))) try { this.hopOff(me, p, false); } catch (e) { this.sorry(me, e as Error); } }

  // ---- Rides ----------------------------------------------------------------------------------------------------

  private riders = (): [string, Player][] => [...this.house.state().players.entries()].filter(([, p]) => !!this.trip && rideOf(p.ride)?.id === this.trip.id);
  private show() { this.house.state().trip = this.trip ? JSON.stringify(this.trip) : ''; }
  private wait(ms: number, f: () => void) { const id = this.trip?.id; this.tripTimers.push(this.house.later(ms, () => { if (this.trip && this.trip.id === id) f(); })); }
  private begin(t: Trip, way: Way | null) {
    this.end(); this.trip = t; this.way = way; this.show();
    this.wait(WAIT.nobody * 1000, () => { if (!this.trip!.at) this.end(); });
  }
  /** There is one ride at a time for the two. Nobody takes away the one the other waits for or sits in. */
  private free(me: string) { if (this.trip && (this.trip.by !== me || this.riders().length)) throw new Refused(this.riders().some(([id]) => id === me) ? 'busy' : 'partner_rides'); }
  private end() { for (const t of this.tripTimers.splice(0)) t.clear(); this.leaving = null; this.trip = null; this.way = null; this.show(); }
  private hopIn(me: string, p: Player, id: string) {
    const t = this.trip, now = Date.now();
    this.idle(me, p);
    if (!t || t.id !== id || t.city !== p.zone || (t.kind !== 'cab' && t.kind !== 'auto') || (t.at && now > t.at)) throw new Refused('gone');
    if (now < t.comes - 400 || p.cy > 2 || Math.hypot(p.cx - t.x0, p.cz - t.z0) > NEAR.cab) throw new Refused('too_far');
    this.getIn(me, p, WAIT.together, 45);
  }
  /** Takes a seat. It sets off when both are in, or a while after the first if the other is near enough to come. */
  private getIn(me: string, p: Player, patience: number, near: number) {
    if (p.ride) return;
    const t = this.trip!, now = Date.now(), mates = this.riders(), q = this.other(me, p), waits = !mates.length && q && !q.ride && Math.hypot(q.cx - t.x0, q.cz - t.z0) < near;
    Object.assign(p, { ride: `${t.id}/${mates.length && rideOf(mates[0]![1].ride)!.seat === 0 ? 1 : 0}`, spot: '', having: '', cx: t.x0, cy: 0, cz: t.z0, speed: 0, motion: 'idle' });
    const at = now + (waits ? patience : WAIT.alone) * 1000;
    if (!t.at || at < t.at) t.at = at;
    this.show();
    this.wait(at - now, () => { if (this.trip!.at === at) void this.depart(); });
  }
  private leaveNow() { const t = this.trip!, at = Date.now() + 600; if (t.at && t.at < at) return; t.at = at; this.show(); this.wait(600, () => { if (this.trip!.at === at) void this.depart(); }); }
  private leaving: Promise<void> | null = null;
  /** Doors closed: now it is paid. Happens once for each trip, whoever asks first, and never fails for others. */
  private depart(): Promise<void> { const t = this.trip; return t ? (this.leaving ??= this.setOff(t).catch((e: Error) => { console.error('a ride could not set off:', e.message); if (this.trip === t) this.end(); })) : Promise.resolve(); }
  private async setOff(t: Trip) {
    const mates = this.riders(), aboard = () => mates.filter(([, p]) => rideOf(p.ride)?.id === t.id);
    if (!mates.length) { this.end(); return; }
    // The way is long enough to pay on it. If whoever called cannot, everybody gets out again where they got in.
    this.wait(t.ms, () => { this.arrive(); });
    try {
      if (t.fare) await this.house.life().charge(this.house.id(), t.by, t.fare, `${t.kind} to ${t.name}`, `ride:${t.id}`);
      if ((t.kind === 'flight' && !t.pilot) || t.kind === 'coach') for (const [id, p] of aboard()) if (!(await this.house.life().useTicket(id, this.using.get(id) ?? '')) && rideOf(p.ride)?.id === t.id) { this.house.send(id, 'sorry', 'no_ticket'); this.put(id, p, { ...arrivalAt(t.city, t.kind), y: 0 }); }
    } catch (e) { for (const [id, p] of aboard()) { this.sorry(id, e as Error); this.put(id, p, this.boarding(p, t, this.way, 0)); } }
    if (this.trip === t && !this.riders().length) this.end(); else if (t.kind === 'cab' || t.kind === 'auto') this.deed({ kind: t.kind });
    await this.house.tellAll();
  }
  /** Where one gets in, on foot: the pavement beside a cab, or the place in front of the gate. */
  private boarding(p: Player, t: Trip, way: Way | null, seat: number): Spot { return way ? this.kerb(p, onWay(way, 0), seat) : { ...standNear(this.plan(p), { x: t.x0 + seat * 0.9, z: t.z0 }, 0), y: 0, yaw: 0 }; }
  private kerb(p: Player, at: { x: number; z: number; yaw: number }, seat: number): Spot { const plan = this.plan(p), k = kerbBeside(plan, at); return { ...standNear(plan, { x: k.x + Math.sin(k.yaw) * seat * 0.9, z: k.z + Math.cos(k.yaw) * seat * 0.9 }, 0, k.yaw + Math.PI / 2), y: 0, yaw: k.yaw }; }
  /** Where a ride ends for one of the two. */
  private goal(p: Player, seat: number): Spot & { zone: string } {
    const t = this.trip!;
    if (t.kind === 'flight' || t.kind === 'coach') { const a = arrivalAt(t.to, t.kind); return { ...standNear(cityPlan(t.to), { x: a.x + seat * 0.9, z: a.z }, 0, a.yaw), y: 0, yaw: a.yaw, zone: t.to }; }
    const w = this.way!, e = onWay(w, w.length); return { ...this.kerb(p, e, seat), zone: t.city };
  }
  private arrive() { const mates = this.riders(); for (const [id, p] of mates) this.land(id, p); this.end(); }
  private land(id: string, p: Player) {
    const t = this.trip!, seat = rideOf(p.ride)!.seat, to = this.goal(p, seat);
    this.put(id, p, to); p.cleared = false; p.look = to.yaw;
    this.house.send(id, 'arrived', { zone: to.zone, kind: t.kind, name: t.name });
    if (t.pilot === id) this.work.landed(id).catch((e: Error) => { console.error('a flight was not paid:', e.message); });
    if ((t.kind === 'flight' && !t.pilot) || t.kind === 'coach') { const n = `${t.id}`; if (this.counted !== n) { this.counted = n; this.deed({ kind: t.kind === 'flight' ? 'fly' : 'coach', what: t.to }); } }
    void this.house.life().feel(this.house.id(), id, JOURNEY[t.kind]).then(() => this.house.tellAll()).catch((e: Error) => { console.error('a journey could not be counted:', e.message); });
  }
  private counted = '';
  private async hopOnBus(me: string, p: Player, id: number) {
    this.idle(me, p);
    const now = Date.now(), b = Number.isInteger(id) && id >= 0 ? busAt(this.plan(p), id, now / 1000) : null;
    if (b?.kind !== 'bus') throw new Refused('gone');
    if (!b.standing || p.cy > 2 || Math.hypot(b.x - p.cx, b.z - p.cz) > NEAR.bus) throw new Refused('bus_moving');
    const q = this.other(me, p), seat = q && rideOf(q.ride)?.bus === id && rideOf(q.ride)!.seat === 0 ? 1 : 0, ride = `bus:${id}/${seat}`;
    p.ride = ride; p.spot = ''; p.having = ''; p.speed = 0; p.motion = 'idle';
    try { await this.house.life().charge(this.house.id(), me, FARE.bus, 'bus', `bus:${id}:${Math.floor(now / 60_000)}`); } catch (e) { if (p.ride === ride) this.put(me, p, { x: p.cx, y: p.cy, z: p.cz, yaw: p.cyaw }); throw e; }
    this.deed({ kind: 'bus' });
    await this.house.tellAll();
  }
  private hopOff(me: string, p: Player, skip: boolean) {
    const r = rideOf(p.ride), t = this.trip, now = Date.now();
    if (!r) return;
    if (ownRide(p.ride)) { this.garage.getOut(me, p); return; }
    if (r.bus !== null) {
      const b = busAt(this.plan(p), r.bus, now / 1000);
      if (b && !b.standing) throw new Refused('bus_moving');
      this.put(me, p, b ? this.kerb(p, b, r.seat) : { x: p.cx, y: 0, z: p.cz, yaw: p.cyaw });
      return;
    }
    if (!t || t.id !== r.id) { this.put(me, p, { x: p.cx, y: 0, z: p.cz, yaw: p.cyaw }); return; }
    const gone = t.at > 0 && now >= t.at;
    if (!gone && skip) { this.leaveNow(); return; }
    if (gone && skip) { void this.depart().then(() => { if (this.trip !== t || rideOf(p.ride)?.id !== t.id) return; this.land(me, p); if (!this.riders().length) this.end(); }); return; } // paid first, then there
    if (gone && (t.kind === 'flight' || t.kind === 'coach')) return;
    if (t.kind === 'flight' || t.kind === 'coach') this.put(me, p, this.boarding(p, t, null, 0));
    else this.put(me, p, this.kerb(p, onWay(this.way!, gone ? driven(this.way!.length, (now - t.at) / 1000) : 0), r.seat));
    if (!this.riders().length) this.end();
  }
  /** Whoever called a cab goes away. Unless the other is there to take it, it does not wait, and does not keep the other from calling one. */
  private unwanted(me: string) { const t = this.trip, you = this.house.partnerOf(me), q = you ? this.house.state().players.get(you) : undefined; if (t?.by === me && !t.at && !this.riders().length && !(q?.online && q.zone === t.city)) this.end(); }
  private leaveRide(p: Player) { if (ownRide(p.ride)) this.garage.abandon(p); const mine = this.trip && rideOf(p.ride)?.id === this.trip.id; p.ride = ''; if (mine && !this.riders().length) this.end(); }

  // ---- Going away and coming back -------------------------------------------------------------------------------

  /** Where somebody would be found again. A journey goes on without them. */
  placeOf(p: Player): CityPlace | null {
    if (!p.zone) return null;
    const at = Date.now(), r = rideOf(p.ride), t = this.trip, own = this.garage.placeOf(p); if (own) return { ...own, zone: p.zone, at };
    if (r?.bus != null) { const b = busAt(this.plan(p), r.bus, at / 1000); if (b) return { ...this.kerb(p, b, r.seat), zone: p.zone, at }; }
    if (r && t && t.id === r.id) return t.at && at >= t.at ? { ...this.goal(p, r.seat), at } : { ...this.boarding(p, t, this.way, r.seat), zone: p.zone, at };
    const plan = this.plan(p), flats = this.flatsAround(p), y = floorUnder(plan, this.at(p), p.cy, flats), s = p.spot ? standNear(plan, { x: p.cx + Math.sin(p.cyaw) * 0.6, z: p.cz + Math.cos(p.cyaw) * 0.6 }, y, p.cyaw) : this.at(p);
    return { ...s, y: floorUnder(plan, s, y, flats), yaw: p.cyaw, zone: p.zone, at };
  }
  /** Back to where they were, if that was not too long ago. */
  restore(p: Player, was: CityPlace | null): boolean {
    if (!was || !isCity(was.zone) || Date.now() - was.at > LINGER) return false;
    Object.assign(p, { zone: was.zone, cx: was.x, cy: was.y, cz: was.z, cyaw: was.yaw, look: was.yaw, spot: '', having: '', ride: '', cleared: false, x: 41.1, z: 20.2 });
    const f = was.y > 3 ? flatsIn(was.zone).find((q) => this.onRoofOf(q, p)) : undefined; if (f) this.viewing.set(p, f.id); // still up there, looking at a flat
    return true;
  }
  /** Nobody is out any more: to be found in bed at home. */
  gone(p: Player) { this.leaveRide(p); for (const [id, q] of this.house.state().players) if (q === p) { this.unwanted(id); this.work.giveUp(id); } Object.assign(p, { zone: '', spot: '', having: '', cleared: false }); }
}
