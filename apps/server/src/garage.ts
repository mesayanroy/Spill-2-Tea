import { GARAGE, GARAGE_PLACES, ROAD, SHOWN, YAW, atGarage, besideVehicle, driveAllowed, freeSlot, isModel, modelOf, ownRide, parkNear, standNear, type CityId, type ModelId, type Plan } from '@s2t/shared/city';
import type { DriveMsg } from '@s2t/shared';
import { randomUUID } from 'node:crypto';
import type { Car, Player } from './HomeRoom';
import { Refused } from './life';
import type { Outside } from './outside';

/** Metres driven that are written down at a time. */
const LUMP = 200;
type Stand = { city: CityId; x: number; z: number; yaw: number };
/** The vehicles of the two: in the garage, at the kerb, or under way with one of them at the wheel. The driver's browser steers; here it is only checked that it can be true. */
export class Garage {
  /** How many metres a driver may still make up for, and when they last moved. */
  private budget = new Map<string, { at: number; spare: number }>();
  private driven = { metres: 0, together: false };
  constructor(private out: Outside, private make: () => Car) {}
  private get cars() { return this.out.house.state().cars; }
  private get players() { return this.out.house.state().players; }

  async load() { for (const v of await this.out.house.life().means.vehicles(this.out.house.id())) if (isModel(v.model)) this.show(v.id, { model: v.model, paint: v.paint, owner: v.owner, slot: v.slot ?? -1, ...(v.place ?? { city: '', x: 0, z: 0, yaw: 0 }) }); }
  private show(id: string, v: Partial<Car>): Car { const c = this.make(); Object.assign(c, v); this.cars.set(id, c); return c; }
  /** Everybody in or on one. */
  riders = (id: string): [string, Player][] => [...this.players.entries()].filter(([, p]) => ownRide(p.ride)?.id === id);
  carOf(p: Player): { id: string; car: Car; seat: number } | null { const r = ownRide(p.ride), car = r && this.cars.get(r.id); return r && car ? { id: r.id, car, seat: r.seat } : null; }
  private standing = (city: string, but = '') => [...this.cars.entries()].filter(([id, c]) => id !== but && c.slot < 0 && c.city === city).map(([, c]) => ({ model: c.model as ModelId, x: c.x, z: c.z, yaw: c.yaw }));
  /** Something lent for a shift, near the place where that begins. */
  lend(id: string, model: ModelId, city: CityId, plan: Plan, at: { x: number; z: number; yaw: number }, to: string): string { this.show(id, { model, paint: 4, owner: to, lent: to, slot: -1, city, ...parkNear(plan, model, at, this.standing(city)) }); return id; }
  takeBack(id: string) { for (const [me, p] of this.riders(id)) this.beside(me, p, this.cars.get(id)!); this.cars.delete(id); }

  /** From a showroom: outside its door, or straight home. */
  async buy(me: string, p: Player, m: { shop: string; model: string; paint: number; away: boolean; key: string }) {
    const u = this.out.unit(p, m.shop); if ((u.kind !== 'cars' && u.kind !== 'bikes') || !isModel(m.model) || !(SHOWN[u.kind] as readonly string[]).includes(m.model)) throw new Refused('not_sold_here');
    const city = p.zone as CityId, plan = this.out.plan(p), yaw = YAW[u.front], far = modelOf(m.model).half[1] + 2.4, at: Stand | null = m.away ? { city, ...parkNear(plan, m.model, { x: u.door.x + Math.sin(yaw) * far, z: u.door.z + Math.cos(yaw) * far, yaw: yaw + Math.PI / 2 }, this.standing(city)) } : null;
    const v = await this.out.house.life().means.buyRide(this.out.house.id(), me, m.model, m.paint, at, m.key);
    if (v) this.show(v.id, { model: v.model, paint: v.paint, owner: me, slot: v.slot ?? -1, ...(v.place ?? { city: '', x: 0, z: 0, yaw: 0 }) });
    await this.out.house.tellAll();
  }

  /** Takes the wheel, or the seat beside whoever has it. A vehicle in the garage is driven out before its door first. */
  getIn(me: string, p: Player, id: string) {
    const c = this.cars.get(id), at = { x: p.cx, z: p.cz }; this.out.idle(me, p); if (!c || p.cy > 2) throw new Refused('gone');
    const model = c.model as ModelId, mates = this.riders(id), seat = mates.some(([, q]) => ownRide(q.ride)!.seat === 0) ? 1 : 0;
    if (mates.length >= modelOf(model).seats) throw new Refused('one_seat');
    if (!seat && c.lent && c.lent !== me) throw new Refused('not_yours');
    if (c.slot >= 0) {
      const s = GARAGE_PLACES[c.slot]!; if (!atGarage(at) || !besideVehicle({ model, ...s }, at, 4)) throw new Refused('too_far');
      Object.assign(c, { slot: -1, city: p.zone, ...parkNear(this.out.plan(p), model, GARAGE.out, this.standing(p.zone, id)) });
      this.keep(id, c);
    } else if (c.city !== p.zone || !besideVehicle({ model, x: c.x, z: c.z, yaw: c.yaw }, at, 4)) throw new Refused('too_far');
    Object.assign(p, { ride: `own:${id}/${seat}`, spot: '', having: '', cx: c.x, cy: ROAD, cz: c.z, cyaw: c.yaw, speed: 0, motion: 'idle' });
    if (!seat) { this.budget.set(me, { at: Date.now(), spare: 2 }); this.out.house.moved(me, p); }
  }
  /** One step at the wheel. False when it cannot be. */
  drive(me: string, p: Player, m: DriveMsg, now: number): boolean {
    const o = this.carOf(p); if (!o || o.seat) return true;
    const { car: c, id } = o, model = modelOf(c.model as ModelId), plan = this.out.plan(p), w = this.budget.get(me) ?? { at: now, spare: 2 }, far = Math.hypot(m.x - c.x, m.z - c.z);
    w.spare = Math.min(2 + model.top * 5, w.spare + (model.top * 1.15 * Math.max(0, now - w.at)) / 1000); w.at = now; this.budget.set(me, w);
    if (far > w.spare || !driveAllowed(plan, model, c, m, 5)) return false;
    w.spare -= far; const mates = this.riders(id);
    Object.assign(c, { x: m.x, z: m.z, yaw: m.yaw, speed: Math.max(-model.top, Math.min(model.top, m.speed)), steer: m.steer });
    for (const [, q] of mates) { q.cx = m.x; q.cz = m.z; q.cy = m.y > 0.6 || m.y < -0.6 ? ROAD : m.y; q.cyaw = m.yaw; q.speed = c.speed; }
    if (!c.lent || this.out.work.shiftOf(me)) this.driven.metres += far; this.driven.together ||= mates.length > 1;
    if (this.driven.metres > LUMP) this.write();
    return true;
  }
  private write() { const by = Math.round(this.driven.metres), together = this.driven.together; this.driven = { metres: 0, together: false }; if (by > 0) this.out.deed({ kind: 'drive', by, together }); }

  /** Gets out. When it was the driver, everybody does, and in front of our garage it goes in. */
  getOut(me: string, p: Player) {
    const o = this.carOf(p); if (!o) { this.out.put(me, p, { x: p.cx, y: 0, z: p.cz, yaw: p.cyaw }); return; }
    if (Math.abs(o.car.speed) > 3) throw new Refused('still_moving');
    if (o.seat) { this.beside(me, p, o.car); return; }
    this.stop(o.id);
  }
  /** It stands still, and nobody is in it any more. */
  private stop(id: string) {
    const c = this.cars.get(id); if (!c) return; c.speed = 0; c.steer = 0; const mates = this.riders(id), home = !c.lent && atGarage(c) ? this.slotFor(c.model as ModelId) : null;
    if (home !== null) Object.assign(c, { slot: home, city: '' });
    for (const [q, p] of mates) { if (home !== null) this.out.put(q, p, { ...standNear(this.out.plan(p), { x: GARAGE.inside.x + (ownRide(p.ride)?.seat ?? 0) * 1.1, z: GARAGE.inside.z }, 0), y: 0, yaw: Math.PI }); else this.beside(q, p, c); if (home !== null) this.out.house.send(q, 'in_garage', { model: c.model }); }
    this.write(); this.keep(id, c);
  }
  private slotFor = (model: ModelId) => freeSlot(model, [...this.cars.values()].filter((c) => c.slot >= 0).map((c) => c.slot));
  private keep(id: string, c: Car) { if (c.lent) return; const at = c.slot >= 0 ? { slot: c.slot } : { place: { city: c.city as CityId, x: c.x, z: c.z, yaw: c.yaw } }; this.out.house.life().means.parked(this.out.house.id(), id, at).catch((e: Error) => { console.error('where a vehicle stands was not kept:', e.message); }); }
  /** On one's feet beside it: the driver on the right, the other on the left. */
  private beside(me: string, p: Player, c: Car) { const seat = ownRide(p.ride)?.seat ?? 0, side = (modelOf(c.model as ModelId).half[0] + 0.65) * (seat ? 1 : -1), plan = this.out.plan(p); this.out.put(me, p, { ...standNear(plan, { x: c.x + Math.cos(c.yaw) * side, z: c.z - Math.sin(c.yaw) * side }, 0, c.yaw + (seat ? 1 : -1) * Math.PI / 2), y: 0, yaw: c.yaw }); }
  /** Somebody goes away for good or for now while in one. */
  abandon(p: Player) { const o = this.carOf(p); if (!o) return; if (o.seat) { p.ride = ''; return; } this.stop(o.id); }
  /** On foot beside it, for finding them again. */
  placeOf(p: Player): { x: number; y: number; z: number; yaw: number } | null { const o = this.carOf(p); if (!o) return null; const side = -(modelOf(o.car.model as ModelId).half[0] + 0.65); return { ...standNear(this.out.plan(p), { x: o.car.x + Math.cos(o.car.yaw) * side, z: o.car.z - Math.sin(o.car.yaw) * side }, 0), y: 0, yaw: o.car.yaw }; }
  /** Home into the garage, from wherever it was left. */
  tow(id: string) {
    const c = this.cars.get(id); if (!c || c.lent) throw new Refused('gone'); if (c.slot >= 0) return; if (this.riders(id).length) throw new Refused('in_use');
    const slot = this.slotFor(c.model as ModelId); if (slot === null) throw new Refused('garage_full');
    Object.assign(c, { slot, city: '', x: 0, z: 0, yaw: 0, speed: 0, steer: 0 }); this.keep(id, c);
  }
  static id = () => randomUUID();
}
