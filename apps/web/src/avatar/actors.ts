import { PAIRS, doing, spotOf, type Hands, type PairId, type Pose, type RolePose } from '@s2t/shared';
import { get } from '../store';
import { live, serverNow } from '../world';
import { bakingHands, busyFor, loading } from '../house/oven';
import { floorY, itemById } from '@s2t/shared';
import { diving, kickNow, poseInGame, spotInGame } from '../play/play';
import type { Drive } from './Body';
import { part, restOf, type Spot } from './moment';

type Who = 'me' | 'partner';
/** Where each stood when the current moment began. */
const start = { id: '', me: null as Spot | null, partner: null as Spot | null };

const DREAMING: RolePose = { at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 14, 0], eyesClosed: 1, contacts: [] };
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
  if (live.game && live.busy[who] === 'play') { const spot = spotInGame(who, walking); return { ...base, ...spot, air: spot.lift, pose: poseInGame(who), w: 1 }; }
  if (r && who === 'partner' && get().partner?.asleep) return { ...base, x: r.x, z: r.z, yaw: r.yaw, lift: r.lift, speed: 0, rest: r.rest, clip: null, pose: DREAMING, w: 1 };
  if (r) return { ...base, x: r.x, z: r.z, yaw: r.yaw, lift: r.lift, speed: doing(live.busy[who] || p?.action || '')?.hands === 'run' ? 2.3 : 0, rest: r.rest, clip: null, pose: handsFor(who), w: 1 };
  const up = walking.y - floorY(walking.x, walking.z), air = up > 0.03 && up < 1 ? up : 0; // off the floor, in a jump
  return { ...base, x: walking.x, z: walking.z, yaw: walking.yaw, speed: walking.speed, lift: air, air, pose: handsFor(who), w: 1 };
}
/** Nobody's mouth moves during a kiss. */
export const talkOf = (who: Who): number => (inMoment() && live.pair?.action.startsWith('kiss') ? 0 : live.talk[who]);
export const leader = (a: string): Pose | null => (a === get().memberId ? live.me : live.partner);
export const inMoment = (): boolean => !!live.pair && [live.pair.a, live.pair.b].includes(get().memberId ?? '');
/** In a moment where the pose decides where I stand. Leading by the hand is the exception. */
export const held = (): boolean => (inMoment() && !(live.pair!.action === 'hold_hands' && live.pair!.a === get().memberId)) || !!live.seat.me;

/** Changes whenever something new begins, so the view can turn to it once. */
export const occasion = (): string => `${live.pair?.id ?? ''}|${live.seat.me}|${live.busy.me}${live.game ? `|${live.game.na}${live.game.nb}${live.game.turn}` : ''}`;
/** Where the eyes go as something begins: to the partner, the pan or the desk. The mouse always wins afterwards. */
export function aim(yaw: number): { look: number; pitch: number } {
  const me = live.me, busy = live.busy.me, p = live.pair, head = live.body.partner?.rig.at('Bip01 Head');
  if (busy === 'cook' || busy === 'wash') return { look: yaw, pitch: -0.6 };
  if (busy === 'work') return { look: yaw, pitch: -0.12 };
  if (busy === 'load') return { look: yaw, pitch: -0.7 };
  if (busy === 'play') return { look: yaw, pitch: live.game?.kind === 'penalties' ? -0.12 : 0.12 };
  const d = doing(busy || p?.action || '');
  if (d && d.hands !== 'rest') return { look: yaw, pitch: { rub: -0.6, brush: -0.05, face: 0, keys: -0.78, paint: -0.15, pour: -0.5, fold: -0.5, iron: -0.6, bell: -0.3, read: -0.72, run: 0, curl: -0.1, squat: 0, bench: 0, legs: -0.3, push: -0.05, pull: 0.1, write: 0, stretch: 0.05, look: 0.3, snack: -0.55, stroke: -0.75, feed: -0.95, type: -0.1, bake: -0.55, shoes: -0.9, lift: -0.2, kettle: -0.15, cycle: -0.12, row: -0.1, box: -0.02, barre: 0, sip: -0.1, strum: -0.5, juggle: -0.42 }[d.hands] };
  if (d && p?.action === 'watch') return { look: yaw, pitch: -0.04 };
  if (p?.action === 'give') return { look: yaw, pitch: -0.36 }; // the gift and the face above it
  const beside = p && head && PAIRS[p.action as PairId].where === 'sofa';
  if (beside) { // turned towards the one next to you, not staring at them
    const off = Math.atan2(head.x - me.x, head.z - me.z) - yaw, side = Math.sign(Math.sin(off));
    return p.action === 'lap_rest' ? { look: yaw + side * 0.5, pitch: -0.62 } : { look: yaw + side * 0.62, pitch: -0.2 };
  }
  if (p && head && PAIRS[p.action as PairId].where !== 'sofa' && PAIRS[p.action as PairId].where !== 'bed') {
    const dx = head.x - me.x, dz = head.z - me.z, far = Math.hypot(dx, dz), eye = live.seat.me ? live.body.me?.eye().y ?? 1.18 : live.body.me?.eyeHeight ?? 1.6;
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
  if (busy === 'play') return live.game ? poseInGame(who) : null;
  const load = itemById(live.things.get(live.carry[who])?.what ?? '');
  if (load && load.stands !== 'top' && !live.pair) return hands([
    { hand: 'L', to: 'space', offset: [0.23, 0.86, 0.36], fingers: [-0.1, -0.2, 1], palm: [-1, 0.2, 0], curl: 0.2 },
    { hand: 'R', to: 'space', offset: [-0.23, 0.86, 0.36], fingers: [0.1, -0.2, 1], palm: [1, 0.2, 0], curl: 0.2 }]);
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
  if (busy === 'load') { const k = loading(busyFor('load')?.t ?? 0), m = 0.5 + 0.5 * wave(0.6); return hands([
    { hand: 'L', to: 'space', offset: [0.14, 0.95 - 0.45 * k, 0.4 + 0.1 * k], fingers: [-0.2, -0.4, 1], palm: [-0.7, 0.6, 0], curl: 0.35 },
    { hand: 'R', to: 'space', offset: [-0.12, 0.95 - (0.32 + 0.18 * m) * k, 0.4 + 0.12 * k], fingers: [0.2, -0.4, 1], palm: [0.7, 0.4, 0], curl: 0.4 }], { crouch: 0.28 * k, spine: [30 * k, 0, 0], neck: [6, 0, 0], head: [8, 0, 0] }); }
  if (busy === 'work') return hands([
    { hand: 'L', to: 'space', offset: [0.13, 0.79 + 0.008 * wave(3.1), 0.0], fingers: [-0.15, -0.1, 1], ...down },
    { hand: 'R', to: 'space', offset: [-0.13, 0.79 + 0.008 * wave(2.7, 1), 0.0], fingers: [0.15, -0.1, 1], ...down }], { spine: [3, 0, 0] });
  const d = doing(busy || pair || '');
  if (d && (busy || live.pair)) return doingHands(d.hands, who, hands);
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
/** One small loop for each kind of doing. Heights are from the floor, z is ahead of the person. */
function doingHands(kind: Hands, who: Who, hands: (c: C, more?: Partial<RolePose>) => RolePose): RolePose | null {
  const p = who === 'me' ? 0 : 1.1, down = [0, -1, 0] as const, bow = { spine: [6, 0, 0], neck: [8, 0, 0], head: [10, 0, 0] } as const;
  const L = (x: number, y: number, z: number, o: Partial<C[number]> = {}): C[number] => ({ hand: 'L', to: 'space', offset: [x, y, z], fingers: [-0.3, 0, 1], palm: down, curl: 0.35, ...o } as C[number]);
  const R = (x: number, y: number, z: number, o: Partial<C[number]> = {}): C[number] => ({ hand: 'R', to: 'space', offset: [x, y, z], fingers: [0.3, 0, 1], palm: down, curl: 0.35, ...o } as C[number]);
  switch (kind) {
    case 'rub': return hands([L(0.04, 0.98, 0.4 + 0.03 * wave(1.6), { palm: [-1, 0, 0] }), R(-0.03, 0.99, 0.4 - 0.03 * wave(1.6), { palm: [1, 0, 0] })], bow);
    case 'brush': return hands([R(-0.13 + 0.025 * wave(2.6, p), 1.47, 0.14, { fingers: [0.9, 0.2, 0.2], palm: [0, 0, -1], curl: 0.8 }), L(0.2, 0.93, 0.36)], { spine: [3, 0, 0] });
    case 'face': return hands([L(0.09, 1.52 + 0.025 * wave(0.9), 0.14, { fingers: [-0.3, 1, 0], palm: [-0.4, 0, -1], curl: 0.15 }), R(-0.09, 1.52 + 0.025 * wave(0.9, 1.5), 0.14, { fingers: [0.3, 1, 0], palm: [0.4, 0, -1], curl: 0.15 })]);
    case 'keys': return hands([L(0.24 + 0.1 * wave(0.21), 0.81 + 0.016 * wave(2.1), 0.02, { curl: 0.3 }), R(-0.24 + 0.1 * wave(0.17, 2), 0.81 + 0.016 * wave(2.7, 1), 0.02, { curl: 0.3 })], { neck: [6, 0, 0], head: [8 + 2 * wave(0.4), 0, 3 * wave(0.2)] });
    case 'paint': return hands([R(-0.08 + 0.12 * wave(0.5), 1.3 + 0.1 * wave(0.33, 1), 0.44, { fingers: [0.2, 0.3, 1], palm: [1, 0, 0], curl: 0.75 }), L(0.22, 1.06, 0.28, { palm: [0, 1, 0], curl: 0.2 })]);
    case 'pour': return hands([R(-0.1 + 0.18 * wave(0.25), 1.12, 0.4, { palm: [1, 0, 0], curl: 0.85 }), L(0.1 + 0.18 * wave(0.25), 1.05, 0.42, { palm: [0, 1, 0] })], bow);
    case 'fold': { const k = 0.5 + 0.5 * wave(0.35, p); return hands([L(0.1 + 0.2 * k, 0.98 + 0.12 * (1 - k), 0.42), R(-0.1 - 0.2 * k, 0.98 + 0.12 * (1 - k), 0.42)], bow); }
    case 'iron': return hands([R(-0.05 + 0.2 * wave(0.4), 1.02, 0.42, { palm: [0.6, -0.8, 0], curl: 0.85 }), L(0.26, 0.95, 0.36)], bow);
    case 'bell': return hands([R(-0.28, 1.2 + 0.02 * wave(1.5), 0.4 + 0.03 * wave(1.5), { fingers: [0.1, 0.6, 0.7], palm: [1, 0, 0], curl: 0.8 })]);
    case 'read': return hands([L(0.13, 0.735, -0.02, { fingers: [-0.1, 0, 1], palm: [-0.3, 0.9, 0], curl: 0.08 }), R(-0.13, 0.735, -0.02, { fingers: [0.1, 0, 1], palm: [0.3, 0.9, 0], curl: 0.08 })], { neck: [10, 0, 0], head: [14, 3 * wave(0.12), 0] });
    case 'write': return hands([R(-0.12 + 0.16 * wave(0.3), 1.45 + 0.05 * wave(1.4), 0.42, { fingers: [0.2, 0.4, 1], palm: [1, -0.2, 0], curl: 0.8 })]);
    case 'stretch': { const k = 0.5 - 0.5 * Math.cos(((serverNow() % 8000) / 8000) * Math.PI * 2); return hands([L(0.12 + 0.35 * k * (1 - k) * 4, 1.05 + 0.95 * k, 0.12, { fingers: [0, 0.3 + k, 0.4], palm: [-1, 0, 0], curl: 0.05 }), R(-0.12 - 0.35 * k * (1 - k) * 4, 1.05 + 0.95 * k, 0.12, { fingers: [0, 0.3 + k, 0.4], palm: [1, 0, 0], curl: 0.05 })], { head: [-14 * k, 0, 0], smile: 0.3 }); }
    case 'look': return hands([R(-0.1, 1.42, 0.3, { palm: [1, 0, 0], curl: 0.6 }), L(0.12, 1.36, 0.36, { palm: [-1, 0, 0], curl: 0.5 })], { spine: [6, 0, 0], head: [-6, 0, 0] });
    case 'feed': return hands([R(-0.1 + 0.05 * wave(0.4), 0.42 + 0.03 * wave(0.8), 0.52, { fingers: [0.2, -0.3, 1], palm: [1, 0, 0], curl: 0.8 }), L(0.2, 0.55, 0.36, { fingers: [-0.2, -0.4, 1], curl: 0.3 })], { crouch: 0.46, spine: [26, 0, 0], neck: [8, 0, 0], head: [8, 0, 0], smile: 0.4 });
    case 'stroke': return hands([R(-0.1, 0.62 + 0.02 * wave(0.6), 0.5 + 0.12 * wave(0.6), { fingers: [0.2, -0.5, 1], curl: 0.15 }), L(0.14, 0.6, 0.46, { fingers: [-0.2, -0.5, 1], curl: 0.2 })], { crouch: 0.42, spine: [24, 0, 0], neck: [6, 0, 0], head: [6, 0, 0], smile: 0.5 });
    case 'snack': return hands([R(-0.08, 1.0 + 0.03 * Math.max(0, wave(0.8)), 0.4), L(0.14, 0.99, 0.38)], bow);
    case 'type': return hands([L(0.13, 0.79 + 0.008 * wave(3.1), 0, { fingers: [-0.15, -0.1, 1], curl: 0.25 }), R(-0.13 - 0.1 * Math.max(0, wave(0.11)), 0.79 + 0.008 * wave(2.7, 1), 0, { fingers: [0.15, -0.1, 1], curl: 0.25 })], { spine: [2, 0, 0], head: [2 + 3 * wave(0.4), 0, 0], smile: 0.3 });
    case 'shoes': return hands([L(0.12, 0.2 + 0.02 * wave(1.2), 0.24, { fingers: [-0.5, -0.6, 0.6], curl: 0.45 }), R(-0.1, 0.2 + 0.02 * wave(1.2, 1.5), 0.24, { fingers: [0.5, -0.6, 0.6], curl: 0.45 })], { crouch: 0.48, spine: [34, 0, 0], neck: [6, 0, 0], head: [8, 0, 0] });
    case 'bake': {
      const { at, bend, on } = bakingHands(busyFor('bake')?.t ?? 0), stoop = { crouch: 0.32 * bend, spine: [32 * bend, 0, 0], neck: [4, 0, 0], head: [8, 0, 0], smile: 0.35 } as const;
      if (on === 'none' && !bend) return hands([L(0.12, 0.97, 0.2, { curl: 0.4 }), R(-0.1, 0.99, 0.22, { curl: 0.4 })], { head: [14, 0, 0], neck: [8, 0, 0], smile: 0.4 }); // waiting, looking through the glass
      if (on === 'handle') return hands([R(at[0], at[1], at[2], { fingers: [0.8, -0.2, 0.6], curl: 0.75 }), L(0.26, 0.72 - 0.1 * bend, 0.24, { curl: 0.3 })], stoop);
      return hands([L(0.13, at[1], at[2], { fingers: [-0.3, 0, 1], palm: [-0.7, 0.7, 0] }), R(-0.13, at[1], at[2], { fingers: [0.3, 0, 1], palm: [0.7, 0.7, 0] })], stoop);
    }
    case 'curl': { const k = beat(2.4), m = beat(2.4, 0.5), at = (u: number) => [1.0 + 0.36 * u, 0.12 + 0.24 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.1))] as const, [ly, lz] = at(k), [ry, rz] = at(m); return hands([L(0.24, ly, lz, { fingers: [-1, 0, 0.1], palm: [0, 0.4 + k, 1 - k], curl: 0.85 }), R(-0.24, ry, rz, { fingers: [1, 0, 0.1], palm: [0, 0.4 + m, 1 - m], curl: 0.85 })]); }
    case 'squat': {
      if (live.seat[who].endsWith('/spot')) return hands([L(0.24, 1.0 - 0.22 * beat(3), 0.42, { palm: [0, 1, 0], curl: 0.15 }), R(-0.24, 1.0 - 0.22 * beat(3), 0.42, { palm: [0, 1, 0], curl: 0.15 })], { spine: [8, 0, 0] });
      const k = beat(3); return hands([L(0.36, 1.42 - 0.36 * k, 0.03 + 0.05 * k, { fingers: [0, 0.6, -1], palm: [0, 1, 0.4], curl: 0.8 }), R(-0.36, 1.42 - 0.36 * k, 0.03 + 0.05 * k, { fingers: [0, 0.6, -1], palm: [0, 1, 0.4], curl: 0.8 })], { crouch: 0.36 * k, spine: [16 * k, 0, 0], neck: [-8 * k, 0, 0], head: [-6 * k, 0, 0] });
    }
    case 'bench': {
      if (live.seat[who].endsWith('/spot')) return hands([L(0.16, 1.08, 0.42, { palm: [0, 1, 0], curl: 0.3 }), R(-0.16, 1.08, 0.42, { palm: [0, 1, 0], curl: 0.3 })], { spine: [12, 0, 0], head: [14, 0, 0] });
      const y = 0.8 + 0.3 * beat(3); return hands([L(0.32, y, -0.36, { fingers: [0, 1, -0.4], palm: [0, 0.3, 1], curl: 0.8 }), R(-0.32, y, -0.36, { fingers: [0, 1, -0.4], palm: [0, 0.3, 1], curl: 0.8 })]);
    }
    case 'legs': return hands([L(0.28, 0.6, -0.3, { fingers: [0, 0, 1], palm: [-1, 0, 0], curl: 0.8 }), R(-0.28, 0.6, -0.3, { fingers: [0, 0, 1], palm: [1, 0, 0], curl: 0.8 })], { push: beat(2.6) });
    case 'push': { const z = -0.12 + 0.26 * beat(2.6); return hands([L(0.3, 1.0, z, { fingers: [-1, 0, 0.2], palm: [0, 0, 1], curl: 0.7 }), R(-0.3, 1.0, z, { fingers: [1, 0, 0.2], palm: [0, 0, 1], curl: 0.7 })]); }
    case 'pull': { const y = 1.78 - 0.52 * beat(2.6); return hands([L(0.24, y, 0.34, { fingers: [-0.1, 0.8, 0.5], palm: [0, 0, 1], curl: 0.8 }), R(-0.24, y, 0.34, { fingers: [0.1, 0.8, 0.5], palm: [0, 0, 1], curl: 0.8 })]); }
    case 'lift': {
      if (live.seat[who].endsWith('/spot')) { const c = 0.045 + 0.09 * Math.abs(wave(0.9)); return hands([L(c, 1.2, 0.34, { fingers: [-0.1, 0.8, 0.6], palm: [-1, 0, 0], curl: 0.08 }), R(-c, 1.2, 0.34, { fingers: [0.1, 0.8, 0.6], palm: [1, 0, 0], curl: 0.08 })], { smile: 0.7 }); }
      const k = beat(3), y = 0.27 + 0.53 * k, z = 0.32 - 0.1 * k; return hands([L(0.27, y, z, { fingers: [0, -0.9, 0.3], palm: [0, 0, -1], curl: 0.9 }), R(-0.27, y, z, { fingers: [0, -0.9, 0.3], palm: [0, 0, -1], curl: 0.9 })], { crouch: 0.32 * (1 - k), spine: [44 * (1 - k), 0, 0], neck: [-12 * (1 - k), 0, 0], head: [-14 * (1 - k), 0, 0] });
    }
    case 'kettle': { const k = beat(2), y = 0.68 + 0.62 * k, z = 0.2 + 0.34 * Math.sin(Math.PI * Math.min(1, 0.15 + 0.62 * k)); return hands([L(0.05, y, z, { fingers: [-0.5, -0.6 + k, 0.8], palm: [0, -1, 0.2], curl: 0.85 }), R(-0.05, y, z, { fingers: [0.5, -0.6 + k, 0.8], palm: [0, -1, 0.2], curl: 0.85 })], { crouch: 0.2 * (1 - k), spine: [34 * (1 - k), 0, 0], neck: [-8 * (1 - k), 0, 0], head: [-8 * (1 - k), 0, 0] }); }
    case 'cycle': return hands([L(0.21, 1.15, 0.2, { fingers: [0, -0.1, 1], curl: 0.8 }), R(-0.21, 1.15, 0.2, { fingers: [0, -0.1, 1], curl: 0.8 })], { pedal: turns(), spine: [20 + 1.5 * wave(1.1), 1.5 * wave(1.1, 1), 0], neck: [-6, 0, 0], head: [-8, 0, 0], smile: 0.25 });
    case 'row': { const k = beat(2.8), z = 0.24 - 0.62 * k ** 1.4; return hands([L(0.15, 0.68 + 0.1 * k, z, { fingers: [0, 0.1, 1], curl: 0.85 }), R(-0.15, 0.68 + 0.1 * k, z, { fingers: [0, 0.1, 1], curl: 0.85 })], { slide: 0.3 * k, spine: [24 - 36 * k, 0, 0], neck: [-6, 0, 0], head: [-4, 0, 0] }); }
    case 'box': {
      if (live.seat[who].endsWith('/spot')) return hands([L(0.17, 1.22, 0.46, { fingers: [-0.1, 0.5, 1], palm: [-1, 0, 0], curl: 0.15 }), R(-0.17, 1.02, 0.46, { fingers: [0.1, 0.4, 1], palm: [1, 0, 0], curl: 0.15 })], { crouch: 0.06, spine: [10, 0, 0], smile: 0.3 });
      const { l, r } = jabs(); return hands([L(0.15 - 0.09 * l, 1.34 - 0.03 * l, 0.2 + 0.24 * l, { fingers: [-0.2, 0.3 * (1 - l), 1], palm: [-1 + l, -l, 0], curl: 1 }), R(-0.15 + 0.09 * r, 1.34 - 0.05 * r, 0.2 + 0.24 * r, { fingers: [0.2, 0.3 * (1 - r), 1], palm: [1 - r, -r, 0], curl: 1 })], { crouch: 0.05 + 0.015 * wave(1.3), spine: [8, 0, 14 * (l - r)], neck: [0, 0, -8 * (l - r)] });
    }
    case 'barre': { const t = ((serverNow() / 1000) % 6.4) / 3.2, down2 = Math.max(0, Math.sin(Math.PI * t)), back = Math.max(0, -Math.sin(Math.PI * t)); return hands([L(0.24, 1.0, 0.46, { curl: 0.5 }), R(-0.24, 1.0, 0.46, { curl: 0.5 })], { crouch: 0.17 * down2, kick: -0.55 * back, spine: [5 * back, 0, 0], head: [-4 * back, 0, 0], smile: 0.35 }); }
    case 'sip': { const up = Math.max(0, wave(0.3, p)) ** 2; return hands([R(-0.1 + 0.07 * up, 1.1 + 0.34 * up, 0.3 - 0.12 * up, { fingers: [0.8, 0.1, 0.5], palm: [0.3, 0, -1], curl: 0.6 })]); }
    case 'juggle': { const k = kickNow(who); return hands([L(0.44, 1.14 + 0.05 * k, 0.14, { fingers: [1, 0.1, 0.4], curl: 0.3 }), R(-0.44, 1.12 - 0.04 * k, 0.1, { fingers: [-1, 0.1, 0.4], curl: 0.3 })], { kick: 0.62 * k, spine: [6, 0, 0], neck: [8, 0, 0], head: [10, 0, 0], smile: 0.6 }); }
    case 'strum': return hands([L(0.36 + 0.04 * wave(0.19), 0.98 + 0.01 * wave(0.19), -0.08, { fingers: [-0.5, 0.75, 0.4], palm: [-0.2, 0.5, -1], curl: 0.6 }), R(-0.02, 0.86 + 0.035 * wave(1.6), -0.03, { fingers: [0.9, -0.3, 0.35], palm: [0.1, 0, -1], curl: 0.35 })], { spine: [6, 0, 0], neck: [8, 0, 0], head: [10 + 2 * wave(0.5), 6 * wave(0.12), 0], smile: 0.4 });
    default: return null;
  }
}
/** Left, right, and a breath: how far each fist is out, on the clock both share. */
export function jabs(): { l: number; r: number } {
  const t = (serverNow() / 1000) % 1.7, out = (from: number) => { const u = (t - from) / 0.34; return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 0.7; };
  return { l: Math.max(out(0.05), out(0.8)), r: out(0.4) };
}
/** How often the pedals have gone round. */
export const turns = (): number => ((serverNow() / 1000) * 1.15) % 1;
/** One repetition, 0 to 1 and back, on the clock both share. */
export const beat = (every: number, by = 0): number => 0.5 - 0.5 * Math.cos((((serverNow() / 1000) % every) / every + by) * Math.PI * 2);
/** Hands that need no other body: at a counter, a desk or a table. */
export function soloHands(who: Who): void {
  const body = live.body[who], r = handsFor(who), other = live.body[who === 'me' ? 'partner' : 'me'] ?? body;
  if (body && diving(who)) { body.stretch(); return; }
  if (!body || !r) return;
  const s = spotOf(live.seat[who]), at = s ? { x: s.at[0], z: s.at[2], yaw: s.yaw } : { x: body.at.x, z: body.at.z, yaw: body.at.yaw };
  if (s?.anchor.pose === 'sit') { at.x += Math.sin(at.yaw) * 0.36; at.z += Math.cos(at.yaw) * 0.36; }
  body.touch(r, 1, other!, at);
}
