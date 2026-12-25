/** The house clock, the light that follows it, and the weather. The same sums on the server and in both browsers. */
export type Tod = 'dawn' | 'day' | 'golden' | 'night';
type Vec = readonly [number, number, number];

/** Through the day in hours of the house clock. Between two entries the light glides from one to the next.
    `dir` points from the house to the sun, or to the moon at night. x is east, y up, z south. */
const DAY: readonly { hour: number; tod: Tod; dir: Vec }[] = [
  { hour: 0, tod: 'night', dir: [-0.4, 0.8, -0.45] },
  { hour: 4.75, tod: 'night', dir: [-0.6, 0.6, -0.5] },
  { hour: 6, tod: 'dawn', dir: [0.9, 0.24, 0.3] },
  { hour: 7.5, tod: 'dawn', dir: [0.82, 0.42, 0.36] },
  { hour: 9.5, tod: 'day', dir: [0.6, 0.68, 0.4] },
  { hour: 15.5, tod: 'day', dir: [-0.5, 0.74, 0.42] },
  { hour: 17, tod: 'golden', dir: [-0.84, 0.36, 0.42] },
  { hour: 18.25, tod: 'golden', dir: [-0.9, 0.2, 0.36] },
  { hour: 19.5, tod: 'night', dir: [0.5, 0.6, -0.4] },
  { hour: 24, tod: 'night', dir: [-0.4, 0.8, -0.45] },
];
export type SkyNow = { from: Tod; to: Tod; k: number; dir: [number, number, number] };

/** Which two skies an hour lies between, and how far along it is. */
export function skyAt(hour: number): SkyNow {
  const h = ((hour % 24) + 24) % 24, i = DAY.findIndex((d) => d.hour > h), a = DAY[i - 1]!, b = DAY[i]!;
  const t = (h - a.hour) / (b.hour - a.hour), k = a.tod === b.tod ? 0 : t * t * (3 - 2 * t);
  const d = [0, 1, 2].map((n) => a.dir[n]! + (b.dir[n]! - a.dir[n]!) * t), long = Math.hypot(...d);
  return { from: a.tod, to: b.tod, k, dir: d.map((v) => v / long) as [number, number, number] };
}
export function todAt(hour: number): Tod { const s = skyAt(hour); return s.k < 0.5 ? s.from : s.to; }
/** An hour in the middle of each, for pictures and tests. */
export const HOUR_OF: Readonly<Record<Tod, number>> = { dawn: 6.8, day: 12.5, golden: 17.6, night: 22 };

const formats = new Map<string, Intl.DateTimeFormat>();
/** Hours and minutes on a clock in that part of the world. An unknown zone counts as UTC. */
export function clockIn(at: number, timeZone: string): { h: number; m: number } {
  let f = formats.get(timeZone);
  if (!f) {
    const make = (tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    try { f = make(timeZone); } catch { f = make('UTC'); }
    formats.set(timeZone, f);
  }
  const [h, m] = f.format(at).split(':').map(Number);
  return { h: h!, m: m! };
}
export const hourIn = (at: number, timeZone: string): number => { const { h, m } = clockIn(at, timeZone); return h + (m + (at / 60_000) % 1) / 60; };
export const clockText = (at: number, timeZone: string): string => { const { h, m } = clockIn(at, timeZone); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };

const SLOT = 3 * 3600_000, MINUTE = 60_000;
/** A steady number from 0 to 1 for a home and a moment. */
function chance(seed: string, n: number): number {
  let h = 2166136261 ^ n;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Every home has its own weather. In about one of four stretches of three hours it rains, for 40 to 110 minutes. */
export function rainsAt(home: string, at: number): boolean {
  const slot = Math.floor(at / SLOT);
  if (chance(home, slot * 3) > 0.25) return false;
  const begins = chance(home, slot * 3 + 1) * 60 * MINUTE, lasts = (40 + chance(home, slot * 3 + 2) * 70) * MINUTE, t = at - slot * SLOT;
  return t >= begins && t < begins + lasts;
}
