import { CITIES, isCity, type CityId } from './cities';
import { GATE, SHOP_H, YAW, cityPlan, depth, frontWidth, onLot, type Building, type Front, type Plan, type Rect } from './plan';
import { dice, pick } from './rand';
import { gateOf } from './street';

type P = { x: number; z: number };
/** The roof of our own house: a terrace over the east rooms, and the stairs that lead up to it from the garden. */
export const ROOF = {
  y: 3.5, /** Where one can stand. */ decks: [{ x0: 31.5, z0: 4.25, x1: 39.2, z1: 21.25 }, { x0: 39.2, z0: 13.95, x1: 43.75, z1: 21.25 }, { x0: 43.75, z0: 14.2, x1: 44.3, z1: 15.4 }] as readonly Rect[],
  /** The kitchen's skylight comes up through the deck. */ lantern: { x0: 33.85, z0: 13.15, x1: 36.75, z1: 15.25 } as Rect,
  stairs: { x0: 44.3, x1: 45.5, z0: 14.2, z1: 21.2 } as Rect, /** The flight rises from its south end to here, then it is a landing. */ top: 15.4,
  rail: 1.05,
} as const;
/** Height of the stairs to the roof under a point, or null beside them. */
export function roofStairs(x: number, z: number): number | null { const s = ROOF.stairs; return x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1 ? null : z <= ROOF.top ? ROOF.y : (ROOF.y * (s.z1 - z)) / (s.z1 - ROOF.top); }
export const onRoof = (x: number, z: number, by = 0): boolean => ROOF.decks.some((d) => x > d.x0 - by && x < d.x1 + by && z > d.z0 - by && z < d.z1 + by);
/** Where one stands after coming out of the gate, and where the front door is. */
export const OUTSIDE_GATE = { x: GATE.x, z: 27, yaw: 0 } as const, FRONT_DOOR = { x: 41, z: 21.5 } as const;

/** Our garage, east of the garden wall: its walls, the way out to the street, and where a vehicle stands in it. */
export const GARAGE = { x0: 48.3, z0: 1.2, x1: 57.9, z1: 24.9, door: { x0: 49.3, x1: 56.9 }, high: 3.6, /** Where one stands inside, coming from the house. */ inside: { x: 53.1, z: 21.6 }, /** Where a vehicle waits after it has been taken out, nose to the street. */ out: { x: 53.1, z: 25.6, yaw: 0 } } as const;
export const GARAGE_PLACES: readonly (P & { yaw: number; /** For two wheels only. */ small: boolean })[] = [
  ...[4.6, 10.2].flatMap((z) => [50.1, 53.1, 56.1].map((x) => ({ x, z, yaw: 0, small: false }))), ...[49.2, 50.3, 51.4, 52.5].map((x) => ({ x, z: 15.2, yaw: 0, small: true })),
];
export const inGarage = (p: P, by = 0): boolean => p.x > GARAGE.x0 - by && p.x < GARAGE.x1 + by && p.z > GARAGE.z0 - by && p.z < GARAGE.z1 + by;

/** A flat for sale: the top of a house of flats, with the terrace around it. */
export type Flat = { id: string; city: CityId; name: string; kind: 'Studio' | 'Two rooms' | 'Three rooms' | 'Penthouse'; price: number; floor: number; /** Entrance in the street. */ door: P & { yaw: number }; /** The roof it stands on, the flat itself, and how high that is. */ roof: Rect; home: Rect; y: number; /** How far the terrace reaches in front of it. */ deck: number; front: Front; /** Coins a day, when its owner lets it. */ rent: number | null; /** In the row next to our own house. Its owner wants to be asked first. */ beside: boolean };
const flats = new Map<CityId, Flat[]>();
const SIZE = { Studio: [6.4, 5.4], 'Two rooms': [8.4, 6.4], 'Three rooms': [10.4, 7.4], Penthouse: [12.8, 8.6] } as const;
/** The part of a building that is highest and still big enough to live on. */
export const roofOf = (b: Building) => b.parts.filter((p) => p.shape === 'box' && p.style !== 'plain' && !p.filler).sort((p, q) => q.y1 - p.y1)[0];
/** Ten homes in each city, from a studio to a penthouse, and two beside our own. The same list for everybody. */
export function flatsIn(id: CityId): Flat[] {
  const hit = flats.get(id);
  if (hit) return hit;
  const plan = cityPlan(id), { seed, core } = CITIES[id], found: { b: Building; d: number }[] = [];
  for (let i = 0; i < plan.xs.length - 1; i++) for (let j = 0; j < plan.zs.length - 1; j++) {
    const x = (plan.xs[i]!.at + plan.xs[i + 1]!.at) / 2, z = (plan.zs[j]!.at + plan.zs[j + 1]!.at) / 2, d = Math.min(Math.hypot(x, z), Math.hypot(x - core.x, z - core.z) + 150);
    if (d > 760) continue;
    for (const b of plan.block(i, j).buildings) { const r = roofOf(b); if (b.kind === 'flats' && b.walled && r && frontWidth(r, b.front) > 10 && depth(r, b.front) > 11) found.push({ b, d: d + 500 * dice(seed, i, j, 21) }); }
  }
  const kinds = ['Studio', 'Two rooms', 'Studio', 'Three rooms', 'Two rooms', 'Penthouse', 'Two rooms', 'Three rooms', 'Studio', 'Penthouse'] as const, base = { Studio: 900, 'Two rooms': 1800, 'Three rooms': 3200, Penthouse: 6500 };
  // Two more are in the row beside our own house.
  const next = plan.block(plan.centre.i, plan.centre.j).buildings.filter((b) => { const r = roofOf(b); return b.kind === 'row' && b.front === 1 && r && frontWidth(r, 1) > 10 && depth(r, 1) > 11 && r.y1 > 5; }).sort((a, b) => Math.abs((a.lot.z0 + a.lot.z1) / 2 - 12) - Math.abs((b.lot.z0 + b.lot.z1) / 2 - 12)).slice(0, 2);
  const list = [...found.sort((a, b) => a.d - b.d).slice(0, kinds.length).map(({ b }) => b), ...next].map((b, n): Flat => {
    const beside = n >= kinds.length, wish = beside ? (n % 2 ? 'Studio' : 'Two rooms') : kinds[n]!;
    const r = roofOf(b)!, W = frontWidth(r, b.front), D = depth(r, b.front), s = b.lot, kind = W > 13 || !['Three rooms', 'Penthouse'].includes(wish) ? wish : 'Two rooms', [w, d] = SIZE[kind], wide = Math.min(w, W - 2.4), u = (W - wide) / 2;
    // The flat looks over the street, with its terrace before it. Behind it the stairs of the house come up.
    const head = b.parts.find((q) => q.style === 'plain' && q.y0 >= r.y1 - 0.2), room = head ? { 0: r.z1 - head.z1, 1: r.x1 - head.x1, 2: head.z0 - r.z0, 3: head.x0 - r.x0 }[b.front] - 0.25 : D - 0.8, deep = Math.min(d, room - 3.3), ahead = Math.min(4.6, room - deep);
    const u0 = beside ? 0.75 : gateOf(b).u, at = onLot(s, b.front, u0, 0, u0, 0), mid = { x: at.x0, z: at.z0 };
    const price = Math.round((base[kind] * (0.9 + 0.35 * dice(seed, n, 22)) * (core.r > 500 ? 1.15 : 0.85)) / 50) * 50;
    return { id: `flat:${b.id}`, city: id, name: beside ? `The ${n % 2 ? 'Lantern' : 'Neem Tree'} House, next door` : `${pick(['Sunrise', 'Rain Tree', 'Two Lamps', 'Terrace', 'Swallow', 'River Wind', 'Paper Moon', 'Clay Pot', 'Blue Hour', 'Long Table'], ((n * 7 + seed) % 10) / 10)} House`, kind, price, rent: beside || dice(seed, n, 23) < 0.6 ? Math.max(20, Math.round(price * 0.02 / 5) * 5) : null, beside, floor: b.floors, door: { ...mid, yaw: YAW[b.front] }, roof: { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 }, home: onLot(r, b.front, u, ahead, u + wide, ahead + deep), y: r.y1, front: b.front, deck: ahead - 0.3 };
  });
  flats.set(id, list);
  return list;
}
export function flatById(id: string): Flat | undefined { const city = id.split(':')[1] ?? ''; return isCity(city) ? flatsIn(city).find((f) => f.id === id) : undefined; }

/** The airport, seen from the middle of its south edge, where the street passes: x to the east, z to the south. */
export type Airport = { x: number; z: number; terminal: Rect; runway: Rect; taxiway: number; /** The parked plane one boards: where, and which way it looks. */ stand: P & { yaw: number }; doors: P; tickets: P; security: P; lounge: P; gate: P; arrivals: P; west: number; east: number };
export const TERMINAL = { half: 62, depth: 46, ahead: 26, height: 11 } as const;
const ports = new Map<CityId, Airport | null>();
export function airportOf(id: CityId): Airport | null {
  if (ports.has(id)) return ports.get(id)!;
  const a = cityPlan(id).areas.find((q) => q.kind === 'airport');
  if (!a) { ports.set(id, null); return null; }
  const x = Math.min(a.x1 - 700, a.x0 + 420), z = a.z1, T = TERMINAL, north = z - T.ahead - T.depth;
  const o: Airport = {
    x, z, terminal: { x0: x - T.half, x1: x + T.half, z0: north, z1: z - T.ahead }, runway: { x0: a.x0 + 60, x1: a.x1 - 60, z0: z - 478, z1: z - 433 }, taxiway: z - 310, stand: { x: x - 30, z: north - 33, yaw: 0 },
    doors: { x, z: z - T.ahead }, tickets: { x: x - 36, z: z - T.ahead - 9 }, security: { x: x - 8, z: z - T.ahead - 22 }, lounge: { x: x - 20, z: north + 13 }, gate: { x: x - 27, z: north + 3 }, arrivals: { x: x + 44, z: z - T.ahead - 10 }, west: a.x0, east: a.x1,
  };
  ports.set(id, o);
  return o;
}

/** Where a stop for cabs, coaches or buses is. */
export const cabStand = (_: CityId): P => ({ x: 34, z: 27 });
/** The station for coaches to the other cities of the state. */
export function coachStation(p: Plan): (P & { yaw: number }) | null { const u = p.campusFor('station'); return u && { ...u.door, yaw: YAW[u.front] }; }
/** Where somebody stands who has just come to a city, by whatever way. */
export function arrivalAt(id: CityId, by: 'flight' | 'coach' | 'foot'): P & { yaw: number } {
  const a = by === 'flight' ? airportOf(id) : null;
  if (a) return { ...a.arrivals, yaw: 0 };
  const s = by === 'coach' ? coachStation(cityPlan(id)) : null;
  return s ? { x: s.x + Math.sin(s.yaw) * 1.2, z: s.z + Math.cos(s.yaw) * 1.2, yaw: s.yaw } : { ...OUTSIDE_GATE };
}
/** Height of a shop's floor is the pavement's. How far up a room goes. */
export const ROOM_TOP = SHOP_H - 0.35;
