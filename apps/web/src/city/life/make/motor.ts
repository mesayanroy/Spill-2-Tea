import { roundLamp, type Detail } from './cars';
import type { Model } from './models';
import { ease, mix, PART, Shape, type Look, type V3 } from './shape';
import { small, thin } from './small';
import { ALLOY, CHROME, HEAD, LEFT, PAINT, PLASTIC, RIGHT, RUBBER, STEEL, TAIL } from './stuff';

/** What makes one motorbike another. Metres, from the ground and from the middle between the wheels. */
type Bike = { r: number; front: number; back: number; tyre: number; spokes: number; seat: number; /** Of the tank: from, to, half its width, how high. */ tank: readonly [number, number, number, number]; bars: readonly [y: number, z: number, half: number, rise: number]; low: boolean };
const STREET: Bike = { r: 0.3, front: 0.7, back: -0.66, tyre: 0.115, spokes: 5, seat: 0.8, tank: [-0.02, 0.42, 0.145, 0.99], bars: [1.03, 0.4, 0.34, 0.03], low: false };
const CRUISER: Bike = { r: 0.32, front: 0.88, back: -0.68, tyre: 0.13, spokes: 22, seat: 0.7, tank: [-0.06, 0.5, 0.165, 0.93], bars: [1.07, 0.36, 0.42, 0.13], low: true };
const LEATHER: Look = { c: '#221d1a', rough: 0.68 }, TAN: Look = { c: '#5b3a24', rough: 0.72 };

/** Two wheels with an engine between them, a tank to hold on to with the knees and room for two. */
function motor(d: Detail, b: Bike): Model {
  const k = new Shape(), { r, front: F, back: B, low } = b, n = d === 2 ? 3 : d ? 5 : 10, s = d === 2 ? 3 : d ? 5 : 8, [t0, t1, tw, ty] = b.tank, [hy, hz, hw, hr] = b.bars, top: V3 = [0, hy - 0.06, hz - 0.02], axle: V3 = [0, r, F];
  thin(k, PART.wheel, r, F, r, b.tyre, b.spokes, d, b.spokes > 8 ? CHROME : ALLOY); thin(k, PART.wheel + 1, r, B, r, b.tyre + 0.02, b.spokes, d, b.spokes > 8 ? CHROME : ALLOY);
  // The tank: a drop, broad at the front and narrow at the knees.
  const tank = (u: number, v: number): V3 => { const z = mix(t0, t1, v), a = u * Math.PI, w = tw * (0.5 + 0.5 * ease(v, 0, 0.55)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (v - 0.72) / 0.28) ** 2.2)), h = (ty - b.seat + 0.1) * (0.62 + 0.38 * ease(v, 0, 0.5)) * (1 - 0.35 * ease(v, 0.7, 1)), mid = b.seat - 0.06 + h * 0.5; return [w * Math.sin(a) ** 0.75, mid - Math.cos(a) * h * 0.5, z]; };
  k.both(() => {
    k.grid(n, n, (i, j) => tank(i / n, j / n), PAINT, { from: [0, ty - 0.12, (t0 + t1) / 2] });
    // Seat, side panel, tail.
    const back = B + (low ? 0.02 : -0.16), step = low ? 0.05 : 0.035, seat = (i: number, j: number): V3 => { const v = j / n, z = mix(t0 + 0.03, back, v), w = mix(0.085, low ? 0.15 : 0.125, ease(v, 0, 0.4)) * (1 - 0.35 * ease(v, 0.82, 1)), a = (i / n) * Math.PI * 0.5; return [w * Math.sin(a) ** 0.55, b.seat - 0.055 + (0.065 + step * ease(v, 0.52, 0.62)) * Math.cos(a) ** 0.5 + 0.03 * ease(v, 0.1, 0) , z]; };
    k.grid(n, n, seat, low ? TAN : LEATHER, { from: [0, b.seat - 0.2, -0.3] });
    const tail = (u: number, v: number): V3 => { const z = mix(t0 - 0.02, back - 0.06, v), w = mix(0.1, 0.095, v) * (1 - 0.5 * ease(v, 0.75, 1)), lo = mix(b.seat - 0.24, b.seat - 0.09, ease(v, 0.1, 0.7)), hi = b.seat - 0.045, a = u * Math.PI; return [w * Math.sin(a) ** 0.6, mix(lo, hi, (1 - Math.cos(a)) / 2), z]; };
    k.grid(d === 2 ? 2 : n, d === 2 ? 1 : n, (i, j) => tail(i / (d === 2 ? 2 : n), j / (d === 2 ? 1 : n)), PAINT, { from: [0, b.seat - 0.12, (t0 + back) / 2] });
    // Fork, shocks, the arm of the rear wheel.
    k.as(PART.bars, () => { k.pipe([[0.085, r, F], [0.085, hy - 0.08, hz + 0.01]], (q) => (q < 0.42 ? 0.027 : 0.02), low ? CHROME : STEEL, s, false); });
    k.pipe([[0.095, r, B], [0.075, r + 0.06, -0.12]], 0.02, STEEL, s, false); if (d < 2) k.pipe([[0.12, r + 0.05, B + 0.05], [0.11, b.seat - 0.12, B + (low ? 0.16 : 0.2)]], (q) => (q > 0.15 && q < 0.75 ? 0.026 : 0.012), CHROME, s, false);
    // Frame from the head down in front of the engine and back up to the seat.
    k.pipe([[0.03, hy - 0.16, hz - 0.03], [0.07, 0.42, 0.3], [0.09, 0.24, 0.18], [0.09, 0.23, -0.16], [0.075, b.seat - 0.14, -0.26]], 0.015, PLASTIC, d === 2 ? 3 : 5, false);
    if (d < 2) {
      k.pipe([[0.1, 0.25, -0.02], [0.24, 0.25, -0.02]], 0.011, STEEL, 5); k.pipe([[0.18, 0.25, -0.02], [0.25, 0.25, -0.02]], 0.02, RUBBER, 6); k.pipe([[0.1, 0.33, -0.42], [0.21, 0.34, -0.42]], 0.012, RUBBER, 5); // pegs
      k.as(PART.bars, () => {
        const grip: V3 = [hw, hy + hr - 0.01, hz - (low ? 0.24 : 0.1)]; k.pipe([[0, hy - 0.02, hz], [0.1, hy + hr, hz - 0.01], [hw * 0.7, hy + hr + 0.01, hz - 0.05], grip], 0.012, CHROME, 6); k.pipe([[hw * 0.7, hy + hr + 0.01, hz - 0.052], grip], 0.018, RUBBER, 7); k.pipe([[hw * 0.62, hy + hr, hz - 0.01], [hw * 0.95, hy + hr - 0.01, hz - (low ? 0.16 : 0.04)]], 0.006, STEEL, 4);
        k.pipe([[hw * 0.6, hy + hr, hz - 0.04], [hw * 0.8, hy + hr + 0.13, hz - 0.03]], 0.005, STEEL, 4); k.turned([[0, -0.012], [0.05, -0.008], [0.05, 0.008], [0, 0.012]], 10, PLASTIC, [hw * 0.82, hy + hr + 0.15, hz - 0.03]); k.quad([hw * 0.82 - 0.035, hy + hr + 0.125, hz - 0.047], [hw * 0.82 + 0.035, hy + hr + 0.125, hz - 0.047], [hw * 0.82 + 0.035, hy + hr + 0.175, hz - 0.047], [hw * 0.82 - 0.035, hy + hr + 0.175, hz - 0.047], CHROME, { from: [hw, hy, 2] });
        roundLamp(k, [0.16, hy - 0.08, hz + 0.09], [0.3, 0, 1], 0.026, k.right ? RIGHT : LEFT, 1, 0.03);
      });
      roundLamp(k, [0.13, b.seat - 0.12, back - 0.06], [0.4, 0, -1], 0.024, k.right ? RIGHT : LEFT, 1, 0.03);
    }
    if (low && d < 2) k.box(0.13, 0.24, 0.36, [0.235, 0.56, B - 0.02], TAN, 0.04); // saddlebags
  });
  k.as(PART.bars, () => {
    roundLamp(k, [0, hy - 0.09, hz + 0.16], [0, 0.03, 1], low ? 0.095 : 0.082, HEAD, d, low ? 0.13 : 0.1); k.box(0.2, 0.03, 0.06, [0, hy - 0.05, hz + 0.01], STEEL, 0); if (d < 2) k.box(0.13, 0.07, 0.05, [0, hy + 0.0, hz + 0.07], PLASTIC, 0.015);
    const m = d === 2 ? 2 : 8, c = d === 2 ? 1 : 4, R = r + 0.035, w = b.tyre * 0.72; k.grid(m, c, (i, j) => { const q = mix(low ? 0.0 : 0.45, low ? 3.0 : 2.5, i / m), x = mix(-1, 1, j / c); return [x * w, r + (R + 0.02 * (1 - x * x)) * Math.sin(q), F + (R + 0.02 * (1 - x * x)) * Math.cos(q)]; }, PAINT, { from: axle });
  });
  k.pipe([[0, hy - 0.2, hz - 0.01], top], 0.03, PLASTIC, s, false);
  { const m = d === 2 ? 2 : 7, c = d === 2 ? 1 : 4, R = r + 0.045, w = b.tyre * 0.85; k.grid(m, c, (i, j) => { const q = mix(low ? 0.5 : 1.0, low ? 3.1 : 2.5, i / m), x = mix(-1, 1, j / c); return [x * w, r + (R + 0.02 * (1 - x * x)) * Math.sin(q), B + (R + 0.02 * (1 - x * x)) * Math.cos(q)]; }, low ? PAINT : PLASTIC, { from: [0, r, B] }); }
  // Engine: the case, and one standing cylinder with fins, or two in a V.
  k.box(0.26, 0.2, 0.42, [0, 0.33, 0.02], STEEL, d ? 0 : 0.05); if (d < 2) k.both(() => { k.at([0.13, 0.33, -0.05], [0, 0, 0], () => { k.box(0.03, 0.15, 0.2, [0.012, 0, 0], low ? CHROME : PLASTIC, 0.012); }); });
  const barrel = (lean: number, z: number) => { k.at([0, 0.42, z], [lean, 0, 0], () => { const fins = d === 2 ? 1 : d ? 3 : 7, h = low ? 0.24 : 0.27; if (d === 2) k.box(0.18, h, 0.17, [0, h / 2, 0], STEEL); else { k.box(0.13, h, 0.13, [0, h / 2, 0], PLASTIC); for (let i = 0; i < fins; i++) k.box(0.19 + 0.02 * (i % 2), 0.012, 0.18, [0, 0.04 + (i * (h - 0.06)) / fins, 0], ALLOY); } k.box(0.17, 0.06, 0.16, [0, h + 0.02, 0], low ? CHROME : STEEL, d ? 0 : 0.02); }); };
  if (low) { barrel(0.42, 0.1); barrel(-0.42, -0.05); } else barrel(0.22, 0.08);
  // Exhaust, on the right as one sits, and the chain on the other side.
  k.pipe(low ? [[-0.09, 0.5, 0.24], [-0.15, 0.3, 0.3], [-0.17, 0.21, 0.05], [-0.18, 0.21, -0.5], [-0.18, 0.24, B - 0.34]] : [[-0.08, 0.56, 0.2], [-0.12, 0.36, 0.33], [-0.13, 0.22, 0.2], [-0.14, 0.22, -0.2], [-0.17, 0.33, B - 0.18]], (q) => 0.02 + 0.026 * ease(q, 0.55, 0.68), CHROME, d === 2 ? 3 : 8);
  if (low) { const back = B - 0.02; if (d < 2) { k.pipe([[0.11, b.seat - 0.06, back + 0.02], [0.11, b.seat + 0.26, back - 0.1], [0, b.seat + 0.31, back - 0.12], [-0.11, b.seat + 0.26, back - 0.1], [-0.11, b.seat - 0.06, back + 0.02]], 0.01, CHROME, 5, false); k.box(0.19, 0.17, 0.04, [0, b.seat + 0.18, back - 0.075], TAN, 0.018); } }
  k.box(0.14, 0.05, 0.03, [0, b.seat - 0.09, B - (low ? 0.33 : 0.24)], TAIL, d ? 0 : 0.012);
  if (!d) k.airy(() => { small(k, [0, low ? 0.5 : 0.56, B - (low ? 0.36 : 0.27)], Math.PI); });
  return { shape: k, wheels: { at: [[0, r, F, r, 1], [0, r, B, r, 0]], bars: [F - (F - hz) * 0.35, Math.atan2(F - hz, hy - r)] } };
}
export const motorbike = (d: Detail): Model => motor(d, STREET), cruiser = (d: Detail): Model => motor(d, CRUISER);
