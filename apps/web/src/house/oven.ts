import type { Vec3 } from '@s2t/shared';
import { live, serverNow } from '../world';

const ramp = (t: number, a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const upDown = (t: number, a: number, b: number, c: number, d: number) => ramp(t, a, b) * (1 - ramp(t, c, d));
export type Who = 'me' | 'partner';
/** Seconds since someone started what they are busy with, or null when nobody does that. */
export function busyFor(what: string): { who: Who; t: number } | null {
  for (const who of ['me', 'partner'] as const) if (live.busy[who] === what) return { who, t: Math.max(0, (serverNow() - live.since[who]) / 1000) };
  return null;
}
/** The seventeen seconds of a cake: in, wait, out. The hands, the door and the cake all read the same clock. */
export const DING = 12;
export const baking = (t: number) => ({
  door: upDown(t, 0.8, 1.8, 4.2, 5.2) + upDown(t, 12.3, 13.2, 15.4, 16.4),
  rack: upDown(t, 1.8, 2.4, 3.4, 4.1) + upDown(t, 13.2, 13.9, 14.9, 15.5),
  /** In the oven, or else in the hands. */
  inside: t > 2.9 && t < 14.5,
  rise: ramp(t, 5.4, 11.6), glow: ramp(t, 0.4, 2) * (1 - ramp(t, 15, 16.6)),
});
/** Where both hands are: height and distance ahead, whether they hold the tin, and how far the person bends down. */
export function bakingHands(t: number): { at: Vec3; bend: number; on: 'tin' | 'handle' | 'none' } {
  const d = baking(t), handle: Vec3 = [-0.02, 0.2 + 0.41 * Math.cos(d.door * 1.5), 0.72 - 0.41 * Math.sin(d.door * 1.5)];
  if (t < 0.8) return { at: [0, 1, 0.32], bend: 0, on: 'tin' };
  if (t < 1.8) return { at: handle, bend: ramp(t, 0.6, 1.3), on: 'handle' };
  if (t < 2.9) return { at: [0, 0.44, 0.5], bend: 1, on: 'tin' };
  if (t > 4.2 && t < 5.2) return { at: handle, bend: 1 - ramp(t, 4.7, 5.3), on: 'handle' };
  if (t < 4.2) return { at: [0, 0.5, 0.46], bend: 1, on: 'none' };
  if (t < 12.1) return { at: [0, 0.95, 0.2], bend: 0, on: 'none' };
  if (t < 13.2) return { at: handle, bend: ramp(t, 12.1, 12.8), on: 'handle' };
  if (t < 14.5) return { at: [0, 0.44, 0.5], bend: 1, on: 'none' };
  if (t < 15.5) { const k = ramp(t, 14.5, 15.4); return { at: [0, 0.44 + 0.56 * k, 0.5 - 0.18 * k], bend: 1 - k, on: 'tin' }; }
  return { at: [0, 1, 0.32], bend: 0, on: 'tin' };
}
/** Five seconds at the dishwasher: open, fill, close. */
export const loading = (t: number) => upDown(t, 0.2, 1, 4, 4.8);
