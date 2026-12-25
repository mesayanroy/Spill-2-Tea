import { FULL_PRESS, GOAL, spotOf, RIM, SPOT, WIND_UP, flightOf, places, standOf, type Flight, type GameId, type GameView, type GuardTo, type RolePose } from '@s2t/shared';
import { wish } from '../net/session';
import { get } from '../store';
import { live, serverNow } from '../world';

type Who = 'me' | 'partner';
const idOf = (who: Who) => (who === 'me' ? get().memberId ?? '' : live.partnerId);
export const inGame = (): boolean => !!live.game && live.busy.me === 'play';
export const myTurn = (): boolean => inGame() && live.game!.turn === get().memberId;
export const throwing = (g: GameView): boolean => g.kind !== 'penalties';

/** The press on the button, felt at once. The ball itself waits for the server. */
export const press = { from: 0, power: 0, let: 0 };
const pressed = (): number => { const t = ((performance.now() - press.from) / 1000 / FULL_PRESS) % 2; return t > 1 ? 2 - t : t; }; // up and down again
export const powerNow = (): number => (press.from ? pressed() : live.game?.shotAt || performance.now() - press.let < 600 ? press.power : 0);
export function hold(): void {
  const g = live.game;
  if (!g || !myTurn() || g.shotAt || g.over || press.from || onMyWay() || performance.now() - press.let < 600) return;
  press.from = performance.now();
}
export function letGo(): void {
  const g = live.game;
  if (!press.from) return;
  press.power = pressed(); press.from = 0;
  if (!g || !myTurn() || g.shotAt || g.over) return;
  press.let = performance.now();
  const { look, pitch, x, z } = live.me, eye = live.body.me?.eyeHeight ?? 1.6;
  if (throwing(g)) { const off = Math.atan2(RIM.z - z, RIM.x - x) - Math.atan2(Math.cos(look), Math.sin(look)); wish('shoot', { a: -Math.atan2(Math.sin(off), Math.cos(off)), b: 0, power: press.power }); return; }
  const far = (x - GOAL.x) / Math.max(0.2, -Math.sin(look)), clamp = (v: number) => Math.max(-6, Math.min(6, v)); // where my eyes meet the goal line
  wish('shoot', { a: clamp(z + Math.cos(look) * far), b: clamp(eye + Math.tan(pitch) * far), power: press.power });
}
const mine = { to: '' as GuardTo, at: 0 };
export function guardTo(to: 'left' | 'right' | 'up'): void {
  const g = live.game, now = serverNow();
  if (!g?.b || myTurn() || !inGame() || g.over || now - mine.at < 1200 || !['penalties', 'one_on_one'].includes(g.kind)) return;
  mine.to = g.kind === 'penalties' ? to : 'up'; mine.at = now;
  wish('guard', { to });
}

/** The ball in the air, or null while it waits. */
let known = { key: '', flight: null as Flight | null };
export function flight(): { f: Flight; t: number } | null {
  const g = live.game;
  if (!g?.shotAt) return null;
  const key = [g.shotAt, g.guard, g.guardAt].join(), t = (serverNow() - g.shotAt) / 1000 - WIND_UP;
  if (known.key !== key) known = { key, flight: flightOf(g) };
  return known.flight ? { f: known.flight, t } : null;
}
/** What the one in the way does, and for how long already. */
function guarding(who: Who): { to: GuardTo; t: number } | null {
  const g = live.game!, now = serverNow(), own = who === 'me' && now - mine.at < 1300 ? mine : null, to = own?.to || (g.guard as GuardTo), at = own?.at || g.guardAt;
  return to && now - at < 1500 ? { to, t: (now - at) / 1000 } : null;
}

const glide = { me: { key: '', from: { x: 0, z: 0 }, at: 0, yaw: 0, end: 0 }, partner: { key: '', from: { x: 0, z: 0 }, at: 0, yaw: 0, end: 0 } };
/** Still on the way to my place for this ball. */
export const onMyWay = (): boolean => serverNow() < glide.me.end;
/** Where somebody is during a game. Between two balls they walk to their next place. */
export function spotInGame(who: Who, now: { x: number; z: number; yaw?: number }): { x: number; z: number; yaw: number; speed: number; lift: number; tilt: number } {
  const g = live.game!, to = standOf(g, idOf(who)), k = glide[who], key = `${to.x} ${to.z}`, t = serverNow();
  if (k.key !== key) { k.key = key; k.from = { x: now.x, z: now.z }; k.at = t; k.yaw = now.yaw ?? to.yaw; k.end = 0; }
  const dx = to.x - k.from.x, dz = to.z - k.from.z, far = Math.hypot(dx, dz), time = Math.min(1.7, Math.max(0.4, far / 2.1)), q = Math.min(1, (t - k.at) / 1000 / time);
  if (q < 1 && far > 0.15) {
    k.end = k.at + time * 1000;
    const turn = (from: number, into: number, w: number) => { const s = Math.min(1, Math.max(0, w)); return from + Math.atan2(Math.sin(into - from), Math.cos(into - from)) * s * s * (3 - 2 * s); };
    const way = far < 1 ? to.yaw : Math.atan2(dx, dz); // a short way is a side step
    return { x: k.from.x + dx * q, z: k.from.z + dz * q, yaw: turn(turn(k.yaw, way, (q * time) / 0.35), to.yaw, 1 - ((1 - q) * time) / 0.45), speed: Math.min(2.6, far / time), lift: 0, tilt: 0 };
  }
  const me = g.turn === idOf(who), w = me ? null : guarding(who), out = { ...to, speed: 0, lift: 0, tilt: 0 };
  if (w?.to === 'up') out.lift = 0.42 * Math.max(0, Math.sin(Math.min(1, w.t / 0.62) * Math.PI));
  else if (w) { // the keeper looks east, so their own left is north
    const s = w.to === 'left' ? 1 : -1, reach = Math.min(1, w.t / 0.45), back = Math.max(0, (w.t - 1) / 0.5), e = (1 - (1 - reach) ** 2) * (1 - back);
    out.z += s * 0.5 * e; out.tilt = s * 0.92 * e; // the feet slip away under a body that leans out to the post
    out.lift = 0.16 * Math.sin(Math.PI * reach) * (1 - back);
  }
  if (me && throwing(g)) { const f = flight(); if (f) out.lift = 0.16 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (f.t + 0.22) / 0.5)) * Math.PI)); }
  if (me && !throwing(g)) { const f = flight(); if (f) out.x += -0.32 * Math.min(1, Math.max(0, (f.t + WIND_UP) / WIND_UP)); } // one step into the ball
  return out;
}

const calm: RolePose = { at: [0, 0, 0], yaw: 0, clip: 'idle', spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], contacts: [] };
type C = RolePose['contacts'][number];
const L = (x: number, y: number, z: number, more: Partial<C> = {}): C => ({ hand: 'L', to: 'space', offset: [x, y, z], fingers: [0, 1, 0.3], palm: [0, 0, 1], ...more });
const R = (x: number, y: number, z: number, more: Partial<C> = {}): C => ({ hand: 'R', to: 'space', offset: [x, y, z], fingers: [0, 1, 0.3], palm: [0, 0, 1], ...more });
const mix = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));
/** 0 holding the ball at the chest, 1 arms up. */
const raised = { me: 0, partner: 0 };
export function poseInGame(who: Who): RolePose | null {
  const g = live.game!, me = g.turn === idOf(who), f = flight(), lift = spotInGame(who, live.body[who]?.at ?? { x: 0, z: 0 });
  if (lift.speed) return null;
  if (g.over) { const won = (idOf(who) === g.a ? g.sa - g.sb : g.sb - g.sa) > 0, w = Math.sin(serverNow() / 140) * 0.05; return won ? { ...calm, smile: 0.9, contacts: [L(0.3, 1.85 + w, 0.1, { curl: 0.8 }), R(-0.3, 1.85 - w, 0.1, { curl: 0.8 })] } : { ...calm, smile: 0.6 }; }
  if (me && throwing(g)) {
    const t = f ? f.t : -9, up = (raised[who] = f ? mix(0.35, 1, (t + WIND_UP) / WIND_UP) : who === 'me' && press.from ? Math.min(0.35, raised[who] + 0.03) : Math.max(0, raised[who] - 0.03));
    if (t > 0.9) return { ...calm, smile: SCORED(g) ? 0.9 : 0.2 };
    const y = mix(1.12, 1.98, up) + lift.lift, z = mix(0.3, 0.2, up) + (t > 0 ? 0.12 : 0), open = t > 0 ? 0.06 : 0;
    return { ...calm, crouch: f ? 0 : 0.1 * (up / 0.35), contacts: [L(0.1 + open, y - 0.02, z, { palm: [-1, 0, 0.3], curl: 0.1 }), R(-0.09 - open, y, z - 0.03, { fingers: t > 0 ? [0, 0.1, 1] : [0, 1, 0.1], palm: t > 0 ? [0, -1, 0] : [0.3, 0.2, 1], curl: 0.1 })] };
  }
  if (me) { // a kick: the leg goes back, through the ball and up
    const t = f ? f.t : -9, k = t < -WIND_UP ? 0 : t < -0.1 ? -Math.sin(((t + WIND_UP) / 0.25) * Math.PI * 0.5) : t < 0.12 ? mix(-1, 1.15, (t + 0.1) / 0.22) : mix(1.15, 0, (t - 0.12) / 0.45);
    return { ...calm, kick: k, spine: [k < 0 ? -4 : 8 * k, 0, -12 * k], smile: SCORED(g) && t > 0.9 ? 0.9 : 0.3, contacts: f && t < 0.7 ? [L(0.42 + 0.12 * k, 1.2 + 0.1 * k, 0.12 + 0.2 * k, { fingers: [1, 0, 0.4], palm: [0, -1, 0], curl: 0.3 }), R(-0.4, 1.1, 0.02 - 0.25 * k, { fingers: [-1, 0, 0], palm: [0, -1, 0], curl: 0.3 })] : [] };
  }
  if (g.kind === 'penalties') {
    const w = guarding(who), sway = 0.03 * Math.sin(serverNow() / 260);
    if (w?.to === 'up') return { ...calm, contacts: [L(0.16, 2.0 + lift.lift, 0.12), R(-0.16, 2.0 + lift.lift, 0.12)] };
    if (w) return null; // both arms reach out along the dive, see `diving`
    return { ...calm, crouch: 0.14, spine: [16, 0, 0], neck: [-6, 0, 0], head: [-8, 0, 0], contacts: [L(0.48, 0.98 + sway, 0.3, { fingers: [0.5, 0.4, 0.8], palm: [0, 0, 1] }), R(-0.48, 0.98 - sway, 0.3, { fingers: [-0.5, 0.4, 0.8], palm: [0, 0, 1] })] };
  }
  if (g.kind === 'one_on_one') {
    const w = guarding(who), up = w ? Math.sin(Math.min(1, w.t / 0.62) * Math.PI) : 0;
    return { ...calm, crouch: w ? 0 : 0.1, contacts: [L(0.2, mix(1.45, 2.05, up) + lift.lift, 0.2), R(-0.2, mix(1.45, 2.05, up) + lift.lift, 0.2)] };
  }
  return { ...calm, smile: 0.45 };
}
const SCORED = (g: GameView) => ['goal', 'swish', 'rim', 'bank'].includes(g.result);
/** In a dive both hands stretch out over the head, whichever way the body lies. */
export const diving = (who: Who): boolean => !!live.game && live.busy[who] === 'play' && live.game.kind === 'penalties' && live.game.turn !== idOf(who) && ['left', 'right'].includes(guarding(who)?.to ?? '');

/** Keeping the ball up, alone or from one to the other. Both screens count the touches by the house clock. */
const UP = { me: 0.74, two: 1.12 }, LOW = 0.36;
const together = (): boolean => live.pair?.action === 'juggle' && !live.pair.stopAt && serverNow() > live.pair.startAt;
export const juggling = (): boolean => together() || live.busy.me === 'juggle' || live.busy.partner === 'juggle';
/** The foot under the ball, 0 resting and 1 at its highest. */
export function kickNow(who: Who): number {
  const two = together(), long = two ? UP.two : UP.me, t = serverNow() / 1000 / long, n = Math.round(t), near = (t - n) * long;
  if (two && (n % 2 === 0) !== live.seat[who].endsWith('/a')) return 0;
  return Math.exp(-((near / 0.12) ** 2)) - 0.16 * Math.exp(-(((near + 0.26) / 0.08) ** 2));
}
function keptUp(): { x: number; y: number; z: number; held: null; touch: number } | null {
  const two = together(), who = two ? 'me' : live.busy.me === 'juggle' ? 'me' : live.busy.partner === 'juggle' ? 'partner' : null;
  if (!who) return null;
  const foot = (seat: string) => { const s = spotOf(seat); if (!s) return null; const [f, l] = [0.5, -0.09]; return { x: s.at[0] + Math.sin(s.yaw) * f + Math.cos(s.yaw) * l, z: s.at[2] + Math.cos(s.yaw) * f - Math.sin(s.yaw) * l }; };
  const long = two ? UP.two : UP.me, t = serverNow() / 1000 / long, n = Math.floor(t), u = t - n, a = foot(two ? 'turf/a' : live.seat[who]), b = two ? foot('turf/b') : a;
  if (!a || !b) return null;
  const [p, q] = n % 2 ? [b, a] : [a, b];
  return { x: p.x + (q.x - p.x) * u, y: LOW + 0.5 * 9.81 * long * long * u * (1 - u), z: p.z + (q.z - p.z) * u, held: null, touch: n };
}

/** Where the ball lies or is held while nobody throws. `touch` counts the feet it has met. */
export function ballAt(kind: 'football' | 'basketball'): { x: number; y: number; z: number; held: Who | null; touch?: number } {
  const up = kind === 'football' && !live.game ? keptUp() : null;
  if (up) return up;
  const g = live.game, here = !!g && (kind === 'football') === (g.kind === 'penalties'), f = here ? flight() : null;
  if (here && f && f.t >= 0) return { ...f.f.at(f.t), held: null };
  if (here && kind === 'basketball' && !g.over) return { x: 0, y: 0, z: 0, held: g.turn === get().memberId ? 'me' : 'partner' };
  return kind === 'football' ? { x: SPOT.x, y: 0.11, z: SPOT.z, held: null } : { x: places('free_throws' as GameId, 0).shooter.x + 0.5, y: 0.095, z: 2.6, held: null };
}
