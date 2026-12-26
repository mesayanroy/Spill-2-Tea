import * as THREE from 'three';

type V3 = readonly [number, number, number];
export type Quad = 'dog' | 'cat' | 'cow';
/** Rows of the bones' matrices, three by four numbers each, frame after frame. `metres` is how far one round of it goes. */
export type Moves = { rows: Float32Array; frames: number; seconds: number; metres: number };
/** The bones of everything on four legs. Legs have four each: shoulder or hip, elbow or knee, wrist or heel, foot. */
export const BONE = { hips: 0, loin: 1, chest: 2, neck: 3, nape: 4, head: 5, jaw: 6, earL: 7, earR: 8, tail: 9, frontL: 13, frontR: 17, hindL: 21, hindR: 25 } as const;
export const BONES = 29;
/** The bones of everything that flies. A wing is either folded or spread: the other one shrinks to nothing. */
export const WING = { body: 0, head: 1, tail: 2, armL: 3, tipL: 4, armR: 5, tipR: 6, folded: 7, legL: 8, legR: 9 } as const;

type Leg = readonly [V3, V3, V3, V3];
type Step = { /** Metres of one stride. */ stride: number; /** How much of it a foot is on the ground. */ down: number; lift: number; bob: number; /** When each foot comes down: left hind, left front, right hind, right front. */ at: readonly [number, number, number, number] };
export type Rig = {
  hips: V3; loin: V3; chest: V3; neck: V3; nape: V3; head: V3; jaw: V3; ear: V3; tail: readonly [V3, V3, V3, V3]; front: Leg; hind: Leg; mouth: V3; walk: Step; run: Step;
  lie: { drop: number; pitch: number; front: readonly [y: number, z: number, x: number, turn: number]; hind: readonly [y: number, z: number, x: number, turn: number]; neck: number; tail: number };
};
const AMBLE = [0, 0.25, 0.5, 0.75] as const, TROT = [0, 0.5, 0.5, 0] as const;
/** Where the bones of a standing animal begin, on its left side, in metres. */
export const RIGS: Record<Quad, Rig> = {
  dog: {
    hips: [0, 0.47, -0.2], loin: [0, 0.47, -0.02], chest: [0, 0.46, 0.13], neck: [0, 0.47, 0.22], nape: [0, 0.545, 0.29], head: [0, 0.625, 0.355], jaw: [0, 0.6, 0.4], ear: [0.034, 0.672, 0.352], tail: [[0, 0.49, -0.275], [0, 0.545, -0.35], [0, 0.625, -0.385], [0, 0.7, -0.36]],
    front: [[0.062, 0.4, 0.2], [0.064, 0.285, 0.13], [0.058, 0.115, 0.15], [0.058, 0.035, 0.158]], hind: [[0.062, 0.43, -0.2], [0.072, 0.29, -0.125], [0.062, 0.15, -0.275], [0.062, 0.035, -0.25]], mouth: [0, 0.59, 0.54],
    walk: { stride: 0.52, down: 0.62, lift: 0.055, bob: 0.006, at: AMBLE }, run: { stride: 0.95, down: 0.36, lift: 0.09, bob: 0.02, at: TROT },
    lie: { drop: -0.275, pitch: 0.03, front: [0.022, 0.37, 0.07, -1.5], hind: [0.022, -0.07, 0.125, -1.42], neck: 0.05, tail: 1.5 },
  },
  cat: {
    hips: [0, 0.235, -0.125], loin: [0, 0.23, -0.01], chest: [0, 0.225, 0.08], neck: [0, 0.232, 0.13], nape: [0, 0.262, 0.165], head: [0, 0.292, 0.195], jaw: [0, 0.27, 0.215], ear: [0.026, 0.322, 0.198], tail: [[0, 0.24, -0.17], [0, 0.285, -0.225], [0, 0.35, -0.25], [0, 0.415, -0.245]],
    front: [[0.034, 0.2, 0.115], [0.036, 0.14, 0.075], [0.031, 0.058, 0.088], [0.031, 0.018, 0.092]], hind: [[0.036, 0.215, -0.125], [0.042, 0.145, -0.075], [0.034, 0.075, -0.155], [0.034, 0.018, -0.14]], mouth: [0, 0.262, 0.27],
    walk: { stride: 0.32, down: 0.62, lift: 0.028, bob: 0.003, at: AMBLE }, run: { stride: 0.58, down: 0.36, lift: 0.045, bob: 0.01, at: TROT },
    lie: { drop: -0.135, pitch: 0.02, front: [0.013, 0.2, 0.034, -1.5], hind: [0.013, -0.04, 0.07, -1.42], neck: -0.05, tail: 1.75 },
  },
  cow: {
    hips: [0, 1.12, -0.52], loin: [0, 1.12, -0.05], chest: [0, 1.08, 0.36], neck: [0, 1.12, 0.6], nape: [0, 1.27, 0.84], head: [0, 1.41, 1.03], jaw: [0, 1.31, 1.09], ear: [0.1, 1.415, 1.0], tail: [[0, 1.16, -0.8], [0, 0.92, -0.865], [0, 0.66, -0.87], [0, 0.44, -0.865]],
    front: [[0.17, 0.92, 0.5], [0.175, 0.71, 0.365], [0.155, 0.42, 0.425], [0.15, 0.12, 0.4]], hind: [[0.16, 0.97, -0.5], [0.2, 0.72, -0.35], [0.165, 0.5, -0.68], [0.16, 0.12, -0.625]], mouth: [0, 1.11, 1.35],
    walk: { stride: 1.12, down: 0.64, lift: 0.13, bob: 0.012, at: AMBLE }, run: { stride: 1.6, down: 0.42, lift: 0.17, bob: 0.035, at: TROT },
    lie: { drop: -0.56, pitch: 0, front: [0.085, 0.33, 0.2, 1.62], hind: [0.075, -0.2, 0.3, -1.5], neck: 0, tail: 0.12 },
  },
};
/** Metres a second at which feet do not slide. For who walks or runs, `t` is metres gone divided by this. */
export const PACE = { dog: { walk: 0.95, run: 2.7 }, cat: { walk: 0.55, run: 1.8 }, cow: { walk: 0.8, run: 2.4 }, pigeon: { walk: 0.3, run: 0.6 } } as const;

const X = new THREE.Vector3(1, 0, 0), v = (p: V3, side = 1) => new THREE.Vector3(p[0] * side, p[1], p[2]), TAU = Math.PI * 2;
const ease = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Up and down again around `at`, over `wide` on either side, in a round from 0 to 1. */
const once = (u: number, at: number, wide: number) => { const d = Math.abs(((u - at + 1.5) % 1) - 0.5) / wide; return d < 1 ? 0.5 + 0.5 * Math.cos(d * Math.PI) : 0; };
function store(rows: Float32Array, f: number, bones: readonly THREE.Matrix4[]): void {
  bones.forEach(({ elements: e }, j) => { const r = (f * bones.length + j) * 12; for (let c = 0; c < 4; c++) { rows[r + c] = e[c * 4]!; rows[r + 4 + c] = e[c * 4 + 1]!; rows[r + 8 + c] = e[c * 4 + 2]!; } });
}
/** A bone turned about its own beginning, on top of what the bone before it does: -1 is none. */
function bend(m: readonly THREE.Matrix4[], to: number, from: number, p: V3, x: number, y = 0, z = 0): void {
  m[to]!.makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ')); const at = v(p), e = m[to]!.elements, moved = at.clone().applyMatrix4(m[to]!);
  e[12] = at.x - moved.x; e[13] = at.y - moved.y; e[14] = at.z - moved.z; if (from >= 0) m[to]!.premultiply(m[from]!);
}
/** A leg from the trunk to where its foot is. `cannon` and `foot` turn the last two bones away from how they stand. */
function reach(m: readonly THREE.Matrix4[], first: number, trunk: number, rest: Leg, side: number, goal: THREE.Vector3, cannon: number, foot: number, front: boolean): void {
  const R = rest.map((p) => v(p, side)), P0 = R[0]!.clone().applyMatrix4(m[trunk]!), P3 = goal.clone(), P2 = P3.clone().sub(R[3]!.clone().sub(R[2]!).applyAxisAngle(X, cannon)), l1 = R[0]!.distanceTo(R[1]!), l2 = R[1]!.distanceTo(R[2]!), most = (l1 + l2) * 0.995, D = P2.clone().sub(P0);
  if (D.length() > most) { D.setLength(most); P2.copy(P0).add(D); P3.sub(P2).setLength(R[3]!.distanceTo(R[2]!)).add(P2); }
  const d = D.length(), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), way = new THREE.Vector3(0, 0, front ? -1 : 1), n = D.clone().normalize(); way.addScaledVector(n, -way.dot(n)).normalize();
  const P1 = P0.clone().addScaledVector(n, a).addScaledVector(way, Math.sqrt(Math.max(0, l1 * l1 - a * a))), P = [P0, P1, P2, P3], q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 4; i++) {
    if (i < 3) q.setFromUnitVectors(R[i + 1]!.clone().sub(R[i]!).normalize(), P[i + 1]!.clone().sub(P[i]!).normalize()); else q.setFromAxisAngle(X, foot);
    m[first + i]!.compose(P[i]!, q, one).multiply(new THREE.Matrix4().makeTranslation(-R[i]!.x, -R[i]!.y, -R[i]!.z));
  }
}

export type QuadAct = 'walk' | 'run' | 'stand' | 'lie' | 'eat';
/** Everything one kind of animal does in an act, worked out once. */
export function quad(kind: Quad, act: QuadAct): Moves {
  const g = RIGS[kind], tall = g.chest[1], step = act === 'walk' ? g.walk : act === 'run' ? g.run : null, frames = step ? 24 : act === 'eat' ? 48 : 96, seconds = step ? 0 : act === 'eat' ? 4 : 8, rows = new Float32Array(frames * BONES * 12), m = Array.from({ length: BONES }, () => new THREE.Matrix4()), B = BONE, cow = kind === 'cow', cat = kind === 'cat';
  const neck = (down: number, yaw: number, nod: number, tilt = 0) => { bend(m, B.neck, B.chest, g.neck, down * 0.6, yaw * 0.35); bend(m, B.nape, B.neck, g.nape, down * 0.45, yaw * 0.3); bend(m, B.head, B.nape, g.head, nod, yaw * 0.4, tilt); };
  for (let f = 0; f < frames; f++) {
    const u = f / frames, w = TAU * u, low = act === 'lie' ? g.lie : null, breath = Math.sin(w * 4);
    // The trunk
    let y: number, pitch = 0, roll = 0, sway = 0;
    if (step) { const run = act === 'run'; y = -tall * 0.012 + step.bob * Math.cos(2 * w - (run ? 2.6 : 0.6)); pitch = (run ? 0.018 : 0.012) * Math.sin(2 * w + 0.4); roll = (run ? 0 : 0.028) * Math.sin(w - 0.6); sway = (run ? 0.03 : 0.07) * Math.sin(w - 0.3); }
    else if (low) { y = low.drop + tall * 0.004 * breath; pitch = low.pitch; } else y = -tall * 0.006 + tall * 0.0025 * breath;
    if (act === 'eat') { pitch += cow ? 0.1 : 0.07; y -= cow ? 0.05 : 0; }
    bend(m, B.loin, -1, g.loin, pitch, 0, roll); m[B.loin]!.elements[13]! += y;
    bend(m, B.hips, B.loin, g.hips, 0, sway, roll); bend(m, B.chest, B.loin, g.chest, 0, -sway * 0.6, -roll * 0.5);
    // Neck and head
    if (act === 'eat') {
      let a = 0, b = 2.2; const food = cow ? 0.05 + 0.05 * once(u, 0.75, 0.2) : 0.025 + (cat ? 0.02 : 0.04) * once(u, 0.7, 0.18), side = cow ? 0.16 * Math.sin(w) : 0.1 * Math.sin(w);
      for (let i = 0; i < 18; i++) { const mid = (a + b) / 2; neck(mid, side, -mid * (cow ? 0.6 : 0.42)); if (v(g.mouth).applyMatrix4(m[B.head]!).y > food) a = mid; else b = mid; }
      bend(m, B.jaw, B.head, g.jaw, 0.1 - 0.1 * Math.cos(w * (cow ? 5 : 12)), cow ? 0.05 * Math.sin(w * 5) : 0);
    } else if (step) { const nod = (cow ? 0.05 : 0.035) * Math.sin(2 * w + 1.2); neck((act === 'run' ? 0.12 : cat ? 0.3 : cow ? 0.16 : 0.1) + nod, sway * 0.6, -nod * 0.7 - (cat ? 0.2 : 0)); bend(m, B.jaw, B.head, g.jaw, act === 'run' && kind === 'dog' ? 0.24 : 0); }
    else {
      const look = 0.75 * once(u, 0.22, 0.2) - 0.6 * once(u, 0.68, 0.17), calm = low ? 0.5 : 1;
      neck((low?.neck ?? (cow ? 0.12 : 0)) + 0.02 * breath + (cow ? 0.05 : 0.1) * once(u, 0.68, 0.2), look * (cow ? 0.7 : 1) * calm, cow ? 0.03 : 0.04 * Math.sin(w), kind === 'dog' ? 0.14 * once(u, 0.24, 0.12) : 0);
      const chew = cow ? 1 - once(u, 0.98, 0.1) : 0; bend(m, B.jaw, B.head, g.jaw, chew * (0.07 - 0.07 * Math.cos(w * 9)) + (kind === 'dog' && !low ? 0.09 + 0.025 * Math.sin(w * 20) : 0), chew * 0.07 * Math.sin(w * 9));
    }
    const flick = act === 'run' ? 0 : once(u, 0.4, 0.03) + once(u, 0.47, 0.03) + 0.6 * once(u, 0.86, 0.035), back = act === 'run' ? -0.35 : 0;
    bend(m, B.earL, B.head, g.ear, back, 0, (cow ? 0.5 : -0.3) * flick + (cow ? 0.08 * Math.sin(w * 2) : 0)); bend(m, B.earR, B.head, [-g.ear[0], g.ear[1], g.ear[2]], back, 0, (cow ? -0.5 : 0.3) * once(u, 0.55, 0.04) - (cow ? 0.08 * Math.sin(w * 2 + 1) : 0));
    // Tail
    const wag = cow ? (step ? 0.12 * Math.sin(w) : 0.7 * once(u, 0.3, 0.1) - 0.6 * once(u, 0.45, 0.1) + 0.5 * once(u, 0.82, 0.09)) : cat ? 0.2 * Math.sin(w * (step ? 1 : 2)) : step ? 0.22 * Math.sin(2 * w) : low ? 0.3 * once(u, 0.5, 0.1) : 0.5 * Math.sin(w * 18) * ease(0.05, 0.15, u) * (1 - ease(0.45, 0.6, u)), hang = low ? -low.tail : act === 'run' && !cow ? -0.35 : 0;
    for (let i = 0; i < 4; i++) { const p = g.tail[i]!, lag = cow ? wag * (0.5 + i * 0.22) : cat ? 0.25 * Math.sin(w * (step ? 1 : 2) - i * 0.9) : wag * 0.6; bend(m, B.tail + i, i ? B.tail + i - 1 : B.hips, p, i ? (low ? (cow ? 0 : i === 1 ? 0.12 : 0.28) : 0) : hang, cow ? 0 : lag + (low && !cow ? 0.42 : 0), cow ? lag : 0); }
    // Legs
    for (const [i, first] of ([B.hindL, B.frontL, B.hindR, B.frontR] as const).entries()) {
      const front = i % 2 === 1, side = i < 2 ? 1 : -1, rest = front ? g.front : g.hind, goal = v(rest[3], side); let cannon = 0, foot = 0;
      if (step) {
        const p = (u - step.at[i]! + 1) % 1, A = (step.stride * step.down) / 2; let z: number;
        if (p < step.down) { const late = ease(0.72, 1, p / step.down); z = A - step.stride * p; goal.y += late * tall * 0.022; foot = 0.45 * late; cannon = 0.12 * late; }
        else {
          const q = (p - step.down) / (1 - step.down), q2 = q * q, q3 = q2 * q, s = -step.stride * (1 - step.down), arc = Math.sin(Math.PI * q ** 0.85) ** 1.4;
          z = (2 * q3 - 3 * q2 + 1) * -A + (q3 - 2 * q2 + q) * s + (3 * q2 - 2 * q3) * A + (q3 - q2) * s;
          goal.y += step.lift * arc + tall * 0.022 * (1 - ease(0, 0.4, q)); const tuck = Math.sin(Math.PI * Math.min(1, q ** 0.8 * 1.02)); cannon = 0.12 * (1 - ease(0, 0.3, q)) + (front ? 1.05 : 0.75) * tuck * (act === 'run' ? 1.15 : 1); foot = 0.45 * (1 - ease(0.1, 0.5, q)) + 0.75 * tuck - 0.12 * once(q, 0.94, 0.1);
        }
        goal.z += z; goal.x *= 1 - 0.18 * (act === 'run' ? 1 : 0.6); cannon -= (z / tall) * 0.75;
      } else if (low) { const [ly, lz, lx, turn] = front ? low.front : low.hind; goal.set(lx * side, ly, lz + (side > 0 ? 0 : -0.05 * tall)); cannon = turn; foot = front && cow ? 1.45 : 0; }
      else if (act === 'eat' && front) goal.z += side * tall * 0.07; else if (!front) goal.z += side * tall * 0.035;
      reach(m, first, front ? B.chest : B.hips, rest, side, goal, cannon, foot, front);
    }
    store(rows, f, m);
  }
  return { rows, frames, seconds, metres: step?.stride ?? 0 };
}

export type BirdAct = 'walk' | 'stand' | 'lie' | 'eat' | 'fly' | 'glide';
export type Flier = { neck: V3; tail: V3; wing: V3; tip: V3; leg: V3; /** How far it leans when it stands. */ lean: number; stride: number; lift: number; beat: number };
/** A bird in an act. The body is built level, as it flies. */
export function bird(g: Flier, act: BirdAct): Moves {
  const n = 10, air = act === 'fly' || act === 'glide', frames = act === 'fly' ? 16 : act === 'glide' ? 1 : act === 'walk' ? 16 : 64, seconds = act === 'fly' ? 1 : act === 'walk' ? 0 : act === 'glide' ? 1 : 5, rows = new Float32Array(frames * n * 12), m = Array.from({ length: n }, () => new THREE.Matrix4()), W = WING, none = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4);
  for (let f = 0; f < frames; f++) {
    const u = f / frames, w = TAU * u, root = m[W.body]!; root.identity();
    if (air) {
      const a = act === 'glide' ? 0.1 : 0.16 + g.beat * Math.sin(w), b = act === 'glide' ? 0.06 : g.beat * 0.75 * Math.sin(w - 1.1) - 0.1, twist = act === 'glide' ? 0 : -0.28 * Math.cos(w);
      root.elements[13] = act === 'fly' ? -0.03 * g.beat * Math.sin(w + 0.5) : 0;
      bend(m, W.head, W.body, g.neck, 0); bend(m, W.tail, W.body, g.tail, act === 'fly' ? 0.06 * Math.sin(w) : 0.02);
      bend(m, W.armL, W.body, g.wing, twist, 0, a); bend(m, W.tipL, W.armL, g.tip, twist * 0.6, 0, b); bend(m, W.armR, W.body, [-g.wing[0], g.wing[1], g.wing[2]], twist, 0, -a); bend(m, W.tipR, W.armR, [-g.tip[0], g.tip[1], g.tip[2]], twist * 0.6, 0, -b);
      m[W.folded]!.copy(none); m[W.legL]!.copy(none); m[W.legR]!.copy(none);
    } else {
      const peck = act === 'eat' ? once(u, 0.2, 0.07) + once(u, 0.42, 0.07) + once(u, 0.58, 0.06) : 0, stoop = act === 'eat' ? 0.45 : 0, y = act === 'lie' ? -g.leg[1] * 0.9 : act === 'walk' ? g.lift * 0.12 * Math.cos(2 * w) : 0, lean = -g.lean + stoop * 0.7 + peck * 0.35 + (act === 'lie' ? 0.2 : 0);
      bend(m, W.body, -1, g.leg, lean, act === 'walk' ? 0.05 * Math.sin(w) : 0, act === 'walk' ? 0.05 * Math.sin(w) : 0); root.elements[13]! += y;
      // The head stands still in the world while the body walks on under it, then jumps ahead.
      const jump = (u * 2) % 1, held = act === 'walk' ? g.stride * 0.25 * (jump < 0.62 ? 0.5 - jump / 0.62 : -0.5 + ease(0.62, 1, jump)) : 0, look = act === 'stand' || act === 'lie' ? 0.9 * (ease(0.1, 0.13, u) - ease(0.3, 0.33, u)) - 0.8 * (ease(0.52, 0.55, u) - ease(0.78, 0.81, u)) : 0;
      bend(m, W.head, W.body, g.neck, g.lean * 0.9 + stoop * 0.6 + peck * 0.75, look); m[W.head]!.elements[14]! += held; m[W.head]!.elements[13]! += act === 'lie' ? -0.012 : 0;
      bend(m, W.tail, W.body, g.tail, g.lean * 0.25); m[W.folded]!.copy(root); for (const k of [W.armL, W.tipL, W.armR, W.tipR]) m[k]!.copy(none);
      for (const [k, side] of [[W.legL, 1], [W.legR, -1]] as const) {
        const p = (u + (side > 0 ? 0 : 0.5)) % 1, down = p < 0.6, z = act === 'walk' ? (down ? 0.3 - p : -0.3 + 0.6 * ease(0, 1, (p - 0.6) / 0.4)) * g.stride : 0, hip: V3 = [g.leg[0] * side, g.leg[1], g.leg[2]];
        if (act === 'lie') m[k]!.copy(none); else { bend(m, k, -1, hip, -Math.atan2(z, g.leg[1]) + (down ? 0 : 0.5 * Math.sin((Math.PI * (p - 0.6)) / 0.4))); m[k]!.elements[13]! += y + (down ? 0 : g.lift * Math.sin((Math.PI * (p - 0.6)) / 0.4)); }
      }
    }
    store(rows, f, m);
  }
  return { rows, frames, seconds, metres: act === 'walk' ? g.stride : 0 };
}
export type Wings = 'pigeon' | 'kite' | 'crow' | 'egret' | 'parrot';
/** Pigeons live on the ground and stand on their feet. The others are only ever seen in the sky: their middle is at 0. */
export const FLIERS: Record<Wings, Flier> = {
  pigeon: { neck: [0, 0.14, 0.07], tail: [0, 0.128, -0.1], wing: [0.034, 0.15, 0.04], tip: [0.15, 0.15, 0.045], leg: [0.021, 0.082, -0.002], lean: 0.42, stride: 0.15, lift: 0.02, beat: 0.85 },
  kite: { neck: [0, 0.01, 0.13], tail: [0, 0, -0.15], wing: [0.045, 0.03, 0.05], tip: [0.36, 0.03, 0.09], leg: [0.03, 0, 0], lean: 0, stride: 1, lift: 0, beat: 0.42 },
  crow: { neck: [0, 0.01, 0.09], tail: [0, 0, -0.11], wing: [0.035, 0.025, 0.04], tip: [0.21, 0.025, 0.06], leg: [0.02, 0, 0], lean: 0, stride: 1, lift: 0, beat: 0.6 },
  egret: { neck: [0, 0.01, 0.1], tail: [0, 0, -0.1], wing: [0.035, 0.02, 0.04], tip: [0.24, 0.02, 0.06], leg: [0.02, 0, 0], lean: 0, stride: 1, lift: 0, beat: 0.5 },
  parrot: { neck: [0, 0.005, 0.05], tail: [0, 0, -0.05], wing: [0.02, 0.012, 0.025], tip: [0.095, 0.012, 0.035], leg: [0.01, 0, 0], lean: 0, stride: 1, lift: 0, beat: 0.75 },
};
