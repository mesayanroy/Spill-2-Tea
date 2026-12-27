import { bus, coach, truck } from './big';
import { dummy, grille, handle, headlamp, Hull, inside, mirror, plate, roundLamp, taillamp, wheel, type Car, type Detail } from './cars';
import { jet } from './jet';
import { auto, bicycle, scooter } from './small';
import { cruiser, motorbike } from './motor';
import { GLOW, mix, PART, Shape, type Look, type V3 } from './shape';
import type { Word } from '../words';
import { CHROME, GLOSS, HEAD, PAINT, painted, PLASTIC, RUBBER, STEEL, TAIL, WORDING } from './stuff';

/** What the program needs to know about a kind besides its shape: where the wheels turn, and what they turn about. */
export type Wheels = { at: readonly (readonly [x: number, y: number, z: number, r: number, steers: 0 | 1])[]; /** Two-wheelers steer about a leaning axis: height 0 at z, and how far it leans back. */ bars?: readonly [z: number, lean: number] };
export type Model = { shape: Shape; wheels: Wheels };

export const SEDAN: Car = {
  L: 4.45, W: 1.76, wb: 2.64, front: 0.84, r: 0.325, tyre: 0.21, arch: 0.366, low: [0.2, 0.2, 0.28], corners: [0.44, 2.7, 0.38, 3.2],
  half: [[-2.2, 0.91], [-1.5, 0.97], [-0.4, 0.985], [0.8, 0.985], [1.4, 0.985], [2.2, 0.91]],
  edge: [[-2.2, 1.06], [-1.75, 1.08], [-0.9, 1.045], [0.4, 0.985], [0.95, 0.965], [1.5, 0.93], [1.95, 0.86], [2.2, 0.78]],
  side: [[0.2, -0.05], [0.28, -0.004], [0.34, 0.004], [0.47, -0.012], [0.62, 0.004], [0.76, 0.016], [0.83, 0.006], [0.9, -0.016], [1.08, -0.035]],
  nose: [[0.2, -0.08], [0.25, -0.01], [0.4, 0.005], [0.5, 0], [0.62, -0.02], [0.74, -0.05], [0.84, -0.1]],
  tail: [[0.28, -0.06], [0.34, 0], [0.55, 0], [0.64, -0.03], [0.9, -0.035], [1.02, -0.005], [1.08, 0]],
  roll: [0.06, 0.075], crown: [0.075, 0.025], house: [1.3, 0.4, -0.86, -1.62], bow: [0.24, 0.1, 0.08, 0.14],
  roof: [[-0.95, 1.395], [-0.5, 1.43], [0, 1.445], [0.4, 1.42]], roofHalf: [0.56, 0.53], roofCrown: 0.05,
  windows: [[0.88, 0.27, 0.02, -0.04], [-0.06, -0.11, -0.82, -0.76], [-0.88, -0.81, -1.3, -0.9]], wheel: 'alloy',
};
const HATCH: Car = {
  L: 3.8, W: 1.7, wb: 2.46, front: 0.72, r: 0.3, tyre: 0.185, arch: 0.338, low: [0.19, 0.2, 0.28], corners: [0.38, 2.5, 0.3, 3],
  half: [[-1.9, 0.94], [-1.2, 0.985], [-0.3, 0.985], [0.7, 0.985], [1.2, 0.985], [1.9, 0.92]],
  edge: [[-1.9, 1.1], [-1.2, 1.075], [0.3, 1.0], [0.9, 0.98], [1.3, 0.94], [1.68, 0.87], [1.9, 0.79]],
  side: [[0.2, -0.05], [0.28, -0.002], [0.35, 0.004], [0.5, -0.012], [0.66, 0.006], [0.78, 0.015], [0.86, 0.002], [0.95, -0.018], [1.1, -0.04]],
  nose: [[0.19, -0.07], [0.26, 0], [0.42, 0.005], [0.55, -0.01], [0.7, -0.045], [0.84, -0.11]],
  tail: [[0.28, -0.05], [0.34, 0.01], [0.55, 0.01], [0.64, -0.02], [0.95, -0.03], [1.1, -0.05]],
  roll: [0.07, 0.075], crown: [0.08, 0.012], house: [1.18, 0.42, -1.42, -1.74], bow: [0.22, 0.09, 0.05, 0.1],
  roof: [[-1.5, 1.44], [-0.8, 1.5], [0, 1.52], [0.42, 1.485]], roofHalf: [0.555, 0.53], roofCrown: 0.045,
  windows: [[0.82, 0.31, 0.02, -0.02], [-0.06, -0.1, -0.82, -0.78], [-0.89, -0.85, -1.42, -1.28]], wheel: 'star',
};
const SUV: Car = {
  L: 4.3, W: 1.8, wb: 2.64, front: 0.8, r: 0.352, tyre: 0.225, arch: 0.4, low: [0.26, 0.25, 0.33], corners: [0.34, 3.2, 0.28, 3.6],
  half: [[-2.15, 0.94], [-1.4, 0.98], [-0.3, 0.98], [0.7, 0.98], [1.4, 0.985], [2.15, 0.93]],
  edge: [[-2.15, 1.15], [-1.3, 1.13], [0.3, 1.08], [0.9, 1.065], [1.4, 1.05], [1.85, 1.0], [2.15, 0.92]],
  side: [[0.25, -0.03], [0.34, 0.01], [0.5, 0.012], [0.56, -0.012], [0.7, 0], [0.86, 0.014], [0.95, 0], [1.03, -0.02], [1.15, -0.035]],
  nose: [[0.26, -0.06], [0.34, 0.01], [0.5, 0.01], [0.62, -0.005], [0.85, -0.02], [0.96, -0.07]],
  tail: [[0.33, -0.05], [0.4, 0.02], [0.6, 0.02], [0.68, -0.02], [1, -0.02], [1.15, -0.05]],
  roll: [0.06, 0.07], crown: [0.07, 0.012], house: [1.2, 0.5, -1.7, -2.0], bow: [0.2, 0.08, 0.04, 0.08],
  roof: [[-1.8, 1.585], [-0.9, 1.635], [0, 1.65], [0.5, 1.62]], roofHalf: [0.62, 0.59], roofCrown: 0.035,
  windows: [[0.86, 0.39, 0.04, 0], [-0.05, -0.09, -0.86, -0.82], [-0.94, -0.9, -1.64, -1.52]], rows: [0.08, 0.88], wheel: 'alloy', cladding: true,
};
const YELLOW = painted('#e9a508');
export const TAXI: Car = {
  L: 4.3, W: 1.68, wb: 2.46, front: 0.82, r: 0.33, tyre: 0.17, arch: 0.375, low: [0.27, 0.24, 0.3], corners: [0.44, 2.6, 0.5, 2.4],
  half: [[-2.1, 0.86], [-1.5, 0.95], [-0.6, 0.985], [0.6, 0.985], [1.3, 0.97], [2.1, 0.88]],
  edge: [[-2.1, 0.78], [-1.8, 0.88], [-1.3, 0.97], [-0.6, 1.0], [0.5, 0.985], [1.0, 0.96], [1.5, 0.92], [1.9, 0.86], [2.1, 0.8]],
  side: [[0.24, -0.05], [0.34, -0.01], [0.5, 0.006], [0.66, 0.004], [0.8, -0.018], [1, -0.055]],
  nose: [[0.27, -0.09], [0.4, -0.04], [0.55, 0], [0.7, -0.01], [0.86, -0.08]],
  tail: [[0.3, -0.1], [0.42, -0.02], [0.55, 0], [0.7, -0.03], [0.9, -0.12]],
  roll: [0.13, 0.13], crown: [0.13, 0.12], house: [1.02, 0.52, -0.82, -1.28], bow: [0.12, 0.05, 0.1, 0.12],
  roof: [[-0.95, 1.5], [-0.5, 1.545], [0, 1.555], [0.52, 1.515]], roofHalf: [0.5, 0.47], roofCrown: 0.075,
  windows: [[0.76, 0.43, 0.04, 0.02], [-0.05, -0.05, -0.62, -0.58], [-0.69, -0.65, -0.98, -0.82]], rows: [0.12, 0.85], wheel: 'steel', paint: YELLOW,
};
const VAN: Car = {
  L: 4.7, W: 1.78, wb: 2.85, front: 0.86, r: 0.325, tyre: 0.2, arch: 0.37, low: [0.24, 0.24, 0.3], corners: [0.3, 3, 0.16, 4.5],
  half: [[-2.35, 0.985], [-1, 0.99], [1, 0.99], [1.6, 0.985], [2.35, 0.92]],
  edge: [[-2.35, 1.12], [0.6, 1.1], [1.3, 1.08], [1.75, 1.04], [2.1, 0.96], [2.35, 0.84]],
  side: [[0.24, -0.04], [0.32, 0], [0.5, 0.004], [0.62, -0.004], [0.84, 0.006], [0.94, 0], [1.02, -0.012], [1.12, -0.022]],
  nose: [[0.24, -0.06], [0.32, 0.01], [0.5, 0.01], [0.62, -0.01], [0.8, -0.04], [0.96, -0.12]],
  tail: [[0.3, -0.03], [0.36, 0.015], [0.52, 0.015], [0.6, -0.01], [1.12, -0.012]],
  roll: [0.05, 0.05], crown: [0.05, 0.004], house: [1.92, 1.08, -2.18, -2.29], bow: [0.22, 0.08, 0.02, 0.03],
  roof: [[-2.2, 1.9], [-1, 1.94], [0.4, 1.945], [1.08, 1.9]], roofHalf: [0.68, 0.71], roofCrown: 0.03,
  windows: [[1.44, 0.96, 0.62, 0.6], [0.52, 0.5, -0.72, -0.72], [-0.84, -0.84, -2.0, -1.98]], rows: [0.08, 0.84], wheel: 'steel',
};
const WHITE = painted('#f1f1ec');
const AMBULANCE: Car = {
  ...VAN, L: 4.95, W: 1.88, wb: 2.95, front: 0.9, r: 0.34, arch: 0.385, house: [2.0, 1.16, -2.32, -2.42],
  half: [[-2.47, 0.985], [-1, 0.99], [1, 0.99], [1.7, 0.985], [2.47, 0.92]], edge: [[-2.47, 1.12], [0.6, 1.1], [1.4, 1.08], [1.85, 1.04], [2.2, 0.96], [2.47, 0.84]],
  roof: [[-2.4, 2.1], [-1, 2.17], [0.5, 2.17], [1.16, 2.04]], roofHalf: [0.7, 0.76], windows: [[1.5, 1.04, 0.66, 0.64]], rows: [0.08, 0.7], paint: WHITE,
};

type Point = readonly [number, number];
/** Four wheels, and the plain list the program turns them by. */
function wheels(k: Shape, h: Hull, d: Detail): Wheels {
  const c = h.c, at: [number, number, number, number, 0 | 1][] = [];
  h.axles.forEach((z, i) => { k.both(() => { const x = h.width(z) - c.tyre / 2 - 0.012, n = i * 2 + (k.right ? 1 : 0); at[n] = [k.right ? -x : x, c.r, z, c.r, i ? 0 : 1]; wheel(k, PART.wheel + n, x, c.r, z, c.r, c.tyre, c.wheel, d); }); });
  return { at };
}
const flat = (v: number) => () => v, slope = (a: number, b: number) => (t: number) => mix(a, b, t);
/** Both halves of something that runs across the nose. */
function mouth(k: Shape, h: Hull, x: number, lo: (t: number) => number, hi: (t: number) => number, d: Detail, bars: number, trim: Look | null = CHROME, bar: Look = PLASTIC) { k.both(() => { grille(k, h, x, lo, hi, d, bars, trim, bar); }); }
/** Lines around the doors: front edge, middle, rear edge. The rear one steps round the wheel arch. */
function doors(k: Shape, h: Hull, [a, b, c]: readonly [number, number, number], bottom: number) {
  const e = (z: number) => h.edge(z), ar = h.c.arch + 0.05, zr = h.axles[1], yr = h.c.r, arc: Point[] = [];
  for (let t = 10; t <= 80; t += 14) arc.push([zr + ar * Math.cos((t * Math.PI) / 180), yr + ar * Math.sin((t * Math.PI) / 180)]);
  k.gap('side', [[a + 0.03, e(a)], [a + 0.05, 0.6], [a, bottom], [b, bottom], [zr + ar, bottom], ...arc.filter(([z]) => z > c), [c, e(c)]]);
  k.gap('side', [[b - 0.02, e(b)], [b - 0.02, bottom]]);
}
/** Lines around bonnet and boot. */
function lids(k: Shape, h: Hull, front: number, back: number | null) {
  const L = h.c.L / 2, x = (z: number) => h.width(z) - h.c.roll[1];
  const X = x(L - 0.7) - 0.055, Z = L - 0.58, D = 0.33, curve = Array.from({ length: 8 }, (_, i): Point => { const q = (i / 7) * (Math.PI / 2); return [X * Math.cos(q) ** 0.62, Z + D * Math.sin(q) ** 0.62]; });
  k.gap('top', [[x(front) - 0.05, front - 0.2], ...curve]);
  if (back !== null) { k.gap('top', [[x(back) - 0.06, back + 0.05], [x(back) - 0.06, -L + 0.12]]); k.gap('rear', [[x(back) - 0.03, 1.1], [x(back) - 0.05, 0.9], [0.55, 0.65], [0, 0.64]]); }
}
function wipers(k: Shape, h: Hull, lay = 1) {
  const z = h.c.house[0] - 0.02, y = h.edge(z) + h.c.crown[0] + 0.012;
  for (const [x, l] of [[-0.42, 0.52], [0.12, 0.46]] as const) k.pipe([[x, y, z - 0.02], [x + l * 0.6, y + 0.06 * lay, z - 0.12], [x + l, y + 0.075 * lay, z - 0.17]], 0.007, RUBBER, 4, false);
}
/** Two short bars on the roof with lights that flash. */
function beacon(k: Shape, z: number, y: number, w: number) {
  k.box(w, 0.035, 0.2, [0, y + 0.018, z], PLASTIC, 0.01);
  for (const [s, look] of [[1, { c: '#a51d22', rough: 0.15, glow: GLOW.beaconA }], [-1, { c: '#1d3fa5', rough: 0.15, glow: GLOW.beaconB }]] as const) k.box(w * 0.38, 0.075, 0.17, [s * w * 0.28, y + 0.07, z], look, 0.025, 'B');
  k.box(w * 0.14, 0.06, 0.15, [0, y + 0.062, z], WHITE, 0.01, 'B');
}
/** A lit box on the roof. */
function roofSign(k: Shape, z: number, y: number, word: 'taxi' | 'cab') {
  const w = 0.24, h = 0.075, t = 0.055; k.box(w * 2 + 0.02, 0.025, t * 2 + 0.03, [0, y + 0.012, z], PLASTIC, 0.006); k.box(w * 2, h * 2, t * 2, [0, y + 0.022 + h, z], { c: '#fff3c4', rough: 0.4, glow: GLOW.sign }, 0.02);
  for (const s of [1, -1]) k.at([0, y + 0.022 + h, z], [0, s > 0 ? 0 : Math.PI, 0], () => { k.quad([-w + 0.02, -h + 0.015, t + 0.002], [w - 0.02, -h + 0.015, t + 0.002], [w - 0.02, h - 0.015, t + 0.002], [-w + 0.02, h - 0.015, t + 0.002], { ...WORDING, glow: GLOW.sign }, { word }); });
}
/** Writing on the side of a body, following its curve. Reads the right way on both sides. */
function lettering(k: Shape, h: Hull, z0: number, z1: number, lo: number, hi: number, word: Word, off = 0.004) {
  // On the left side one reads towards the tail, on the right side towards the nose.
  k.both(() => { k.grid(4, 1, (i, j) => h.at(h.sz(mix(z0, z1, i / 4)), mix(lo, hi, j), off), { ...WORDING, c: '#ffffff', rough: 0.3 }, { word, from: [0, 0.6, 0], backwards: k.right }); });
}

function sedan(d: Detail, own?: { car: Car; body: Look; yellow: boolean; more?: (k: Shape, h: Hull) => void }): Model {
  const car = own?.car ?? SEDAN, k = new Shape(), h = new Hull(car), body = own?.body ?? PAINT;
  h.build(k, d); h.house(k, d);
  k.both(() => {
    headlamp(k, h, h.sx(0.44), h.sz(1.7), (t) => mix(0.61, 0.68, t), (t) => mix(0.7, 0.79, t), d);
    taillamp(k, h, 3 - h.sx(0.42), h.sz(-1.78), slope(0.78, 0.83), slope(0.9, 0.95), d);
    if (d < 2) mirror(k, h.at(h.sz(0.76), 1.0, -0.03), body);
    if (d) return;
    for (const z of [0.14, -0.72]) handle(k, h, z, 0.86, body);
    h.patch(k, h.sx(0.56), h.sx(0.74), 0.3, 0.4, 3, [0, 0.12, 0.88, 1], 0.012, (_, j) => (j === 1 ? GLOSS : PLASTIC)); h.patch(k, h.sx(0.6), h.sx(0.68), 0.325, 0.375, 1, 1, 0.018, HEAD);
  });
  mouth(k, h, 0.41, flat(0.55), (t) => 0.72 - 0.02 * t, d, 4); mouth(k, h, 0.5, flat(0.27), flat(0.39), d, 3, null);
  if (d < 2) k.both(() => { h.patch(k, 3 - h.sx(0.6), 3, 0.3, 0.42, 4, 3, 0.014, PLASTIC); });
  if (!d) {
    plate(k, [0, 0.46, car.L / 2 + 0.018], 0, own?.yellow); plate(k, [0, 0.77, -car.L / 2 + 0.018], Math.PI, own?.yellow);
    inside(k, h, { floor: 0.28, seat: 0.53, frontZ: 0.06, rearZ: -0.72, dash: 0.66 });
    doors(k, h, [0.94, 0, -0.86], 0.29); lids(k, h, 1.08, -1.72); wipers(k, h);
  } else dummy(k, -0.36, 0.52, 0.02, d);
  own?.more?.(k, h);
  return { shape: k, wheels: wheels(k, h, d) };
}
function hatch(d: Detail): Model {
  const car = HATCH, k = new Shape(), h = new Hull(car);
  h.build(k, d); h.house(k, d);
  k.both(() => {
    headlamp(k, h, h.sx(0.42), h.sz(1.34), (t) => mix(0.66, 0.74, t), (t) => mix(0.76, 0.87, t), d, [0.32, 0.58]);
    taillamp(k, h, 3 - h.sx(0.55), h.sz(-1.58), slope(0.74, 0.8), slope(1.0, 1.0), d);
    if (d < 2) mirror(k, h.at(h.sz(0.72), 1.02, -0.03), PAINT);
    if (d) return;
    for (const z of [0.14, -0.68]) handle(k, h, z, 0.89, PAINT);
    h.patch(k, h.sx(0.53), h.sx(0.72), 0.3, 0.4, 3, 1, 0.012, GLOSS); h.patch(k, h.sx(0.58), h.sx(0.66), 0.325, 0.375, 1, 1, 0.018, HEAD);
  });
  mouth(k, h, 0.38, flat(0.66), (t) => 0.735 - 0.01 * t, d, 2); mouth(k, h, 0.47, flat(0.28), (t) => 0.46 - 0.02 * t, d, 4, null);
  if (d < 2) k.both(() => { h.patch(k, 3 - h.sx(0.6), 3, 0.3, 0.42, 4, 3, 0.014, PLASTIC); });
  if (!d) {
    plate(k, [0, 0.55, car.L / 2 + 0.014]); plate(k, [0, 0.82, -car.L / 2 + 0.018], Math.PI);
    inside(k, h, { floor: 0.28, seat: 0.56, frontZ: 0.04, rearZ: -0.74, dash: 0.62 });
    doors(k, h, [0.88, 0, -0.86], 0.29); lids(k, h, 1.0, null); wipers(k, h);
    k.gap('rear', [[0.68, 1.06], [0.62, 0.72], [0.56, 0.62], [0, 0.62]]);
  } else dummy(k, -0.36, 0.55, 0, d);
  return { shape: k, wheels: wheels(k, h, d) };
}
function suv(d: Detail, own?: { car: Car; body: Look; more?: (k: Shape, h: Hull) => void }): Model {
  const car = own?.car ?? SUV, k = new Shape(), h = new Hull(car), body = own?.body ?? PAINT;
  h.build(k, d); h.house(k, d);
  k.both(() => {
    headlamp(k, h, h.sx(0.52), h.sz(1.78), (t) => mix(0.72, 0.76, t), (t) => mix(0.85, 0.9, t), d);
    taillamp(k, h, 3 - h.sx(0.56), h.sz(-1.9), slope(0.78, 0.8), slope(1.06, 1.06), d);
    if (d < 2) { mirror(k, h.at(h.sz(0.78), 1.1, -0.03), body, 0.2, 0.15); k.pipe([[0.6, 1.62, 0.3], [0.605, 1.69, 0.2], [0.605, 1.7, -0.6], [0.6, 1.68, -1.4], [0.59, 1.6, -1.55]], 0.017, d ? PLASTIC : STEEL, d ? 4 : 6); }
    if (d) return;
    for (const z of [0.16, -0.72]) handle(k, h, z, 0.95, body);
    h.patch(k, h.sx(0.6), h.sx(0.78), 0.44, 0.56, 3, 1, 0.012, GLOSS); h.patch(k, h.sx(0.64), h.sx(0.72), 0.47, 0.53, 1, 1, 0.018, HEAD);
  });
  mouth(k, h, 0.5, flat(0.65), (t) => 0.86 - 0.01 * t, d, 3); mouth(k, h, 0.56, flat(0.4), flat(0.52), d, 2, null);
  if (d < 2) k.both(() => { h.patch(k, 0, h.sx(0.52), 0.28, 0.37, 3, 2, 0.02, STEEL); h.patch(k, 3 - h.sx(0.72), 3, 0.35, 0.6, 4, 3, 0.012, PLASTIC); h.patch(k, 3 - h.sx(0.45), 3, 0.36, 0.43, 3, 2, 0.022, STEEL); });
  if (!d) {
    plate(k, [0, 0.58, car.L / 2 + 0.024]); plate(k, [0, 0.88, -car.L / 2 + 0.026], Math.PI);
    inside(k, h, { floor: 0.36, seat: 0.66, frontZ: 0.08, rearZ: -0.78, dash: 0.68 });
    doors(k, h, [0.94, 0.02, -0.9], 0.36); lids(k, h, 1.02, null); wipers(k, h);
    k.gap('rear', [[0.74, 1.12], [0.7, 0.76], [0.64, 0.64], [0, 0.64]]);
  } else dummy(k, -0.37, 0.65, 0.04, d);
  own?.more?.(k, h);
  return { shape: k, wheels: wheels(k, h, d) };
}
function taxi(d: Detail): Model {
  const car = TAXI, k = new Shape(), h = new Hull(car), amber: Look = { c: '#c8701c', rough: 0.2 };
  h.build(k, d); h.house(k, d);
  k.both(() => {
    const lamp = h.at(h.sx(0.61), 0.72, 0);
    roundLamp(k, [lamp[0], lamp[1], lamp[2] + 0.015], [0.05, 0.03, 1], 0.086, HEAD, d, 0.12);
    const low = h.at(h.sx(0.58), 0.54, 0.02), back = h.at(3 - h.sx(0.6), 0.62, 0.02), out = h.at(3 - h.sx(0.6), 0.53, 0.016);
    if (d < 2) roundLamp(k, low, [0.12, 0, 1], 0.038, { ...amber, glow: k.right ? GLOW.right : GLOW.left }, 1, 0.03);
    roundLamp(k, back, [0.16, 0.1, -1], 0.055, TAIL, d, 0.05); if (d < 2) roundLamp(k, out, [0.16, 0, -1], 0.036, { ...amber, glow: k.right ? GLOW.right : GLOW.left }, 1, 0.04);
    // Bumpers of chrome, bent round the corners.
    for (const [s0, s1, y] of [[0, h.sx(h.width(1.75) * 0.995), 0.41], [3, h.sz(-1.55), 0.42]] as const) {
      const n = d === 2 ? 2 : d ? 4 : 9; k.pipe(Array.from({ length: n + 1 }, (_, i) => h.at(mix(s0, s1, i / n), y, 0.06)), 0.04, CHROME, d ? 4 : 8, true, 1.3);
      if (!d) { const p = h.at(s0 ? 3 - h.sx(0.34) : h.sx(0.34), y + 0.025, 0.085); k.box(0.04, 0.17, 0.05, p, CHROME, 0.018); }
    }
    if (d < 2) mirror(k, h.at(h.sz(0.72), 0.99, -0.06), CHROME, 0.16, 0.1);
    if (d) return;
    for (const z of [0.12, -0.56]) handle(k, h, z, 0.87, CHROME);
    h.patch(k, h.sz(1.3), h.sz(-1.4), (t) => 0.79 + 0.02 * Math.sin(t * 3), (t) => 0.803 + 0.02 * Math.sin(t * 3), 12, 1, 0.01, CHROME);
  });
  k.both(() => {
    const s1 = h.sx(0.31), n = d ? 2 : 6, lo = (t: number) => 0.52 + 0.05 * t * t, hi = (t: number) => 0.735 - 0.075 * t ** 3;
    h.patch(k, 0, s1 + 0.016, (t) => lo(t) - 0.013, (t) => hi(t) + 0.014, n, d ? 1 : 3, 0.012, CHROME); h.patch(k, 0, s1, lo, hi, n, d ? 1 : 3, 0.018, { c: '#0c0d0e', rough: 0.6 });
    if (!d) for (let i = 0; i < 9; i++) { const t = (i + 0.4) / 9; h.patch(k, s1 * t, s1 * (t + 0.034), lo(t) + 0.006, hi(t) - 0.006, 1, 3, 0.03, CHROME); }
  });
  if (d < 2) roofSign(k, 0.28, 1.6, 'taxi');
  if (!d) {
    plate(k, [0, 0.33, car.L / 2 + 0.0], 0, true, 0.1); plate(k, [0, 0.58, -car.L / 2 + 0.0], Math.PI, true, 0.1);
    inside(k, h, { floor: 0.3, seat: 0.58, frontZ: 0.02, rearZ: -0.66, dash: 0.52, helm: 0.55 });
    doors(k, h, [0.74, 0, -0.68], 0.31); lids(k, h, 0.92, -1.36); wipers(k, h);
  } else dummy(k, -0.35, 0.57, -0.02, d);
  return { shape: k, wheels: wheels(k, h, d) };
}
function van(d: Detail, own?: { car: Car; body: Look; more?: (k: Shape, h: Hull) => void }): Model {
  const car = own?.car ?? VAN, k = new Shape(), h = new Hull(car), F = car.L / 2, sick = !!own;
  h.build(k, d); h.house(k, d);
  k.both(() => {
    headlamp(k, h, h.sx(0.46), h.sz(F - 0.42), (t) => mix(0.62, 0.7, t), (t) => mix(0.76, 0.9, t), d, [0.34]);
    h.patch(k, 3 - h.sx(0.985 * h.width(-F) * 0.98), h.sz(-F + 0.19), 0.72, 1.06, d ? 1 : 3, [0, 0.35, 0.62, 1], 0.012, (_, j) => (j === 0 ? (k.right ? { c: '#c76a14', rough: 0.2, glow: GLOW.right } : { c: '#c76a14', rough: 0.2, glow: GLOW.left }) : j === 1 ? { c: '#d9d9d4', rough: 0.2 } : TAIL));
    if (d < 2) mirror(k, h.at(h.sz(1.36), 1.1, -0.03), PLASTIC, 0.18, 0.2);
    if (d) return;
    for (const z of sick ? [0.78] : [0.74, 0.36]) handle(k, h, z, 0.93, PLASTIC);
    h.patch(k, h.sx(0.55), h.sx(0.72), 0.36, 0.47, 3, 1, 0.012, GLOSS); h.patch(k, h.sx(0.59), h.sx(0.67), 0.385, 0.445, 1, 1, 0.018, HEAD);
  });
  mouth(k, h, 0.42, flat(0.64), (t) => 0.75 - 0.01 * t, d, 3); mouth(k, h, 0.5, flat(0.33), flat(0.5), d, 4, null);
  if (d < 2) k.both(() => { h.patch(k, 3 - h.sx(0.8), 3, 0.32, 0.5, 4, 2, 0.02, PLASTIC); });
  if (!d) {
    plate(k, [0, 0.56, F + 0.02], 0, sick); plate(k, [0.0, 0.62, -F + 0.004], Math.PI, sick);
    inside(k, h, { floor: 0.42, seat: 0.8, frontZ: 0.72, rearZ: sick ? -0.3 : -0.45, dash: 1.36 });
    const e = h.edge(0.6); k.gap('side', [[1.5, e], [1.46, 0.6], [1.36, 0.32], [0.62, 0.32], [0.57, e]]); k.gap('side', [[0.54, e], [0.54, 0.32], [-0.62, 0.32], [-0.78, 0.55], [-0.78, e]]); if (!sick) k.gap('side', [[-0.78, 0.98], [-F + 0.3, 0.98]]);
    lids(k, h, F - 0.42, null); wipers(k, h); k.gap('rear', [[0, 1.1], [0, 0.56], [0.76, 0.56], [0.76, 1.1]]);
  } else dummy(k, -0.38, 0.8, 0.66, d);
  own?.more?.(k, h);
  return { shape: k, wheels: wheels(k, h, d) };
}
/** A coloured band along both sides. */
function band(k: Shape, h: Hull, z0: number, z1: number, lo: number | ((t: number) => number), hi: number | ((t: number) => number), look: Look, d: Detail, off = 0.004) { k.both(() => { h.patch(k, h.sz(z0), h.sz(z1), lo, hi, d ? 3 : 14, d ? 1 : 2, d === 2 ? 0.012 : off, look); }); }

const cab = (d: Detail) => sedan(d, { car: { ...SEDAN, paint: WHITE }, body: WHITE, yellow: true, more: (k, h) => { band(k, h, 0.9, -1.0, 0.56, 0.64, painted('#1f8a4c'), d); band(k, h, 0.9, -1.0, 0.65, 0.68, painted('#f0b90b'), d); if (d < 2) roofSign(k, 0.1, 1.49, 'cab'); if (!d) lettering(k, h, 0.78, 0.14, 0.695, 0.83, 'door'); } });
const police = (d: Detail) => suv(d, { car: { ...SUV, paint: WHITE }, body: WHITE, more: (k, h) => { band(k, h, 0.95, -0.98, 0.6, 0.72, painted('#1b3f94'), d); band(k, h, 0.95, -0.98, 0.735, 0.76, painted('#c0282d'), d); if (d < 2) beacon(k, 0.1, 1.68, 1.05); if (!d) { lettering(k, h, 0.8, 0.12, 0.78, 0.94, 'police'); lettering(k, h, -0.16, -0.78, 0.79, 0.92, 'call'); } } });
const ambulance = (d: Detail) => van(d, { car: AMBULANCE, body: WHITE, more: (k, h) => { band(k, h, 1.16, -1.02, 0.66, 0.76, painted('#c0262c'), d); band(k, h, 1.16, -1.02, 0.6, 0.635, painted('#1f5fae'), d); if (d < 2) beacon(k, 0.86, 2.13, 1.15); if (!d) lettering(k, h, 0.45, -0.75, 0.79, 0.99, 'ambulance'); } });

export const MODELS: Partial<Record<string, (d: Detail) => Model>> = { sedan: (d) => sedan(d), hatch, suv: (d) => suv(d), taxi, cab, police, van: (d) => van(d), ambulance, bus, coach, truck, auto, scooter, bicycle, jet, motorbike, cruiser };
export type { V3 };
