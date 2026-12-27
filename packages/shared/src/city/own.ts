import type { CityId } from './cities';
import { GARAGE, GARAGE_PLACES, inGarage } from './places';
import type { Plan, Unit } from './plan';
import { roomOf } from './rooms';
import { floorUnder } from './outside';
import { solidsNear } from './solids';
import { ROAD } from './plan';

type P = { x: number; z: number };
/** Shapes that `life/vehicles.ts` can draw. */
export type OwnShape = 'bicycle' | 'scooter' | 'motorbike' | 'cruiser' | 'hatch' | 'sedan' | 'suv' | 'van' | 'taxi' | 'cab' | 'auto' | 'bus';
export type Model = {
  name: string; line: string; shape: OwnShape; /** Coins, or 0 for what cannot be bought. */ price: number; sold: 'cars' | 'bikes' | null;
  /** Metres a second, and how quickly it gets there and stops. */ top: number; pull: number; brake: number;
  /** Metres between its axles: long ones turn wide. */ base: number; /** Half its width and length. */ half: readonly [number, number]; seats: 1 | 2; small: boolean;
};
const make = (name: string, line: string, shape: OwnShape, price: number, sold: Model['sold'], top: number, pull: number, brake: number, base: number, half: readonly [number, number], seats: 1 | 2, small: boolean): Model => ({ name, line, shape, price, sold, top, pull, brake, base, half, seats, small });
/** Everything one can drive. The first eight stand in the showrooms, the rest is lent for a job. */
export const MODELS = {
  bicycle: make('City bicycle', 'Bell, basket, and a bit of leg', 'bicycle', 90, 'bikes', 7, 2.2, 6, 1.05, [0.3, 0.92], 1, true),
  scooter: make('Scooter', 'Room for two and the shopping', 'scooter', 380, 'bikes', 15, 3.4, 8, 1.25, [0.34, 0.95], 2, true),
  motorbike: make('Street motorbike', 'Light, quick, and a little loud', 'motorbike', 850, 'bikes', 23, 5.4, 10, 1.4, [0.36, 1.05], 2, true),
  cruiser: make('Long-road cruiser', 'Low seat, round lamp, slow Sundays', 'cruiser', 1400, 'bikes', 21, 4.4, 9, 1.55, [0.4, 1.15], 2, true),
  hatch: make('Little hatchback', 'Fits every gap in the bazaar', 'hatch', 2400, 'cars', 22, 3.6, 9, 2.4, [0.86, 1.9], 2, false),
  sedan: make('Family saloon', 'Quiet, with a proper boot', 'sedan', 3800, 'cars', 27, 4.2, 10, 2.6, [0.88, 2.2], 2, false),
  suv: make('Hill car', 'High seats for hill roads', 'suv', 5600, 'cars', 26, 4, 10, 2.7, [0.94, 2.2], 2, false),
  van: make('Camper van', 'Curtains, a kettle, no plans', 'van', 4600, 'cars', 20, 2.8, 8, 2.7, [0.94, 2.3], 2, false),
  work_scooter: make('Courier scooter', 'Lent for the round', 'scooter', 0, null, 15, 3.4, 8, 1.25, [0.34, 0.95], 2, true),
  work_taxi: make('Taxi', 'Lent for the shift', 'cab', 0, null, 22, 3.8, 9, 2.6, [0.88, 2.2], 2, false),
  work_bus: make('City bus', 'Lent for the shift', 'bus', 0, null, 15, 2, 6, 5.4, [1.25, 5.2], 2, false),
} as const satisfies Record<string, Model>;
export type ModelId = keyof typeof MODELS;
export const isModel = (id: string): id is ModelId => Object.hasOwn(MODELS, id);
export const modelOf = (id: ModelId): Model => MODELS[id];
export const SHOWN = { cars: ['hatch', 'sedan', 'suv', 'van'], bikes: ['bicycle', 'scooter', 'motorbike', 'cruiser'] } as const satisfies Record<'cars' | 'bikes', readonly ModelId[]>;
/** Paints to choose from. The number is what is kept. */
export const PAINTS = [{ name: 'Tea red', hex: 0xa8322a }, { name: 'River blue', hex: 0x2f5d86 }, { name: 'Leaf green', hex: 0x3f6b4a }, { name: 'Mustard', hex: 0xd99a2b }, { name: 'Milk white', hex: 0xece6d8 }, { name: 'Night black', hex: 0x1f2226 }] as const;

/** A vehicle of the two, or one lent for a job, as everybody in the house sees it. */
export type Owned = { id: string; model: ModelId; paint: number; city: CityId; x: number; z: number; yaw: number; /** Its place in our garage, or null while it stands somewhere in a city. Our garage is the same in every city. */ slot: number | null; /** Lent to this member for a job. */ lent: string | null };
/** Which one a seat like "own:<id>/1" is in, and which seat. */
export const ownRide = (ride: string): { id: string; seat: number } | null => { if (!ride.startsWith('own:')) return null; const [id = '', seat = '0'] = ride.slice(4).split('/'); return { id, seat: Number(seat) }; };

/** Whether a stretch driven can be true: not faster than the vehicle, on the ground, and inside the city. */
export function driveAllowed(plan: Plan, m: Model, a: P, b: P, seconds: number): boolean {
  if (Math.hypot(b.x - a.x, b.z - a.z) > m.top * 1.12 * Math.min(Math.max(seconds, 0), 5) + 1.4) return false;
  const y = floorUnder(plan, b, 0, []); return y > -0.3 && y < 0.7 && Math.abs(b.x) < plan.city.half + 40 && Math.abs(b.z) < plan.city.half + 40;
}
/** Near enough to get in, measured from its side and not from its middle. */
export function besideVehicle(v: Pick<Owned, 'model' | 'x' | 'z' | 'yaw'>, p: P, reach = 2.6): boolean {
  const [w, l] = MODELS[v.model].half, dx = p.x - v.x, dz = p.z - v.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw), u = Math.max(0, Math.abs(dx * c - dz * s) - w), f = Math.max(0, Math.abs(dx * s + dz * c) - l); return Math.hypot(u, f) < reach;
}
/** Points along a vehicle, each the middle of a circle as wide as it is. Together they are its outline for walls and for other vehicles. */
export function outline(m: Model): readonly number[] { const [w, l] = m.half, n = Math.max(2, Math.ceil((l - w) / (w * 1.1)) + 1); return Array.from({ length: n }, (_, k) => -(l - w) + (2 * (l - w) * k) / (n - 1)); }
type Stands = Pick<Owned, 'model' | 'x' | 'z' | 'yaw'>;
const touches = (a: Stands, b: Stands): boolean => { const A = MODELS[a.model], B = MODELS[b.model]; return Math.hypot(a.x - b.x, a.z - b.z) < A.half[1] + B.half[1] + 0.3 && outline(A).some((p) => outline(B).some((q) => Math.hypot(a.x + Math.sin(a.yaw) * p - b.x - Math.sin(b.yaw) * q, a.z + Math.cos(a.yaw) * p - b.z - Math.cos(b.yaw) * q) < A.half[0] + B.half[0] + 0.25)); };
/** The nearest free place for a vehicle, starting with the one asked for. */
export function parkNear(plan: Plan, model: ModelId, at: P & { yaw: number }, others: readonly Stands[] = []): P & { yaw: number } {
  const m = MODELS[model], [w] = m.half, along = outline(m), list = solidsNear(plan, at, 26);
  const free = (x: number, z: number): boolean => { const v = { model, x, z, yaw: at.yaw }; return !others.some((o) => touches(v, o)) && along.every((d) => { const p = { x: x + Math.sin(at.yaw) * d, z: z + Math.cos(at.yaw) * d }, y = floorUnder(plan, p, 0, []); return y > ROAD - 0.1 && y < 0.3 && !list.some((s) => s.y0 < 1.6 && s.y1 > 0.3 && p.x > s.x0 - w - 0.1 && p.x < s.x1 + w + 0.1 && p.z > s.z0 - w - 0.1 && p.z < s.z1 + w + 0.1); }); };
  for (let d = 0; d < 18; d += 1.5) for (let k = 0, n = d ? Math.ceil(d * 2.4) + 4 : 1; k < n; k++) { const a = at.yaw + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2) / n, x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (free(x, z)) return { x, z, yaw: at.yaw }; }
  return { ...at };
}
/** How many of each the garage holds. A bike never takes the place of a car. */
export const ROOM_FOR = { cars: GARAGE_PLACES.filter((p) => !p.small).length, bikes: GARAGE_PLACES.filter((p) => p.small).length } as const;
/** A free place in the garage for this one, or null when it is full. */
export const freeSlot = (model: ModelId, taken: readonly (number | null)[]): number | null => { const k = GARAGE_PLACES.findIndex((p, i) => p.small === MODELS[model].small && !taken.includes(i)); return k < 0 ? null : k; };
/** Close enough to our garage to drive in. */
export const atGarage = (p: P): boolean => inGarage(p, 7) && p.z > GARAGE.z0;
/** What stands on the rounds of a showroom, nose to the street. */
export function shownIn(u: Unit): { model: ModelId; paint: number; x: number; z: number; yaw: number }[] {
  if (u.kind !== 'cars' && u.kind !== 'bikes') return [];
  const list = SHOWN[u.kind]; return roomOf(u).items.filter((i) => i.kind === 'podium').map((i, k) => ({ model: list[i.tone % list.length]!, paint: PAINTS[(k * 2 + (u.kind === 'cars' ? 0 : 1)) % PAINTS.length]!.hex, x: i.x, z: i.z, yaw: i.yaw + 0.35 * (k % 2 ? -1 : 1) }));
}
