import { PAIRS, type PairId, type Pose, type RolePose } from '@s2t/shared';
import { floorUnder, roomOf, serviceById, type Flat, type Plan } from '@s2t/shared/city';
import type { Drive, Rest } from '../avatar/Body';
import { leader } from '../avatar/actors';
import { part, type Spot } from '../avatar/moment';
import { get } from '../store';
import { live, serverNow } from '../world';

type Who = 'me' | 'partner';
export type Seat = { pose: 'sit' | 'lie' | 'stand'; at: [number, number, number]; yaw: number };
const known = new Map<string, Seat | null>();
/** Where a seat outside is: one of a shop, by its name, or a bench or a bed at the place somebody is at. */
export function seatOf(plan: Plan, spot: string, at: { x: number; y: number; z: number; yaw: number }): Seat | null {
  if (!spot) return null;
  if (spot.startsWith('rest:')) return { pose: spot.slice(5) as Seat['pose'], at: [at.x, at.y, at.z], yaw: at.yaw };
  if (known.has(spot)) return known.get(spot)!;
  const [id = '', key = ''] = spot.split('#'), u = plan.unit(id), s = u && roomOf(u).seats.find((q) => q.id === key);
  if (!s) return { pose: 'stand', at: [at.x, 0, at.z], yaw: at.yaw };
  const o: Seat = { pose: s.pose, at: [...s.at], yaw: s.yaw }; if (known.size > 60) known.clear(); known.set(spot, o); return o;
}
const wave = (hz: number, by = 0) => Math.sin(((serverNow() % 1e6) / 1000) * hz * Math.PI * 2 + by), CALM: RolePose = { at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], contacts: [] };
type C = RolePose['contacts'];
const hands = (contacts: C, more: Partial<RolePose> = {}): RolePose => ({ ...CALM, ...more, contacts }), DOWN = { palm: [0, -1, 0], curl: 0.25 } as const;
/** What the hands do while somebody drinks, eats, reads or exercises. Heights are from the floor, z is ahead. */
export function handsOut(who: Who): RolePose | null {
  const s = serviceById(live.having[who]), by = who === 'me' ? 0 : 1.2; if (!s) return null;
  if (s.prop === 'cup' || s.prop === 'glass') { const up = Math.max(0, wave(0.17, by)) ** 2; return hands([{ hand: 'R', to: 'space', offset: [-0.1 + 0.07 * up, (s.how === 'sit' ? 0.86 : 1.1) + (s.how === 'sit' ? 0.3 : 0.34) * up, 0.3 - 0.2 * up], fingers: [0.8, 0.1, 0.5], palm: [0.3, 0, -1], curl: 0.6 }], { smile: 0.5 }); }
  if (s.prop === 'plate') { const up = Math.max(0, wave(0.3, by)) ** 2, y = s.how === 'sit' ? 0.83 : 1.05; return hands([{ hand: 'R', to: 'space', offset: [-0.14 + 0.12 * up, y + 0.27 * up, 0.13 - 0.24 * up + (s.how === 'sit' ? 0 : 0.2)], fingers: [0.7, 0.1, 0.6], palm: [0.4, 0, -1], curl: 0.65 }, { hand: 'L', to: 'space', offset: [0.2, y - 0.03, 0.04 + (s.how === 'sit' ? 0 : 0.2)], fingers: [-0.7, -0.1, 0.8], ...DOWN }], { spine: [4, 0, 0], neck: [6, 0, 0], head: [8 - 6 * up, 0, 0], smile: 0.45 }); }
  if (s.prop === 'book') return hands([{ hand: 'L', to: 'space', offset: [0.13, 0.735, -0.02], fingers: [-0.1, 0, 1], palm: [-0.3, 0.9, 0], curl: 0.08 }, { hand: 'R', to: 'space', offset: [-0.13, 0.735, -0.02], fingers: [0.1, 0, 1], palm: [0.3, 0.9, 0], curl: 0.08 }], { neck: [10, 0, 0], head: [14, 3 * wave(0.12), 0] });
  if (s.id === 'class') { const k = 0.5 - 0.5 * Math.cos(((serverNow() % 8000) / 8000) * Math.PI * 2); return hands([{ hand: 'L', to: 'space', offset: [0.12 + 1.4 * k * (1 - k), 1.05 + 0.95 * k, 0.12], fingers: [0, 0.3 + k, 0.4], palm: [-1, 0, 0], curl: 0.05 }, { hand: 'R', to: 'space', offset: [-0.12 - 1.4 * k * (1 - k), 1.05 + 0.95 * k, 0.12], fingers: [0, 0.3 + k, 0.4], palm: [1, 0, 0], curl: 0.05 }], { head: [-14 * k, 0, 0], smile: 0.3 }); }
  if (s.id === 'sit_quietly') return hands([{ hand: 'L', to: 'space', offset: [0.035, 0.98, -0.12], fingers: [-0.1, 1, 0.2], palm: [-1, 0, 0], curl: 0.02 }, { hand: 'R', to: 'space', offset: [-0.035, 0.98, -0.12], fingers: [0.1, 1, 0.2], palm: [1, 0, 0], curl: 0.02 }], { head: [8, 0, 0], eyesClosed: 0.85 });
  if (s.id === 'hair_wash') return { ...CALM, head: [-10, 0, 0], neck: [-6, 0, 0], eyesClosed: 0.8, smile: 0.5 };
  if (s.how === 'lie') return { ...CALM, eyesClosed: s.id === 'nap' ? 1 : 0.4 };
  return null;
}
const start = { id: '', me: null as Spot | null, partner: null as Spot | null };
/** What one of the two does outside: walking, sitting somewhere, or sharing a moment. */
export function driveOut(who: Who, plan: Plan, flats: readonly Flat[], p: Pose): Omit<Drive, 'talk'> & { ground: number } {
  const base = { look: p.look, pitch: p.pitch }, seat = seatOf(plan, live.spot[who], p), pose = handsOut(who);
  if (seat) {
    const [x, y, z] = seat.at, ground = seat.pose === 'sit' ? (y > 2 ? y - 0.46 : Math.max(0, y - 0.62)) : 0;
    if (seat.pose === 'stand') return { ...base, x, z, yaw: seat.yaw, speed: 0, ground: y, pose, w: 1 };
    const rest: Rest = { kind: seat.pose, at: [x, y, z], yaw: seat.yaw }; return { ...base, x, z, yaw: seat.yaw, speed: 0, rest, clip: null, pose, w: 1, ground: seat.pose === 'lie' ? y : ground };
  }
  const floor = floorUnder(plan, p, p.y, flats), m = live.pair, now = serverNow(), id = who === 'me' ? get().memberId : live.partnerId;
  if (m && m.id !== start.id) { start.id = m.id; start.me = start.partner = null; }
  if (m && (m.a === id || m.b === id)) { const from = (start[who] ??= { x: p.x, z: p.z, yaw: p.yaw }); return { ...base, ...part(m, m.a === id ? 'a' : 'b', from, now, m.action === 'hold_hands' ? leader(m.a) : null), ground: floor }; }
  const up = p.y - floor, air = up > 0.03 && up < 1.3 ? up : 0;
  return { ...base, x: p.x, z: p.z, yaw: p.yaw, speed: p.speed, lift: air, air, ground: floor, pose, w: 1 };
}
/** In a seat, in something that drives, or in a moment that decides where one stands. */
export const heldOut = (): boolean => !!live.spot.me || !!live.ride.me || sharing() && !(live.pair!.action === 'hold_hands' && live.pair!.a === get().memberId);
export const sharing = (): boolean => !!live.pair && [live.pair.a, live.pair.b].includes(get().memberId ?? '');
export const standing = (action: string): boolean => PAIRS[action as PairId]?.where === 'stand';
