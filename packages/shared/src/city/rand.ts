/** Steady chance: the same numbers always give the same answer, on the server and in both browsers. */
export function mix(seed: number, a = 0, b = 0, c = 0): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(a + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(b + 0x165667b1, 0x27d4eb2f) ^ Math.imul(c + 0x51ed270b, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
}
/** From 0 up to 1. */
export const dice = (seed: number, a = 0, b = 0, c = 0): number => mix(seed, a, b, c) / 4294967296;
export const pick = <T>(list: readonly T[], roll: number): T => list[Math.min(list.length - 1, Math.floor(roll * list.length))]!;
export type Roll = () => number;
/** A run of rolls that belong together. */
export function rolls(seed: number, a = 0, b = 0, c = 0): Roll {
  let s = mix(seed, a, b, c);
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Smooth hills and hollows from 0 to 1, about `size` metres across. */
export function swell(seed: number, x: number, z: number, size: number): number {
  const u = x / size, v = z / size, i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, s = f * f * (3 - 2 * f), t = g * g * (3 - 2 * g);
  const at = (a: number, b: number) => dice(seed, i + a, j + b, 7);
  return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
}
