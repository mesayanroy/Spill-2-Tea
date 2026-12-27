import { AIRPORTS, CITIES, type CityId } from './cities';
import { airportOf, type Airport } from './places';
import { onWay, rounded, type Way } from './routes';
import type { NeedsChange } from '../life/health';

export type TripKind = 'cab' | 'auto' | 'coach' | 'flight';
/** A journey of one or both. Where everybody is follows from it and the server's clock. */
export type Trip = {
  id: string; kind: TripKind; city: CityId; to: CityId; /** Who called for it and pays. */ by: string; name: string; fare: number;
  /** Cab and auto: from where to where. */ x0: number; z0: number; x1: number; z1: number;
  /** When it is there to get into, when it sets off (0 while nobody has got in), and how long it is on the way, all in milliseconds. */ comes: number; at: number; ms: number;
  /** Whoever of the two flies the plane, when one does. */ pilot?: string;
};
/** "trip/seat" as a player carries it, or "bus:number/seat" for a city bus, which nobody has to call. */
export const rideOf = (ride: string): { id: string; seat: number; bus: number | null } | null => { if (!ride) return null; const [id = '', seat = '0'] = ride.split('/'); return { id, seat: Number(seat), bus: id.startsWith('bus:') ? Number(id.slice(4)) : null }; };

export const FARE = { cab: { start: 12, km: 7 }, auto: { start: 8, km: 5 }, bus: 4, coach: 24 } as const;
export const cabFare = (kind: 'cab' | 'auto', metres: number): number => Math.round(FARE[kind].start + (FARE[kind].km * metres) / 1000);
/** Seconds until something called for is there, how long it then waits for the other of the two to get in, and how long for anybody at all. */
export const WAIT = { comes: 7, together: 14, alone: 2.5, nobody: 90, gate: 45 } as const;
export const COACH_SECONDS = 42;
const PRICE: Record<string, number> = { 'dehradun|kolkata': 190, 'bengaluru|kolkata': 180, 'hyderabad|kolkata': 160, 'bengaluru|dehradun': 210, 'dehradun|hyderabad': 180, 'bengaluru|hyderabad': 90 };
export const flightPrice = (a: CityId, b: CityId): number | null => PRICE[[a, b].sort().join('|')] ?? null;
export const flightNumber = (a: CityId, b: CityId): string => `CA ${100 + AIRPORTS.indexOf(a) * 40 + AIRPORTS.indexOf(b) * 7 + 3}`;
export const flightsFrom = (id: CityId): CityId[] => (CITIES[id].airport ? AIRPORTS.filter((a) => a !== id) : []);
/** Coaches run between the cities of one state. */
export const coachesFrom = (id: CityId): CityId[] => (Object.keys(CITIES) as CityId[]).filter((c) => c !== id && CITIES[c].state === CITIES[id].state);
/** Being on the way makes a little tired, seeing something new a little happier. */
export const JOURNEY: Record<TripKind, NeedsChange> = { cab: {}, auto: { mood: 1 }, coach: { energy: -4, mood: 3 }, flight: { energy: -5, mood: 5 } };

/** The flight, in seconds from the doors closing. The first half is flown over the one city, the second over the other. */
export const FLIGHT = { push: 5, taxi: 13, line: 32, roll: 35, lift: 49, cloud: 66, swap: 74, out: 82, touch: 106, slow: 118, gate: 134, end: 138 } as const;
export type PlanePose = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; /** Engine power, 0 to 1. */ power: number; ground: boolean };
type Key = readonly [t: number, x: number, y: number, z: number];
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, clamp01 = (v: number) => Math.min(1, Math.max(0, v)), ease = (k: number) => k * k * (3 - 2 * k);
/** A smooth curve through points in time. */
function curve(keys: readonly Key[], t: number): [number, number, number] {
  let k = 0; while (k < keys.length - 2 && keys[k + 1]![0] <= t) k++;
  const a = keys[Math.max(0, k - 1)]!, b = keys[k]!, c = keys[k + 1]!, d = keys[Math.min(keys.length - 1, k + 2)]!, h = c[0] - b[0], u = clamp01((t - b[0]) / h), u2 = u * u, u3 = u2 * u;
  return [1, 2, 3].map((n) => { const m0 = ((c[n]! - a[n]!) / Math.max(0.01, c[0] - a[0])) * h, m1 = ((d[n]! - b[n]!) / Math.max(0.01, d[0] - b[0])) * h; return (2 * u3 - 3 * u2 + 1) * b[n]! + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[n]! + (u3 - u2) * m1; }) as [number, number, number];
}
/** Height of the aeroplane's own origin above the ground while it stands on its wheels. */
export const GROUND = -0.14;
/** Leaving: pushed back, along the taxiway to the west end, and off to the east, then up in a wide left turn over the city. */
function leaving(a: Airport, t: number): PlanePose {
  const r = (a.runway.z0 + a.runway.z1) / 2, w = a.runway.x0 + 70, s = a.stand, T = FLIGHT;
  if (t < T.taxi) { // backwards onto the taxiway, the nose turning west
    const k = ease(clamp01((t - T.push) / (T.taxi - T.push))), far = s.z - a.taxiway, yaw = lerp(0, -Math.PI / 2, ease(clamp01((k - 0.45) / 0.55)));
    return { x: s.x + 14 * ease(clamp01((k - 0.45) / 0.55)), y: GROUND, z: s.z - far * k, yaw, pitch: 0, roll: 0, power: 0.15 * k, ground: true };
  }
  if (t < T.line) { // along the taxiway and round onto the runway: long taxiways are flown over in the fade
    const k = clamp01((t - T.taxi) / (T.line - T.taxi)), from = s.x + 14, turn = w + 60, run = Math.max(60, from - turn), arc = Math.abs(a.taxiway - r) / 2, total = run + Math.PI * arc, d = total * ease(k);
    if (d < run) return { x: from - d, y: GROUND, z: a.taxiway, yaw: -Math.PI / 2, pitch: 0, roll: 0, power: 0.25, ground: true };
    const q = (d - run) / arc; // half a circle to the north: from heading west to heading east
    return { x: turn - Math.sin(q) * arc, y: GROUND, z: a.taxiway - arc + Math.cos(q) * arc, yaw: -Math.PI / 2 - q, pitch: 0, roll: 0, power: 0.25, ground: true };
  }
  const x0 = w + 60;
  if (t < T.lift) { const u = Math.max(0, t - T.roll), acc = 9.6, d = 0.5 * acc * u * u; return { x: x0 + d, y: GROUND, z: r, yaw: -Math.PI * 1.5, pitch: 0.13 * ease(clamp01((t - T.lift + 2.4) / 2.4)), roll: 0, power: t < T.roll ? 0.4 : 1, ground: true }; }
  const u0 = T.lift - T.roll, d0 = 0.5 * 9.6 * u0 * u0, v = 9.6 * u0, bx = x0 + d0, keys: Key[] = [[T.lift - 1, bx - v, GROUND, r], [T.lift, bx, GROUND, r], [T.lift + 4, bx + v * 4, 62, r + 4], [T.lift + 9, bx + v * 8.4, 230, r + 190], [T.lift + 14, bx + v * 10, 470, r + 780], [T.cloud, bx + v * 9.4, 690, r + 1180], [T.swap + 2, bx + v * 5, 1250, r + 2100]];
  return flown(keys, t, 1);
}
/** Arriving: out of the clouds from the south-west, a turn onto the runway from the west, and in to the gate. */
function arriving(a: Airport, t: number): PlanePose {
  const r = (a.runway.z0 + a.runway.z1) / 2, T = FLIGHT, down = a.runway.x0 + 230, v = 105;
  if (t < T.touch) { const keys: Key[] = [[T.swap - 2, down - 4200, 1250, r + 2700], [T.swap + 4, down - 4100, 980, r + 2000], [T.out, down - 3700, 720, r + 1250], [T.out + 8, down - 2650, 380, r + 260], [T.out + 14, down - 1500, 165, r + 12], [T.touch - 3, down - v * 3, 24, r], [T.touch, down, GROUND, r], [T.touch + 1, down + v, GROUND, r]]; const p = flown(keys, t, 0.45); return { ...p, pitch: p.pitch + 0.06 * clamp01((t - T.touch + 5) / 3) }; }
  if (t < T.slow) { const u = t - T.touch, h = T.slow - T.touch, d = v * u - (0.5 * v * u * u) / h; return { x: down + d, y: GROUND, z: r, yaw: Math.PI / 2, pitch: 0.06 * (1 - ease(clamp01(u / 2))), roll: 0, power: u < 5 ? 0.7 : 0.2, ground: true }; }
  // Off the runway to the south, along the taxiway to the stand, and nose in.
  const w = taxiIn(a), k = ease(clamp01((t - T.slow) / (T.gate - T.slow))), p = onWay(w, w.length * k);
  return { x: p.x, y: GROUND, z: p.z, yaw: p.yaw, pitch: 0, roll: 0, power: 0.2 * (1 - k), ground: true };
}
const ways = new WeakMap<Airport, Way>();
/** The last piece to the stand. The long way from the runway is passed over in a blink, see `veil`. */
function taxiIn(a: Airport): Way {
  let w = ways.get(a);
  if (!w) ways.set(a, (w = rounded([{ x: a.stand.x + 120, z: a.taxiway }, { x: a.stand.x, z: a.taxiway }, a.stand], 38, 2)));
  return w;
}
function flown(keys: readonly Key[], t: number, power: number): PlanePose {
  const a = curve(keys, t - 0.15), b = curve(keys, t + 0.15), c = curve(keys, t + 1.1), here = curve(keys, t), yaw = Math.atan2(b[0] - a[0], b[2] - a[2]), later = Math.atan2(c[0] - b[0], c[2] - b[2]), flat = Math.hypot(b[0] - a[0], b[2] - a[2]), bend = Math.atan2(Math.sin(later - yaw), Math.cos(later - yaw));
  return { x: here[0], y: Math.max(GROUND, here[1]), z: here[2], yaw, pitch: Math.min(0.24, Math.max(-0.1, Math.atan2(b[1] - a[1], flat))) + (power > 0.6 ? 0.03 : 0.02), roll: Math.min(0.42, Math.max(-0.42, bend * 1.5)), power, ground: false };
}
/** The plane of a trip after `t` seconds, and over which of the two cities that is. */
export function flightAt(from: CityId, to: CityId, t: number): PlanePose & { city: CityId; /** 0 in the clear, 1 with nothing but cloud in the window. */ cloud: number; /** 1 while the eyes are closed for a moment, on the long way from the runway. */ veil: number } {
  const first = t < FLIGHT.swap, a = airportOf(first ? from : to)!, p = first ? leaving(a, t) : arriving(a, t);
  return { ...p, city: first ? from : to, cloud: ease(clamp01((t - FLIGHT.cloud) / 4)) * (1 - ease(clamp01((t - FLIGHT.out + 4) / 5))), veil: clamp01(1.8 - 1.6 * Math.abs(t - FLIGHT.slow)) };
}
/** Planes that come and go by themselves, as anybody in the city can see. One leaves or lands every two and a half minutes. */
export function planeInSky(id: CityId, now: number): PlanePose | null {
  const a = airportOf(id); if (!a) return null;
  const n = Math.floor(now / 150), t = now - n * 150;
  if (n % 2) { const s = t + FLIGHT.taxi; return s < FLIGHT.swap + 1.5 ? leaving(a, s) : null; }
  const s = t + FLIGHT.swap; return s < FLIGHT.slow ? arriving(a, s) : null;
}
