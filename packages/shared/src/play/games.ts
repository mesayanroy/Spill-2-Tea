import { z } from 'zod';

/**
 * Football and basketball in the games room. One pure function says where a ball flies for a direction and a power.
 * The server uses it to decide, both screens use it to draw, so they can never disagree.
 */
export const GAMES = {
  penalties: { name: 'Penalty shoot-out', shots: 5, alone: 'Take penalties', ask: '{name} dares you to a penalty shoot-out' },
  one_on_one: { name: 'One-on-one', shots: 5, alone: null, ask: '{name} wants to play one-on-one' },
  free_throws: { name: 'Free throws', shots: 5, alone: 'Practise free throws', ask: '{name} bets on five free throws each' },
  three_points: { name: 'Three-point challenge', shots: 5, alone: 'Practise three-pointers', ask: '{name} starts a three-point challenge' },
} as const;
export type GameId = keyof typeof GAMES;
export const isGame = (id: string): id is GameId => Object.hasOwn(GAMES, id);

type P3 = { x: number; y: number; z: number };
/** The goal opens towards +x, the hoop hangs over the east door. Both on the middle line of the room. */
export const GOAL = { x: 20.72, z0: 0.8, z1: 3.2, h: 1.75 }, SPOT = { x: 27.3, z: 2 };
export const RIM = { x: 36.2, y: 2.3, z: 2, r: 0.24, board: 36.58 };
export const BALL = { football: 0.11, basketball: 0.095 } as const;
const G = 9.81, WALL = { z0: 0, z1: 4 }, CEILING = 2.98;
/** Seconds between letting go of the button and the ball leaving, for the swing of a leg or the arms. */
export const WIND_UP = 0.35;

/** What a player sends: where they aim and how long they pressed. Nothing about the result. */
export const ShootMsg = z.object({ a: z.number().finite().min(-6).max(6), b: z.number().finite().min(-6).max(6), power: z.number().finite().min(0).max(1) });
export type ShootMsg = z.infer<typeof ShootMsg>;
export const GuardMsg = z.object({ to: z.enum(['left', 'right', 'up']) });
export type GuardTo = z.infer<typeof GuardMsg>['to'] | '';

type Leg = { t: number; p: P3; v: P3; g: number };
export type Result = '' | 'goal' | 'post' | 'saved' | 'over' | 'wide' | 'swish' | 'rim' | 'bank' | 'short' | 'long' | 'blocked';
export const SCORES = new Set<Result>(['goal', 'swish', 'rim', 'bank']);
export type Flight = { /** Seconds after leaving when it is decided. */ decided: number; result: Result; at: (t: number) => P3; /** Where it crosses the goal line, or passes the defender. */ cross: P3; crossAt: number };

const along = (l: Leg, t: number): P3 => ({ x: l.p.x + l.v.x * t, y: l.p.y + l.v.y * t - 0.5 * l.g * t * t, z: l.p.z + l.v.z * t });
/** Lets a ball bounce on until it lies still. */
function bounce(legs: Leg[], r: number, keep = 0.58): Leg[] {
  for (let i = 0; i < 5; i++) {
    const l = legs.at(-1)!, g = l.g || G, t = (l.v.y + Math.sqrt(Math.max(0, l.v.y ** 2 + 2 * g * (l.p.y - r)))) / g, up = (g * t - l.v.y) * keep;
    legs.push(up < 0.5 || i === 4 ? { t: l.t + t, p: { ...along(l, t), y: r }, v: { x: l.v.x * 0.25, y: 0, z: l.v.z * 0.25 }, g: 0 } : { t: l.t + t, p: { ...along(l, t), y: r }, v: { x: l.v.x * 0.72, y: up, z: l.v.z * 0.72 }, g: G });
    if (!legs.at(-1)!.g) break;
  }
  return legs;
}
const fold = (v: number, lo: number, hi: number) => { const w = hi - lo, m = (((v - lo) % (2 * w)) + 2 * w) % (2 * w); return lo + (m > w ? 2 * w - m : m); };
function path(legs: Leg[], r: number, x: [number, number] = [20.2, 36.6]) {
  return (t: number): P3 => {
    let l = legs[0]!;
    for (const q of legs) if (q.t <= t) l = q;
    const dt = Math.max(0, t - l.t), p = along(l, l.g ? dt : Math.min(1.2, dt) - Math.min(1.2, dt) ** 2 / 2.4); // the last leg rolls out
    return { x: Math.min(x[1] - r, Math.max(x[0] + r, p.x)), y: Math.min(CEILING - r, Math.max(r, p.y)), z: fold(p.z, WALL.z0 + r, WALL.z1 - r) };
  };
}

/** `a` is the place on the goal line across the room, `b` the height, both as the kicker sees them. Too much power lifts the ball. */
export function kick(m: ShootMsg, guard: { to: GuardTo; /** Seconds after the ball left. */ at: number } | null): Flight {
  const r = BALL.football, wild = Math.max(0, m.power - 0.8) / 0.2, y = Math.max(r, m.b) + wild ** 2 * 1.4, zz = m.a + (m.a - SPOT.z) * wild * 0.35;
  const far = SPOT.x - GOAL.x, time = far / (7.5 + 8 * m.power), vy = (y - r + 0.5 * G * time * time) / time, v = { x: -far / time, y: vy, z: (zz - SPOT.z) / time };
  const cross = { x: GOAL.x, y, z: zz }, inside = zz > GOAL.z0 + r && zz < GOAL.z1 - r && y < GOAL.h - r, frame = !inside && zz > GOAL.z0 - r && zz < GOAL.z1 + r && y < GOAL.h + r;
  const result: Result = guard !== null && inside && saves(cross, guard, time) ? 'saved' : inside ? 'goal' : frame ? 'post' : y >= GOAL.h + r ? 'over' : 'wide';
  const go: Leg = { t: 0, p: { x: SPOT.x, y: r, z: SPOT.z }, v, g: G }, vyAt = vy - G * time, legs = [go];
  if (result === 'goal') { const deep = 0.42 / -v.x; legs.push({ t: time + deep, p: { ...along(go, time + deep), y: Math.max(r, along(go, time + deep).y) }, v: { x: 0.5, y: Math.min(0, vyAt) * 0.1, z: v.z * 0.08 }, g: G }); } // the net catches it
  else legs.push({ t: time, p: { ...cross }, v: { x: -v.x * (result === 'saved' ? 0.34 : 0.45), y: result === 'saved' ? 1.4 : vyAt * 0.3, z: (result === 'saved' ? 1.2 : 0.5) * Math.sign(zz - SPOT.z || 1) }, g: G });
  return { decided: time, crossAt: time, cross, result, at: path(bounce(legs, r), r, [GOAL.x - 0.52, 36.6]) };
}
/** What a keeper covers: a step to each side when standing, or a dive that takes 0.45 s to stretch out. Facing the kicker, left is towards +z... of the goal line. */
export function saves(c: P3, guard: { to: GuardTo; at: number }, when: number): boolean {
  const off = c.z - SPOT.z, since = when - guard.at;
  if (!guard.to || since < 0) return Math.abs(off) < 0.36 && c.y < 1.7;
  if (guard.to === 'up') return Math.abs(off) < 0.42 && (since < 0.7 ? c.y > 0.5 : c.y < 1.7);
  const side = guard.to === 'left' ? -1 : 1, k = Math.min(1, since / 0.45), hand = side * 0.98 * k, low = since > 1; // the keeper looks east, so their left is north
  return Math.min(Math.abs(off - hand), Math.abs(off - hand * 0.45)) < 0.34 && c.y < (low ? 0.45 : 1.35);
}

const RELEASE = 2.05, TOP = 2.86;
/** The power that carries exactly to the rim from here. The screen shows it as a green stretch. */
export const sweet = (from: { x: number; z: number }): number => 0.42 + 0.07 * (Math.hypot(RIM.x - from.x, RIM.z - from.z) - 2);
/** How far from `sweet` still goes in, and how long a full press takes. */
export const TOLERANCE = 0.055, FULL_PRESS = 1.6;
/** `a` is how many radians the view is off the line to the rim. The arc is always a good one; the length is the power. */
export function toss(from: { x: number; z: number }, m: ShootMsg, guard: { to: GuardTo; at: number } | null): Flight {
  const r = BALL.basketball, dx = RIM.x - from.x, dz = RIM.z - from.z, far = Math.hypot(dx, dz), dir = Math.atan2(dz, dx) + m.a, f = { x: Math.cos(dir), z: Math.sin(dir) };
  const vy = Math.sqrt(2 * G * (TOP - RELEASE)), time = (vy + Math.sqrt(2 * G * (TOP - RIM.y))) / G, long = (m.power - sweet(from)) * 3.2, reach = Math.max(0.6, far + long), speed = reach / time;
  const go: Leg = { t: 0, p: { x: from.x, y: RELEASE, z: from.z }, v: { x: f.x * speed, y: vy, z: f.z * speed }, g: G }, end = along(go, time);
  const ex = (end.x - RIM.x) * (dx / far) + (end.z - RIM.z) * (dz / far), ez = Math.abs((end.x - RIM.x) * (-dz / far) + (end.z - RIM.z) * (dx / far)), miss = Math.hypot(ex, ez), pass = 0.85 / Math.max(1, speed), cross = along(go, pass);
  if (guard?.to && Math.abs(guard.at + 0.16 - pass) < 0.27) {
    const legs = bounce([go, { t: pass, p: cross, v: { x: -f.x * 1.6, y: 0.4, z: 1.5 * (m.a >= 0 ? 1 : -1) }, g: G }], r);
    return { decided: pass, crossAt: pass, cross, result: 'blocked', at: path(legs, r) };
  }
  const result: Result = miss < 0.13 ? 'swish' : miss < 0.18 ? 'rim' : ex > 0.18 && ex < 0.42 && ez < 0.13 ? 'bank' : ez > 0.2 ? 'wide' : ex < 0 ? 'short' : 'long', legs: Leg[] = [go], down = { x: 0, y: -1.9, z: 0 };
  if (result === 'swish') legs.push({ t: time, p: end, v: down, g: G * 0.5 });
  else if (result === 'rim') legs.push({ t: time, p: end, v: { x: -ex * 1.6, y: 1.5, z: 0 }, g: G }, { t: time + 0.306, p: { x: RIM.x, y: RIM.y, z: RIM.z }, v: down, g: G * 0.5 });
  else if (result === 'bank') legs.push({ t: time, p: { x: RIM.board - r, y: RIM.y + 0.25, z: end.z }, v: { x: (RIM.x - RIM.board + r) / 0.25, y: -0.1, z: (RIM.z - end.z) / 0.25 }, g: 7.2 }, { t: time + 0.25, p: { x: RIM.x, y: RIM.y, z: RIM.z }, v: down, g: G * 0.5 });
  else { const s = Math.sign(end.z - RIM.z || m.a || 1); legs.push({ t: time, p: end, v: result === 'wide' ? { x: -0.7, y: 0.6, z: 1.1 * s } : result === 'short' ? { x: -1.5, y: 1.2, z: 0.5 * s } : { x: -1.9, y: 1.4, z: 0.6 * s }, g: G }); }
  return { decided: time + (result === 'rim' ? 0.3 : result === 'bank' ? 0.25 : 0), crossAt: time, cross: end, result, at: path(bounce(legs, r), r) };
}

/** Places on the floor. The three-point line is 5.2 m from the hoop, as far as the room is wide enough. */
const arc = [0.55, 1.2, 2, 2.8, 3.45].map((q) => ({ x: RIM.x - Math.sqrt(5.2 ** 2 - (q - RIM.z) ** 2), z: q }));
const near = [{ x: 33.1, z: 2 }, { x: 33.7, z: 0.8 }, { x: 33.7, z: 3.2 }, { x: 33.1, z: 1.3 }, { x: 33.1, z: 2.7 }];
const LINE = { x: 32, z: 2 }, east = (p: { x: number; z: number }) => Math.atan2(RIM.x - p.x, RIM.z - p.z);
/** Where the shooter and the other one stand for shot number `n` of a person. */
export function places(game: GameId, n: number): { shooter: { x: number; z: number; yaw: number }; other: { x: number; z: number; yaw: number } } {
  if (game === 'penalties') return { shooter: { x: SPOT.x + 0.5, z: SPOT.z + 0.14, yaw: -Math.PI / 2 }, other: { x: GOAL.x + 0.22, z: SPOT.z, yaw: Math.PI / 2 } };
  const p = game === 'free_throws' ? LINE : (game === 'three_points' ? arc : near)[n % 5]!, yaw = east(p);
  if (game === 'one_on_one') return { shooter: { ...p, yaw }, other: { x: p.x + Math.sin(yaw) * 0.95, z: p.z + Math.cos(yaw) * 0.95, yaw: yaw + Math.PI } };
  return { shooter: { ...p, yaw }, other: { x: 34.6, z: p.z > 2 ? 0.7 : 3.3, yaw: -Math.PI / 2 } };
}

/** The game both see. Times are the server's clock in milliseconds. */
export type GameView = {
  kind: string; a: string; b: string; turn: string; /** Shots taken by each. */ na: number; nb: number; sa: number; sb: number;
  shotAt: number; aim: number; high: number; power: number; guard: string; guardAt: number; result: string; over: number;
};
/** Which ball of their own the one at the ball is on. The count goes up with the result, but they stay where they are until the next ball. */
export const ballOf = (g: GameView): number => (g.turn === g.a ? g.na : g.nb) - (g.result ? 1 : 0);
/** The flight of the shot now in the air. Before it is decided nobody knows of a save. */
export function flightOf(g: GameView): Flight {
  const m = { a: g.aim, b: g.high, power: g.power }, guard = { to: g.guard as GuardTo, at: (g.guardAt - g.shotAt) / 1000 - WIND_UP };
  if (g.kind === 'penalties') return kick(m, g.b ? guard : null);
  return toss(places(g.kind as GameId, ballOf(g)).shooter, m, g.kind === 'one_on_one' ? guard : null);
}
/** Where somebody stands right now in the running game. */
export function standOf(g: GameView, id: string): { x: number; z: number; yaw: number } {
  const p = places(g.kind as GameId, ballOf(g));
  return g.turn === id ? p.shooter : p.other;
}
