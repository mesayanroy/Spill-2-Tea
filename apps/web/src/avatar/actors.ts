import { PAIRS, spotOf, type PairId, type Pose, type RolePose } from '@s2t/shared';
import { get } from '../store';
import { live, serverNow } from '../world';
import type { Drive } from './Body';
import { part, restOf, type Spot } from './moment';

type Who = 'me' | 'partner';
/** Where each stood when the current moment began. */
const start = { id: '', me: null as Spot | null, partner: null as Spot | null };

/** What one of the two is doing right now: walking, on furniture, or in a shared moment. */
export function driveOf(who: Who, walking: Pose): Omit<Drive, 'talk'> {
  const base = { look: walking.look, pitch: walking.pitch }, p = live.pair, now = serverNow(), id = who === 'me' ? get().memberId : live.partnerId;
  if (p && p.id !== start.id) { start.id = p.id; start.me = null; start.partner = null; }
  if (p && (p.a === id || p.b === id) && !live.seat[who]) {
    const from = (start[who] ??= { x: walking.x, z: walking.z, yaw: walking.yaw });
    const lead = p.action === 'hold_hands' ? leader(p.a) : null;
    return { ...base, ...part(p, p.a === id ? 'a' : 'b', from, now, lead) };
  }
  const seat = live.seat[who], r = seat ? restOf(seat) : null;
  if (r) return { ...base, x: r.x, z: r.z, yaw: r.yaw, speed: 0, rest: r.rest, clip: null, pose: handsFor(who), w: 1 };
  return { ...base, x: walking.x, z: walking.z, yaw: walking.yaw, speed: walking.speed, pose: handsFor(who), w: 1 };
}
/** Nobody's mouth moves during a kiss. */
export const talkOf = (who: Who): number => (inMoment() && live.pair?.action.startsWith('kiss') ? 0 : live.talk[who]);
export const leader = (a: string): Pose | null => (a === get().memberId ? live.me : live.partner);
export const inMoment = (): boolean => !!live.pair && [live.pair.a, live.pair.b].includes(get().memberId ?? '');
/** In a moment where the pose decides where I stand. Leading by the hand is the exception. */
export const held = (): boolean => (inMoment() && !(live.pair!.action === 'hold_hands' && live.pair!.a === get().memberId)) || !!live.seat.me;

/** Changes whenever something new begins, so the view can turn to it once. */
export const occasion = (): string => `${live.pair?.id ?? ''}|${live.seat.me}|${live.busy.me}`;
/** Where the eyes go as something begins: to the partner, the pan or the desk. The mouse always wins afterwards. */
export function aim(yaw: number): { look: number; pitch: number } {
  const me = live.me, busy = live.busy.me, p = live.pair, head = live.body.partner?.rig.at('Bip01 Head');
  if (busy === 'cook' || busy === 'wash') return { look: yaw, pitch: -0.6 };
  if (busy === 'work') return { look: yaw, pitch: -0.12 };
  if (p?.action === 'give') return { look: yaw, pitch: -0.36 }; // the gift and the face above it
  const beside = p && head && PAIRS[p.action as PairId].where === 'sofa';
  if (beside) { // turned towards the one next to you, not staring at them
    const off = Math.atan2(head.x - me.x, head.z - me.z) - yaw, side = Math.sign(Math.sin(off));
    return p.action === 'lap_rest' ? { look: yaw + side * 0.5, pitch: -0.62 } : { look: yaw + side * 0.62, pitch: -0.2 };
  }
  if (p && head && PAIRS[p.action as PairId].where !== 'sofa' && PAIRS[p.action as PairId].where !== 'bed') {
    const dx = head.x - me.x, dz = head.z - me.z, far = Math.hypot(dx, dz), eye = live.seat.me ? 1.18 : live.body.me?.eyeHeight ?? 1.6;
    if (far < 0.42 && !p.action.startsWith('kiss')) return { look: yaw + 0.42 * Math.sign(Math.sin(Math.atan2(dx, dz) - yaw)), pitch: -0.2 }; // holding each other: past their cheek, over the shoulder
    return { look: Math.atan2(dx, dz), pitch: Math.atan2(head.y + 0.04 - eye, Math.max(0.35, far)) };
  }
  return { look: yaw, pitch: -0.08 };
}

const calm: RolePose = { at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], contacts: [] };
const wave = (hz: number, by = 0) => Math.sin(((serverNow() % 1e6) / 1000) * hz * Math.PI * 2 + by);
type C = RolePose['contacts'];
/** Hands at work, in the space in front of the person: x to their left, height from the floor, z forward. */
export function handsFor(who: Who): RolePose | null {
  const busy = live.busy[who], pair = live.pair?.action as PairId | undefined, seat = live.seat[who];
  const hands = (contacts: C, more: Partial<RolePose> = {}): RolePose => ({ ...calm, ...more, contacts });
  const down = { palm: [0, -1, 0], curl: 0.25 } as const;
  if (live.carry[who] && !live.pair) return hands([
    { hand: 'L', to: 'space', offset: [0.13, 1.0, 0.33], fingers: [-0.3, 0, 1], palm: [-0.7, 0.7, 0], curl: 0.35 },
    { hand: 'R', to: 'space', offset: [-0.13, 1.0, 0.33], fingers: [0.3, 0, 1], palm: [0.7, 0.7, 0], curl: 0.35 }]);
  if (busy === 'cook') {
    if (seat.endsWith('chop')) return hands([
      { hand: 'L', to: 'space', offset: [0.1, 0.99, 0.36], fingers: [-0.5, -0.4, 1], ...down, curl: 0.55 },
      { hand: 'R', to: 'space', offset: [-0.08, 1.02 + 0.03 * Math.max(0, wave(2.4)), 0.35], fingers: [0.2, -0.2, 1], palm: [1, -0.2, 0], curl: 0.75 }], { spine: [5, 0, 0], neck: [10, 0, 0], head: [12, 0, 0] });
    return hands([
      { hand: 'R', to: 'space', offset: [-0.19 + 0.05 * wave(0.8), 1.06, 0.45 + 0.04 * wave(0.8, 1.57)], fingers: [0.2, -0.5, 1], palm: [1, -0.3, 0], curl: 0.75 },
      { hand: 'L', to: 'space', offset: [0.22, 1.0, 0.24], fingers: [-0.4, 0, 1], ...down }], { spine: [4, 0, 0], neck: [8, 0, 0], head: [10, 0, -6] });
  }
  if (busy === 'wash') return hands([
    { hand: 'L', to: 'space', offset: [0.1, 0.99, 0.42], fingers: [-0.6, -0.2, 1], palm: [-0.6, 0.6, 0], curl: 0.4 },
    { hand: 'R', to: 'space', offset: [-0.02 + 0.04 * wave(1.3), 1.03, 0.42 + 0.03 * wave(1.3, 1.57)], fingers: [0.7, -0.1, 1], palm: [0.4, -1, 0], curl: 0.35 }], { spine: [6, 0, 0], neck: [10, 0, 0], head: [12, 0, 0] });
  if (busy === 'work') return hands([
    { hand: 'L', to: 'space', offset: [0.13, 0.79 + 0.008 * wave(3.1), 0.0], fingers: [-0.15, -0.1, 1], ...down },
    { hand: 'R', to: 'space', offset: [-0.13, 0.79 + 0.008 * wave(2.7, 1), 0.0], fingers: [0.15, -0.1, 1], ...down }], { spine: [3, 0, 0] });
  if (busy === 'tea' || pair === 'tea') { // a sip every few seconds
    const up = Math.max(0, wave(0.16, who === 'me' ? 0 : 1)) ** 2;
    return hands([{ hand: 'R', to: 'space', offset: [-0.1 + 0.07 * up, 1.1 + 0.34 * up, 0.3 - 0.12 * up], fingers: [0.8, 0.1, 0.5], palm: [0.3, 0, -1], curl: 0.6 }], { smile: 0.5 });
  }
  if (busy === 'eat' || pair === 'eat') {
    const up = Math.max(0, wave(0.3, who === 'me' ? 0 : 1.3)) ** 2;
    return hands([
      { hand: 'R', to: 'space', offset: [-0.14 + 0.12 * up, 0.83 + 0.27 * up, 0.13 - 0.24 * up], fingers: [0.7, 0.1, 0.6], palm: [0.4, 0, -1], curl: 0.65 },
      { hand: 'L', to: 'space', offset: [0.2, 0.8, 0.04], fingers: [-0.7, -0.1, 0.8], ...down }], { spine: [4, 0, 0], neck: [6, 0, 0], head: [8 - 6 * up, 0, 0], smile: 0.45 });
  }
  return null;
}
/** Hands that need no other body: at a counter, a desk or a table. */
export function soloHands(who: Who): void {
  const body = live.body[who], r = handsFor(who), other = live.body[who === 'me' ? 'partner' : 'me'] ?? body;
  if (!body || !r) return;
  const s = spotOf(live.seat[who]), at = s ? { x: s.at[0], z: s.at[2], yaw: s.yaw } : { x: body.at.x, z: body.at.z, yaw: body.at.yaw };
  if (s?.anchor.pose === 'sit') { at.x += Math.sin(at.yaw) * 0.36; at.z += Math.cos(at.yaw) * 0.36; }
  body.touch(r, 1, other!, at);
}
