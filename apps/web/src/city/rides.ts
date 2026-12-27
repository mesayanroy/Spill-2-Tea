import { COACH_SECONDS, FLIGHT, GROUND, ROAD, busAt, cityPlan, coachStation, driven, flightAt, isCity, kerbBeside, newCar, onWay, ownRide, rideOf, roadRoute, type CityId, type Plan, type Trip, type Way } from '@s2t/shared/city';
import { ownAt } from './own';
import { VEHICLES, type Vehicle, type VehicleKind } from './life/vehicles';

/** A vehicle somebody of us rides in or waits for: where it is, and what one sees of the journey. */
export type Ride = Vehicle & { /** Which city lies outside the windows. */ city: CityId; /** 0 in the clear, 1 with nothing but white outside. */ cloud: number; /** 1 while the eyes are closed for a moment. */ veil: number; /** On its way, not waiting or coming. */ going: boolean; /** Metres still to go, or seconds of a flight. */ left: number; power: number;
  /** One of our own: its id. */ own?: string; /** Two wheels: no walls, and seen in the open. */ open?: boolean; /** The cabin one sees from within, when it is not that of its own kind. */ cabin?: VehicleKind };
const ways = new Map<string, Way>();
/** The streets a cab takes. Both of us and the server work out the same. */
export function wayOfTrip(t: Trip): Way { let w = ways.get(t.id); if (!w) { ways.clear(); ways.set(t.id, (w = roadRoute(cityPlan(t.city), { x: t.x0, z: t.z0 }, { x: t.x1, z: t.z1 }))); } return w; }

/** A coach leaves its station, disappears behind the hills, and comes to the other station from the edge of that city. */
const coach = new Map<string, Way>();
function coachWay(id: CityId): Way {
  let w = coach.get(id); if (w) return w;
  const plan = cityPlan(id), s = coachStation(plan)!, kerb = kerbBeside(plan, { x: s.x + Math.sin(s.yaw) * 6, z: s.z + Math.cos(s.yaw) * 6, yaw: s.yaw + Math.PI / 2 }), far = { x: s.x > 0 ? s.x - 420 : s.x + 420, z: s.z > 0 ? s.z - 260 : s.z + 260 };
  coach.set(id, (w = roadRoute(plan, kerb, far))); return w;
}
const HALF = COACH_SECONDS / 2, at = (kind: VehicleKind, colour: number, x: number, y: number, z: number, yaw: number, more: Partial<Ride> = {}): Ride => ({ kind, colour, x, y, z, yaw, pitch: 0, roll: 0, run: 0, steer: 0, braking: false, city: 'kolkata', cloud: 0, veil: 0, going: false, left: 0, power: 0, ...more });
const ease = (k: number) => { const v = Math.min(1, Math.max(0, k)); return v * v * (3 - 2 * v); };
/** From where it stands to the middle of the road, past the cars that wait at the lights. */
const AISLE = 1.55;

/** Where the vehicle of a trip is. `now` in milliseconds of the server's clock. */
export function tripRide(t: Trip, now: number): Ride {
  const s = t.at ? (now - t.at) / 1000 : -1;
  if (t.kind === 'cab' || t.kind === 'auto') {
    const w = wayOfTrip(t), kind = t.kind === 'cab' ? (cityPlan(t.city).city.taxi === 'taxi' ? 'taxi' : 'cab') : 'auto', colour = kind === 'taxi' ? 0xf2b719 : 0xf4f2ec;
    if (s <= 0) { const wait = Math.max(0, (t.comes - now) / 1000), p = onWay(w, 0), back = 1.3 * wait * wait > 8 * wait ? 8 * wait - 12.3 : 1.3 * wait * wait, d = Math.min(70, Math.max(0, back)); return at(kind, colour, p.x - Math.sin(p.yaw) * d, ROAD, p.z - Math.cos(p.yaw) * d, p.yaw, { city: t.city, run: 200 - d, braking: wait < 3 && wait > 0, left: w.length }); }
    const d = driven(w.length, s), p = onWay(w, d), aside = AISLE * ease(d / 16) * ease((w.length - d) / 16), end = w.length - d < 24;
    return at(kind, colour, p.x - Math.cos(p.yaw) * aside, ROAD, p.z + Math.sin(p.yaw) * aside, p.yaw, { city: t.city, run: 200 + d, steer: p.bend * 0.75, braking: end && d < w.length, going: true, left: w.length - d, roll: 0 });
  }
  if (t.kind === 'coach') {
    const to = isCity(t.to) ? t.to : t.city, first = s < HALF, id = first ? t.city : to, w = coachWay(id), u = first ? Math.max(0, s) : COACH_SECONDS - s, d = driven(w.length, Math.max(0, u), 13), p = onWay(w, d), yaw = first ? p.yaw : p.yaw + Math.PI, aside = AISLE * ease(d / 20);
    // Coming in, it keeps to the other lane of the same streets.
    const side = first ? -aside : 3.4, x = p.x + Math.cos(p.yaw) * side * (first ? 1 : -1), z = p.z - Math.sin(p.yaw) * side * (first ? 1 : -1);
    return at('coach', 0x2f6f63, x, ROAD, z, yaw, { city: id, run: first ? d : 900 - d, steer: p.bend * (first ? 0.6 : -0.6), braking: !first && u < 5, going: s > 0, left: Math.max(0, COACH_SECONDS - s), veil: ease(1 - (Math.abs(s - HALF) - 1.6) / 1.6) });
  }
  const to = isCity(t.to) ? t.to : t.city, u = Math.min(FLIGHT.end, Math.max(0, s)), f = flightAt(t.city, to, u);
  return at('jet', 0x1f6f78, f.x, f.y, f.z, f.yaw, { pitch: f.pitch, roll: f.roll, city: f.city, cloud: f.cloud, veil: f.veil, going: s > 0, left: Math.max(0, FLIGHT.end - s), power: f.power, run: f.ground ? u * 6 : 0 });
}
const bus = newCar();
/** A bus of the lines that run by the clock. */
export function busRide(plan: Plan, id: number, now: number): Ride | null {
  const b = busAt(plan, id, now / 1000, bus); return b && at('bus', 0xc23a2b, b.x, b.y, b.z, b.yaw, { city: plan.city.id, run: b.run, steer: b.steer, braking: b.braking, going: !b.standing, left: b.wait, id: b.id });
}
/** What somebody rides in, from what the server says of them. */
export function rideNow(ride: string, trip: Trip | null, zone: string, now: number): (Ride & { seat: number }) | null {
  const r = rideOf(ride); if (!r) return null;
  const own = ownRide(ride); if (own) { const o = ownAt(own.id, performance.now()); return o && { ...o, seat: own.seat }; }
  if (r.bus !== null) { const b = isCity(zone) ? busRide(cityPlan(zone), r.bus, now) : null; return b && { ...b, seat: r.seat }; }
  return trip && trip.id === r.id ? { ...tripRide(trip, now), seat: r.seat } : null;
}
/** Which of the seats the two of us get. */
export const SEATS: Partial<Record<VehicleKind, readonly [number, number]>> = { cab: [2, 3], taxi: [2, 3], auto: [1, 2], bus: [9, 10], coach: [9, 10], jet: [19, 20] };
/** Where somebody sits in it. From within it is the seat of the cabin that is drawn, from outside that of the vehicle itself. In our own the first of us drives. */
export const seatIn = (r: Ride, seat: number, within: boolean): readonly [number, number, number] => { if (!r.own) return seatAt(r.kind, seat); const kind = within ? r.cabin ?? r.kind : r.kind, { seats } = VEHICLES[kind], wheel = seats[0]!, side = seats[1]!; return seat ? (kind === 'bus' ? seats[9]! : side) : r.open ? wheel : kind === 'bus' ? [wheel[0], wheel[1] - 0.1, wheel[2]] : [wheel[0], side[1], wheel[2]]; };
export const seatAt = (kind: VehicleKind, seat: number): readonly [number, number, number] => VEHICLES[kind].seats[SEATS[kind]?.[seat ? 1 : 0] ?? 1]!;
export { GROUND };
