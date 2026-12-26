import { FLIERS, WING as W, type Wings } from '../gait';
import type { Paint } from './beasts';
import { Clay, type Skin, type V3 } from './clay';

/** A flat part made of rows of points, seen from both sides. */
export type Sheet = { rows: V3[][]; bones: (p: V3) => [number, number, number]; paint: (u: number, w: number) => readonly [number, number, number, number] };
export type Bird = { parts: { skin: Skin; paint: Paint; /** A folded wing, which may have bars on it. */ folded?: boolean }[]; sheets: Sheet[]; eyes: { at: V3; r: number; look: V3 }; bone: number };
const other = (b: number) => (b === W.legL ? W.legR : b);
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const BEAK = 1, LEG = 2, HIDE = 0;

/**
 * A spread wing on both sides: out to `half`, `chord` deep, swept back at the end by `sweep`, with `fingers` of long feathers at the tip.
 * Its own feathers are a darker edge at the back and at the tip.
 */
function wings(kind: Wings, half: number, chord: number, sweep: number, fingers: number, bar = 0): Sheet[] {
  const { wing, tip } = FLIERS[kind], out: Sheet[] = [], bend = half * 0.05;
  for (const side of [1, -1] as const) {
    const [arm, hand] = side > 0 ? [W.armL, W.tipL] : [W.armR, W.tipR], bones = (p: V3): [number, number, number] => [arm, hand, step(tip[0] - bend, tip[0] + bend, Math.abs(p[0]))], n = 9, end = fingers ? mix(tip[0], half, 0.45) : half;
    const front = (x: number) => { const t = (x - wing[0]) / (half - wing[0]), k = (tip[0] - wing[0]) / (half - wing[0]); return wing[2] + (t < k ? (tip[2] - wing[2]) * step(0, 1, t / k) + chord * 0.12 * Math.sin((t / k) * Math.PI) : tip[2] - wing[2] - sweep * ((t - k) / (1 - k)) ** 1.6); };
    const deep = (x: number) => { const t = (x - wing[0]) / (half - wing[0]); return chord * (fingers ? 1 - 0.16 * t : (1 - t ** 2.2) ** 0.6 * 0.98 + 0.02) * (0.9 + 0.1 * step(0, 0.2, t)); };
    out.push({ bones, rows: Array.from({ length: n + 1 }, (_, i) => { const x = mix(wing[0] * 0.3, end, i / n), f = front(Math.max(x, wing[0])), d = deep(Math.max(x, wing[0])); return [0, 0.12, 0.45, 0.78, 1].map((c): V3 => [x * side, wing[1] + chord * (0.09 * Math.sin(Math.min(1, c * 1.6) * Math.PI * 0.62) - 0.05 * c * c), f - d * c]); }), paint: (u, w) => [0, Math.max(step(0.6, 0.95, w) * 0.6, step(0.62, 1, u) * 0.7, bar && (Math.abs(w - 0.5) < 0.07 || Math.abs(w - 0.78) < 0.07) && u < 0.6 ? bar : 0), 0, 0] });
    for (let i = 0; i < fingers; i++) {
      const t = i / Math.max(1, fingers - 1), f = front(end), d = deep(end), z = f - d * mix(0.06, 0.86, t), turn = mix(0.05, 1.05, t), l = (half - end) * mix(1, 0.72, Math.abs(t - 0.3)), w = (d / fingers) * 0.62, C = Math.cos(turn), S = Math.sin(turn), at = (a: number, b: number): V3 => [(end - half * 0.015 + C * a + S * b) * side, wing[1] + 0.003 + a * 0.12, z - S * a + C * b];
      out.push({ bones, rows: [[at(0, w), at(0, -w)], [at(l * 0.55, w * 0.95), at(l * 0.55, -w * 0.85)], [at(l, w * 0.3), at(l * 0.94, -w * 0.35)]], paint: (u) => [0, 0.55 + 0.45 * u, 0, 0] });
    }
  }
  return out;
}
/** Tail feathers: from `z`, `long`, opening to `wide`; `fork` cuts into the middle, `point` draws it out. */
function tail(kind: Wings, z: number, long: number, narrow: number, wide: number, fork: number, dark: number): Sheet {
  const y = FLIERS[kind].tail[1];
  return { bones: () => [W.tail, W.tail, 0], rows: [0, 0.35, 0.7, 1].map((t) => [-1, -0.55, 0, 0.55, 1].map((x): V3 => [x * mix(narrow, wide, t ** 0.8), y + 0.004 - Math.abs(x) * 0.004, z - long * t * (1 + fork * (Math.abs(x) - 0.5) * t)])), paint: (u) => [0, Math.max(dark * 0.5, step(0.7, 0.85, u) * dark), 0, 0] };
}

function pigeon(): Bird {
  const c = new Clay(other), cell = 0.0026;
  c.k = 0.03; c.ball(W.body, [0, 0.125, 0], [0.047, 0.05, 0.095]).ball(W.body, [0, 0.12, 0.05], [0.044, 0.048, 0.05]).limb(W.body, [0, 0.126, -0.05], [0, 0.128, -0.125], 0.036, 0.013, 1.15);
  c.k = 0.022; c.limb([W.body, W.head, 0.45], [0, 0.133, 0.07], [0, 0.166, 0.118], 0.034, 0.021).limb(W.head, [0, 0.166, 0.118], [0, 0.178, 0.132], 0.02, 0.0175); c.k = 0.008; c.ball(W.head, [0, 0.181, 0.138], [0.0165, 0.0165, 0.0205]);
  c.tag = BEAK; c.k = 0.003; c.limb(W.head, [0, 0.178, 0.154], [0, 0.171, 0.177], 0.0052, 0.0019, 0.9);
  const legs = new Clay(other); legs.tag = LEG; legs.k = 0.004;
  legs.limb(W.legL, [0.021, 0.088, -0.004], [0.021, 0.062, -0.006], 0.012, 0.0055).limb(W.legL, [0.021, 0.062, -0.006], [0.021, 0.007, 0.004], 0.0036, 0.0033);
  for (const [dx, dz] of [[-0.011, 0.026], [0.001, 0.031], [0.013, 0.025], [0, -0.016]] as const) legs.limb(W.legL, [0.021, 0.005, 0.004], [0.021 + dx, 0.0028, 0.004 + dz], 0.0032, 0.0024);
  const wing = new Clay(other); wing.k = 0.012; // lying on the back when folded
  wing.ball(W.folded, [0.0335, 0.134, 0.012], [0.0165, 0.036, 0.062], [0.1, 0.1, 0.18]).ball(W.folded, [0.0285, 0.139, -0.045], [0.0145, 0.026, 0.075], [0.03, 0.14, 0.3]).limb(W.folded, [0.02, 0.139, -0.09], [0.0085, 0.139, -0.172], 0.0165, 0.004, 0.6);
  const paint: Paint = (p, n, tag) => { const green = Math.max(0, step(0.125, 0.145, p[1]) * step(0.045, 0.08, p[2]) * step(0.128, 0.11, p[2])); return tag === BEAK ? [p[2] < 0.1605 && n[1] > 0.1 ? 1 : 0, 0.8, 0, 0] : tag === LEG ? (p[1] > 0.066 ? [0, 0, 0, 0] : [0, 0, 1, 0]) : [step(-0.045, -0.06, p[2]) * step(-0.1, -0.08, p[2]) * step(0.14, 0.15, p[1]) * 0.7, step(0.13, 0.15, p[2]) * 0.35 + green * 0.25, 0, green]; };
  const folded: Paint = (p) => [0.18, step(-0.085, -0.11, p[2]) * 0.8, 0, 0];
  return { parts: [{ skin: c.skin(cell), paint }, { skin: legs.skin(0.0019), paint }, { skin: wing.skin(cell), paint: folded, folded: true }], sheets: [...wings('pigeon', 0.325, 0.115, 0.06, 0, 1), tail('pigeon', -0.095, 0.1, 0.017, 0.03, -0.12, 1)], eyes: { at: [0.0128, 0.1845, 0.1445], r: 0.0038, look: [1, 0.05, 0.25] }, bone: W.head };
}
type Sky = { body: V3; head: V3; headAt: V3; beak: [V3, V3, number]; cell: number; half: number; chord: number; sweep: number; fingers: number; tail: [number, number, number, number, number]; dark: number };
const SKY: Record<Exclude<Wings, 'pigeon'>, Sky> = {
  kite: { body: [0.058, 0.055, 0.17], head: [0.032, 0.03, 0.04], headAt: [0, 0.018, 0.2], beak: [[0, 0.016, 0.235], [0, 0.002, 0.258], 0.01], cell: 0.0085, half: 0.72, chord: 0.2, sweep: 0.05, fingers: 6, tail: [-0.13, 0.22, 0.035, 0.085, 0.42], dark: 0.6 },
  crow: { body: [0.043, 0.042, 0.12], head: [0.025, 0.024, 0.032], headAt: [0, 0.015, 0.145], beak: [[0, 0.013, 0.17], [0, 0.006, 0.208], 0.0095], cell: 0.006, half: 0.45, chord: 0.155, sweep: 0.05, fingers: 5, tail: [-0.095, 0.15, 0.024, 0.055, -0.12], dark: 0.6 },
  egret: { body: [0.04, 0.042, 0.13], head: [0.017, 0.017, 0.028], headAt: [0, 0.028, 0.155], beak: [[0, 0.028, 0.178], [0, 0.02, 0.245], 0.0065], cell: 0.006, half: 0.47, chord: 0.15, sweep: 0.06, fingers: 0, tail: [-0.1, 0.07, 0.022, 0.035, -0.1], dark: 0 },
  parrot: { body: [0.022, 0.022, 0.06], head: [0.0165, 0.016, 0.018], headAt: [0, 0.007, 0.072], beak: [[0, 0.007, 0.086], [0, -0.004, 0.094], 0.006], cell: 0.0032, half: 0.235, chord: 0.062, sweep: 0.05, fingers: 0, tail: [-0.045, 0.19, 0.013, 0.004, -0.2], dark: 0.35 },
};
function flier(kind: Exclude<Wings, 'pigeon'>): Bird {
  const s = SKY[kind], c = new Clay(other), [bx, by, bz] = s.body, long = kind === 'egret';
  c.k = by * 0.6; c.ball(W.body, [0, 0, 0], s.body).ball(W.body, [0, -by * 0.08, bz * 0.45], [bx * 0.86, by * 0.92, bz * 0.5]).limb(W.body, [0, 0, -bz * 0.5], [0, 0.002, -bz * 1.15], by * 0.7, by * 0.25, 1.2);
  c.limb([W.body, W.head, 0.5], [0, 0, bz * 0.7], s.headAt, by * 0.72, s.head[1] * 0.95); if (long) c.ball([W.body, W.head, 0.4], [0, -0.022, 0.115], [0.018, 0.028, 0.032]); c.k = by * 0.3; c.ball(W.head, s.headAt, s.head);
  c.tag = BEAK; c.k = by * 0.08; c.limb(W.head, s.beak[0], s.beak[1], s.beak[2], s.beak[2] * 0.3, 0.8);
  if (long) { c.tag = LEG; c.limb(W.tail, [0.014, -0.004, -0.1], [0.012, -0.004, -0.3], 0.006, 0.0045); }
  c.tag = HIDE;
  const h = s.headAt, paint: Paint = (p, n, tag) => { const ring = kind === 'parrot' ? step(0.009, 0.004, Math.abs(p[2] - h[2] + 0.02 + p[1] * 0.4)) : 0; return tag === BEAK ? [0, kind === 'crow' ? 1 : kind === 'kite' && p[2] > s.beak[0][2] + 0.008 ? 1 : 0, 0, 1] : tag === LEG ? [0, 1, 0, 0] : [Math.max(step(0.1, -0.7, n[1]) * 0.6, kind === 'kite' || kind === 'crow' ? step(h[2] - 0.1, h[2] - 0.02, p[2]) * 0.55 * step(h[2] + 0.02, h[2] - 0.03, p[2]) : 0), Math.max(ring, kind === 'kite' ? step(0.022, 0.01, Math.hypot(p[1] - h[1] - 0.004, p[2] - h[2] - 0.006)) * 0.8 : 0), 0, 0]; };
  return { parts: [{ skin: c.skin(s.cell), paint }], sheets: [...wings(kind, s.half, s.chord, s.sweep, s.fingers), tail(kind, ...s.tail, s.dark)], eyes: { at: [s.head[0] * 0.8, h[1] + s.head[1] * 0.25, h[2] + s.head[2] * 0.35], r: s.head[1] * 0.2, look: [1, 0.1, 0.3] }, bone: W.head };
}
export const BIRDS: Record<Wings, () => Bird> = { pigeon, kite: () => flier('kite'), crow: () => flier('crow'), egret: () => flier('egret'), parrot: () => flier('parrot') };
