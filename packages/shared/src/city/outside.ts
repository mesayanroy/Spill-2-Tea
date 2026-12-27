import { cityPlan, isGhat, type Plan, type Unit } from './plan';
import type { CityId } from './cities';
import { isCity } from './cities';
import { FRONT_DOOR, ROOF, airportOf, coachStation, flatById, onRoof, roofStairs, type Flat } from './places';
import { PLACES, type PlaceKind } from './kinds';
import { roomOf, type Service, type Spot } from './rooms';
import { ROAD, YAW, nearestLine, depth, frontWidth, type Rect } from './plan';
import { guestOn } from './people';
import type { ItemKind } from '../content/items';

type P = { x: number; z: number };
/** How near one has to be, in metres, to do something with it. The server holds everybody to it, with a step of patience. */
export const NEAR = { home: 4.5, shop: 5, desk: 9, cab: 13, bus: 11, lift: 5, seat: 3.2, treat: 16 } as const;
const gap = (r: Rect, p: P) => Math.hypot(Math.max(r.x0 - p.x, 0, p.x - r.x1), Math.max(r.z0 - p.z, 0, p.z - r.z1));
export const nearUnit = (u: Unit, p: P): boolean => gap(u.room, p) < NEAR.shop;
/** The shops and other places around somebody, the closest first. */
export function unitsNear(plan: Plan, p: P, within: number = NEAR.shop): Unit[] {
  const [i, j] = plan.at(p.x, p.z), out: { u: Unit; d: number }[] = [];
  for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) if (plan.has(a, b)) for (const o of plan.block(a, b).buildings) for (const u of o.units) { const d = gap(u.room, p); if (d < within) out.push({ u, d }); }
  return out.sort((a, b) => a.d - b.d).map((q) => q.u);
}
/** The room somebody stands in, or in whose doorway. */
export const unitAt = (plan: Plan, p: P): Unit | null => unitsNear(plan, p, 0.35)[0] ?? null;
export const nearKind = (plan: Plan, p: P, kind: PlaceKind, within: number = NEAR.shop): Unit | null => unitsNear(plan, p, within).find((u) => u.kind === kind) ?? null;
/** What can be bought there. A mall has everything. */
export const goodsOf = (kind: PlaceKind): readonly ItemKind[] => (kind === 'mall' ? ['clothes', 'shoes', 'jewellery', 'watch', 'electronics', 'furniture', 'art', 'kitchen', 'big', 'treat', 'flowers', 'pet'] : (PLACES[kind] as { sells?: readonly ItemKind[] }).sells ?? []);

/** Where one is served: the free place nearest to the other of the two, if they are there already, or else nearest to oneself. */
export function seatFor(unit: Unit, service: Pick<Service, 'how'>, me: P, taken: { spot: string; at: P } | null, now: number, hour: number): Spot & { spot: string } {
  const room = roomOf(unit), free = room.seats.filter((s, i) => s.pose === service.how && guestOn(unit.id, unit.kind, i, s.pose, now, hour) === null && taken?.spot !== `${unit.id}#${s.id}` && !(taken && Math.hypot(s.at[0] - taken.at.x, s.at[2] - taken.at.z) < 0.4)), by = taken?.spot.startsWith(`${unit.id}#`) ? taken.at : me;
  const s = [...free].sort((a, b) => Math.hypot(a.at[0] - by.x, a.at[2] - by.z) - Math.hypot(b.at[0] - by.x, b.at[2] - by.z))[0] ?? { id: taken?.spot === `${unit.id}#till` ? 'till2' : 'till', pose: 'stand' as const, at: [room.till.x + (taken?.spot === `${unit.id}#till` ? 0.7 : 0), 0, room.till.z] as const, yaw: YAW[unit.front] + Math.PI };
  return { ...s, spot: `${unit.id}#${s.id}` };
}

/** Where things are in a flat, in its own frame: x to the right as one looks out over the terrace, z out of its glass front, y from its floor. */
export type FlatSpots = { sofa: readonly P[]; bed: readonly (P & { y: number })[]; chairs: readonly P[]; lift: P; walls: Rect[] };
export const WALL = 0.18;
export function flatSpots(f: Flat): FlatSpots {
  const W = frontWidth(f.home, f.front), D = depth(f.home, f.front), X = W / 2, g = Math.min(3.2, W * 0.42);
  return {
    sofa: [{ x: -X + 0.66, z: -1.72 }, { x: -X + 0.66, z: -2.58 }], bed: [{ x: X - 1.77, z: -D + 1.35, y: 0.56 }, { x: X - 0.93, z: -D + 1.35, y: 0.56 }], chairs: [{ x: X * 0.3 - 0.6, z: 1.77 }, { x: X * 0.3 + 0.6, z: 1.77 }], lift: { x: -X + 1.0, z: 1.1 },
    walls: [{ x0: -X, z0: -D, x1: X, z1: -D + WALL }, { x0: -X, z0: -D, x1: -X + WALL, z1: 0 }, { x0: X - WALL, z0: -D, x1: X, z1: 0 }, { x0: -X, z0: -0.14, x1: -g / 2, z1: 0 }, { x0: g / 2, z0: -0.14, x1: X, z1: 0 }, { x0: X - 2.25, z0: -D + WALL, x1: X - 0.45, z1: -D + 2.28 }, { x0: -X + WALL, z0: -3.12, x1: -X + 1.0, z1: -1.18 }, { x0: -X + WALL, z0: -D + WALL, x1: Math.min(-X + 3.2, 0), z1: -D + 0.8 }, { x0: -X + 1.6, z0: -2.45, x1: -X + 2.3, z1: -1.85 }, { x0: -X - 0.02, z0: 0.45, x1: -X + 0.06, z1: 1.75 }],
  };
}
/** From the frame of a flat to the map. */
export function onFlat(f: Flat, q: P, yaw = 0): P & { yaw: number } {
  const a = YAW[f.front], c = Math.cos(a), s = Math.sin(a), D = depth(f.home, f.front), cx = (f.home.x0 + f.home.x1) / 2 + s * (D / 2), cz = (f.home.z0 + f.home.z1) / 2 + c * (D / 2);
  return { x: cx + q.x * c + q.z * s, z: cz - q.x * s + q.z * c, yaw: a + yaw };
}

/** The rope bridge: its towers stand `inset` metres inside the banks, and stairs go down beside them to a landing on the bank, along growing z. */
export const ROPE = { inset: 11, wide: 1.9, high: 11, arch: 1.4, /** The stairs, from the towers outwards. */ from: 1.5, to: 4.3, run: 24, steps: 60, landing: 5 } as const;
/** Har Ki Pauri: an island in the stream with the clock tower and two temples, and two footbridges to it from the steps. Measured from the bank, the water to the west. */
export const PAURI = { island: { x0: -46, x1: -21, half: 29 }, bridge: { at: [-15, 15], half: 1.7, from: 0.6, to: -21.4, arch: 1.1 }, clock: { x: -29, z: 0, r: 2.6 }, temples: [{ x: -36, z: -18, half: 4.2 }, { x: -36, z: 18, half: 4.2 }] } as const;
/** Height of its bridges and its island, or null beside them. */
export function pauri(x: number, z: number): number | null {
  const { island: i, bridge: b } = PAURI;
  if (x < b.from && x > b.to && b.at.some((q) => Math.abs(z - q) < b.half)) return b.arch * Math.sin((Math.PI * (b.from - x)) / (b.from - b.to));
  return x > i.x0 && x < i.x1 && Math.abs(z) < i.half ? 0 : null;
}
/** Height of the ground, a floor or a roof under somebody who was `y` high a moment ago. */
export function floorUnder(plan: Plan, p: P, y: number, flats: readonly Flat[]): number {
  { const s = roofStairs(p.x, p.z); if (s !== null && Math.abs(s - y) < 0.9) return s; if (y > ROOF.y - 0.9 && onRoof(p.x, p.z, 0.35)) return ROOF.y; }
  if (y > 4) for (const f of flats) if (Math.abs(f.y - y) < 1.2 && gap(f.roof, p) < 0.5) return f.y;
  for (const m of plan.marks) {
    const x = p.x - m.x, z = p.z - m.z;
    if (m.kind === 'holy_ghat') { const h = pauri(x, z); if (h !== null && Math.abs(h - y) < 1.2) return h; }
    if (isGhat(m.kind)) { if (x < -1.2 && x > -12.6 && Math.abs(z) < m.r) return -0.02 - Math.floor((-x - 1.2) / 1.25) * 0.24; }
    else if (m.kind === 'forest_institute') { if (Math.abs(x) < 57 && Math.abs(z) < 17) return 0.45; }
    else if (m.kind === 'four_towers') { if (Math.abs(x) < 13 && Math.abs(z) < 13) return 0.6; }
    else if (m.kind === 'rope_bridge' && z > -2.2 && z < ROPE.wide + ROPE.run) { const t = m.r - ROPE.inset, a = Math.abs(x), h = z < ROPE.wide ? (a < t ? ROPE.high + ROPE.arch * (1 - (a / t) ** 2) : a < t + ROPE.to ? ROPE.high : -99) : a > t + ROPE.from && a < t + ROPE.to ? (ROPE.high * Math.ceil((1 - (z - ROPE.wide) / ROPE.run) * ROPE.steps)) / ROPE.steps : -99; if (Math.abs(h - y) < 1.2) return h; }
  }
  return streetHeight(plan, p);
}
/** The carriageway lies a kerb lower than the pavements. */
export function streetHeight(plan: Plan, p: P): number {
  const a = plan.xs[nearestLine(plan.xs, p.x)]!, b = plan.zs[nearestLine(plan.zs, p.z)]!, i = plan.xs.indexOf(a), j = plan.zs.indexOf(b), [ci, cj] = plan.at(p.x, p.z);
  const dx = Math.abs(p.x - a.at) - a.half, dz = Math.abs(p.z - b.at) - b.half, onX = dx < 0 && !!plan.segment(0, i, cj), onZ = dz < 0 && !!plan.segment(1, j, ci), edge = Math.max(onX ? -dx : 0, onZ ? -dz : 0);
  return edge <= 0 ? 0 : ROAD * Math.min(1, edge / 0.22);
}

/** Places of the server's own: whether somebody may do this here. */
export const atDoor = (p: P): boolean => Math.hypot(p.x - FRONT_DOOR.x, p.z - FRONT_DOOR.z) < NEAR.home;
export const atCounter = (city: CityId, what: 'tickets' | 'security' | 'gate', p: P): boolean => { const a = airportOf(city); return !!a && Math.hypot(p.x - a[what].x, p.z - a[what].z) < NEAR.desk; };
export const atStation = (city: CityId, p: P): boolean => { const s = coachStation(cityPlan(city)); return !!s && Math.hypot(p.x - s.x, p.z - s.z) < NEAR.desk * 1.6; };
export const flatDoor = (f: Flat, p: P): boolean => Math.hypot(p.x - f.door.x, p.z - f.door.z) < NEAR.lift + 4;
export const flatIn = (id: string, city: string): Flat | null => { const f = flatById(id); return f && isCity(city) && f.city === city ? f : null; };
/** Presents of coins at the bank come in three sizes. */
export const PRESENTS = { small: 20, medium: 50, large: 120 } as const;
export type Present = keyof typeof PRESENTS;
export const POSTCARD = 6;
/** How long a walk over the pavement may take at most, in metres a second. */
export const TOP_SPEED = 5.2;
/** Whether a step in the city can be true: not faster than one can run, and with the feet on something. */
export function roamAllowed(plan: Plan, a: P & { y: number }, b: P & { y: number }, seconds: number, flats: readonly Flat[]): boolean {
  if (Math.hypot(b.x - a.x, b.z - a.z) > TOP_SPEED * Math.min(Math.max(seconds, 0), 5) + 0.8) return false;
  const floor = floorUnder(plan, b, a.y, flats); return b.y > floor - 0.9 && b.y < floor + 1.4 && Math.abs(b.x) < plan.city.half + 60 && Math.abs(b.z) < plan.city.half + 60;
}
