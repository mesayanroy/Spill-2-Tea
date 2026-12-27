import { dummy, plate, roundLamp, wheel, type Detail } from './cars';
import type { Model, Wheels } from './models';
import { add, ease, GLOW, mix, PART, Shape, type Look, type V3 } from './shape';
import { ALLOY, CHROME, DARK, GLASS, GLOSS, HEAD, LEFT, PAINT, painted, PLASTIC, RIGHT, RUBBER, STEEL, TAIL, TYRE, WORDING } from './stuff';

const GREEN = painted('#1f6e3e', 0.28), YELLOW = painted('#efb711', 0.85), TRIM: Look = { c: '#1b1c1e', rough: 0.8 };

/** The three-wheeled rickshaw: a narrow nose, open sides, a canvas roof. */
export function auto(d: Detail): Model {
  const k = new Shape(), n = d === 2 ? 3 : d ? 5 : 10;
  const U = d === 2 ? 3 : d ? 4 : 8, Vv = d === 2 ? 2 : d ? 4 : 8;
  const roof = (i: number, j: number): V3 => { const z = mix(0.56, -1.2, j / Vv), t = i / U, x = 0.66 * Math.sin(Math.min(1, t / 0.86) * Math.PI * 0.5) ** 0.9, sag = 0.012 * Math.sin((j / Vv) * Math.PI * 3) ** 2; return [t > 0.86 ? 0.665 : x, t > 0.86 ? 1.44 : 1.735 - 0.17 * (x / 0.66) ** 2.6 - 0.05 * ease(-z, 0.7, 1.2) - 0.05 * ease(z, 0.3, 0.56) - sag, z]; };
  // Nose shield: narrow below, wide at the top, wrapped round the driver's knees.
  const nose = (u: number, v: number): V3 => { const y = mix(0.3, 0.98, v), w = mix(0.26, 0.6, ease(v, 0, 0.8)), front = mix(1.17, 0.86, ease(v, 0.15, 1)), back = mix(0.95, 0.5, ease(v, 0, 0.7)), a = u * Math.PI * 0.5, S = Math.sin(a) ** 0.75, C = Math.cos(a) ** 0.75; return [w * S, y, back + (front - back) * C]; };
  k.both(() => {
    k.grid(n, d === 2 ? 2 : d ? 3 : 7, (i, j) => nose(i / n, j / (d === 2 ? 2 : d ? 3 : 7)), GREEN, { from: [0, 0.6, 0.4] });
    if (d < 2) k.grid(n, 1, (i, j) => { const p = nose(i / n, 1); return j ? [p[0] * 0.9, p[1] - 0.02, p[2] - 0.06] : p; }, GREEN, { from: [0, 0, 0.4] });
    if (d < 2) k.grid(n, d ? 2 : 4, (i, j) => { const p = nose(i / n, j / (d ? 2 : 4)); return [p[0] * 0.94, p[1], p[2] - 0.03]; }, TRIM, { from: [0, 0.6, 0.4], flip: true });
    // Tub behind the seat, with the arch of the rear wheel left open.
    const hull = (s: number, v: number): V3 => { // s from the front of the wheel round to the middle of the tail
      const z1 = -0.42, z2 = -1.1, S = s < 0.6 ? s / 0.6 : 1, a = s < 0.6 ? 0 : ((s - 0.6) / 0.4) * (Math.PI / 2), low = s < 0.6 ? 0.29 + Math.sqrt(Math.max(0, 0.27 ** 2 - (mix(z1, z2, S) + 0.86) ** 2)) * (Math.abs(mix(z1, z2, S) + 0.86) < 0.27 ? 1 : 0) + 0.04 : 0.36, y = mix(low, 0.98, v), w = 0.645 - 0.03 * ease(y, 0.7, 1) - 0.03 * ease(0.5 - y, 0, 0.2);
      return [s < 0.6 ? w : w * Math.cos(a) ** 0.5, y, s < 0.6 ? mix(z1, z2, S) : z2 - 0.24 * Math.sin(a) ** 0.6 + 0.05 * ease(y, 0.55, 0.98)];
    };
    const m = d === 2 ? 4 : d ? 8 : 20, h = d === 2 ? 1 : d ? 2 : 5;
    k.grid(m, h, (i, j) => hull(i / m, j / h), GREEN, { from: [0, 0.6, -0.7] });
    if (d < 2) k.poly([[-0.42, 0.98], [-0.42, 0.36], [-1.12, 0.36], [-1.12, 0.98]], (z, y) => [0.6, y, z], TRIM, { from: [3, 0.6, -0.7] });
    k.grid(1, 1, (i, j) => [j ? 0 : 0.6, 0.97, i ? -1.28 : -0.62], TRIM, { from: [0, 0, 0] });
    if (d < 2) { k.grid(6, 1, (i, j) => { const q = (i / 6) * Math.PI; return [j ? 0.36 : 0.62, 0.33 + 0.272 * Math.sin(q), -0.86 + 0.272 * Math.cos(q)]; }, DARK, { from: [0.5, 0.3, -0.86], flip: true }); k.quad([0.36, 0.3, -0.6], [0.36, 0.3, -1.14], [0.36, 0.62, -1.14], [0.36, 0.62, -0.6], DARK, { from: [0, 0.4, -0.86] }); }
    // Step and floor.
    const edge = (i: number) => { const z = [-0.44, 0.35, 0.62, 0.82, 0.95][i]!; return [[0.62, 0.62, 0.53, 0.4, 0.27][i]!, z] as const; };
    k.grid(4, 1, (i, j) => { const [x, z] = edge(i); return [j ? 0 : x, 0.355, z]; }, TRIM, { from: [0, 0, 0] }); if (d < 2) k.grid(n, 1, (i, j) => { const p = nose(i / n, 0.09); return j ? [0, 0.357, 0.5] : [p[0] * 0.96, 0.357, p[2] - 0.025]; }, TRIM, { from: [0, 0, 0.6] }); k.grid(4, 1, (i, j) => { const [x, z] = edge(i); return [x + 0.004, j ? 0.36 : 0.27, z]; }, GREEN, { from: [0, 0.3, 0] });
    // Posts, and the canvas roof with its hanging edge.
    k.pipe([nose(0.93, 1), [0.585, 1.35, 0.55], [0.55, 1.57, 0.46]], 0.017, TRIM, d === 2 ? 3 : 6, false); if (d < 2) { k.pipe([[0.6, 0.35, -0.42], [0.6, 1.57, -0.42]], 0.016, TRIM, 6, false); k.pipe([[0.6, 0.78, 0.02], [0.6, 0.8, -0.42]], 0.014, STEEL, 5, false); }
    k.grid(U, Vv, roof, YELLOW, { from: [0, 0.9, -0.3] }); if (d < 2) k.grid(U, Vv, (i, j) => add(roof(i, j), [i === U ? -0.012 : 0, -0.012, 0]), { c: '#4e4a42', rough: 0.95 }, { from: [0, 0.9, -0.3], flip: true });
    // Canvas behind the passengers, with a small window.
    if (d < 2) k.grid(U, 4, (i, j) => { const t = roof(i, Vv), top: V3 = i === U ? [0.645, 1.46, -1.15] : [Math.min(t[0], 0.645), t[1] - 0.006, -1.196], x = Math.min(0.63, t[0] * 0.96); return [mix(x, top[0], j / 4), mix(0.95, top[1], j / 4), mix(-1.285, top[2], j / 4) + 0.08 * (1 - j / 4) * (x / 0.63) ** 6]; }, (i, j) => (i < (d ? 2 : 4) && (j === 1 || j === 2) ? { ...GLASS, glass: false, c: '#1b2224' } : YELLOW), { from: [0, 1.3, 0] });
    else k.quad([0, 0.96, -1.27], [0.62, 0.96, -1.2], [0.62, 1.55, -1.15], [0, 1.62, -1.2], YELLOW, { from: [0, 1.2, 0] });
    if (d < 2) k.grid(1, 1, (i, j) => [0.615, j ? 1.55 : 0.98, i ? -1.17 : -0.72], YELLOW, { from: [0, 1.2, -0.9] });
    roundLamp(k, [0.4, 0.42, -1.33], [0.1, 0, -1], 0.045, TAIL, d, 0.05); if (d < 2) { roundLamp(k, [0.52, 0.42, -1.3], [0.2, 0, -1], 0.035, k.right ? RIGHT : LEFT, 1, 0.05); roundLamp(k, [0.42, 0.72, 0.93], [0.4, 0, 1], 0.035, k.right ? RIGHT : LEFT, 1, 0.06); }
    if (!d) { k.pipe([[0.58, 1.06, 0.62], [0.7, 1.1, 0.7]], 0.008, STEEL, 4); k.box(0.13, 0.09, 0.02, [0.76, 1.12, 0.71], PLASTIC, 0.012); k.quad([0.71, 1.085, 0.698], [0.81, 1.085, 0.698], [0.81, 1.155, 0.698], [0.71, 1.155, 0.698], CHROME, { from: [0.76, 1.1, 2] }); }
  });
  if (d < 2) k.quad([-0.6, 0.25, 0.75], [0.6, 0.25, 0.75], [0.6, 0.3, -1.2], [-0.6, 0.3, -1.2], DARK, { from: [0, 3, 0] });
  // Front mudguard, lamp, windscreen.
  k.as(PART.bars, () => { k.grid(d === 2 ? 2 : 6, 1, (i, j) => { const q = mix(0.75, 2.7, i / (d === 2 ? 2 : 6)); return [j ? -0.075 : 0.075, 0.24 + 0.255 * Math.sin(q), 1.02 + 0.255 * Math.cos(q)]; }, GREEN, { from: [0, 0.24, 1.02] }); });
  { const p = nose(0, 0.62); roundLamp(k, [0, p[1], p[2] + 0.035], [0, 0.05, 1], 0.085, HEAD, d, 0.09); }
  const pane = (x: number, v: number): V3 => [x * mix(0.575, 0.54, v), mix(0.99, 1.55, v), mix(0.8, 0.5, v) - 0.13 * x * x];
  k.grid(d ? 1 : 4, 1, (i, j) => pane(mix(-1, 1, i / (d ? 1 : 4)), j), d ? { ...GLOSS } : GLASS, { from: [0, 1.2, -1] });
  if (d < 2) { k.both(() => { k.pipe([pane(0, 0), pane(0.5, 0), pane(1, 0)], 0.018, TRIM, 5, false); k.pipe([pane(0, 1), pane(0.5, 1), pane(1, 1)], 0.02, TRIM, 5, false); }); k.both(() => { k.grid(U, 1, (i, j) => { const t = roof(i, 0), x = Math.min(1, t[0] / 0.6), q = pane(x, 1); return j ? [Math.min(t[0], 0.655), Math.min(t[1], 1.735) - 0.004, 0.55] : i === U ? [0.655, 1.44, 0.55] : [q[0], q[1] - 0.01, q[2] + 0.012]; }, YELLOW, { from: [0, 1.4, -2] }); }); }
  const vinyl: Look = { c: '#22384a', rough: 0.55 };
  k.box(1.12, 0.14, 0.46, [0, 0.68, -0.56], vinyl, d ? 0 : 0.05); k.at([0, 0.72, -0.8], [-0.14, 0, 0], () => { k.box(1.12, 0.46, 0.1, [0, 0.24, 0], vinyl, d ? 0 : 0.04); });
  k.box(0.5, 0.12, 0.3, [-0.02, 0.66, 0.16], vinyl, d ? 0 : 0.045); if (d < 2) { k.box(0.42, 0.3, 0.26, [-0.02, 0.48, 0.14], TRIM, 0); k.box(1.1, 0.26, 0.4, [0, 0.48, -0.56], TRIM, 0); k.pipe([[-0.6, 0.93, -0.1], [0.6, 0.93, -0.1]], 0.016, STEEL, 6, false); }
  if (!d) {
    k.as(PART.bars, () => { k.pipe([[-0.33, 0.98, 0.5], [-0.12, 0.96, 0.6], [0.12, 0.96, 0.6], [0.33, 0.98, 0.5]], 0.016, STEEL, 6); for (const s of [1, -1]) k.pipe([[s * 0.24, 0.972, 0.543], [s * 0.36, 0.982, 0.485]], 0.021, RUBBER, 6); });
    k.box(0.24, 0.12, 0.1, [0, 0.99, 0.68], PLASTIC, 0.03); k.at([0, 1.0, 0.628], [0, Math.PI, 0], () => { k.airy(() => { k.quad([-0.1, -0.045, 0], [0.1, -0.045, 0], [0.1, 0.045, 0], [-0.1, 0.045, 0], WORDING, { word: 'dials' }); }); });
    k.box(0.16, 0.1, 0.09, [0.42, 1.06, 0.6], GLOSS, 0.015); k.at([0.42, 1.065, 0.553], [0, Math.PI, 0], () => { k.quad([-0.065, -0.032, 0], [0.065, -0.032, 0], [0.065, 0.032, 0], [-0.065, 0.032, 0], { ...WORDING, glow: GLOW.board }, { word: 'meter' }); });
    k.at([0, 0.85, -1.318], [-0.1, Math.PI, 0], () => { k.airy(() => { k.quad([-0.2, -0.055, 0], [0.2, -0.055, 0], [0.2, 0.055, 0], [-0.2, 0.055, 0], WORDING, { word: 'keep' }); }); });
    plate(k, [0, 0.62, -1.352], Math.PI, true, 0.08); for (let i = 0; i < 5; i++) k.box(0.34, 0.012, 0.01, [0, 0.44 + i * 0.025, -1.345], TRIM);
  } else dummy(k, -0.02, 0.68, 0.16, d);
  const at: [number, number, number, number, 0 | 1][] = [[0, 0.215, 1.02, 0.215, 1]]; wheel(k, PART.wheel, 0.05, 0.215, 1.02, 0.215, 0.1, 'steel', d === 0 ? 1 : d); k.as(PART.wheel, () => { k.at([0, 0.215, 1.02], [0, Math.PI, 0], () => { k.turned([[0, 0], [0, 0.2]], 10, STEEL); }); });
  k.both(() => { const i = k.right ? 2 : 1, x = 0.53; at[i] = [k.right ? -x : x, 0.215, -0.86, 0.215, 0]; wheel(k, PART.wheel + i, x, 0.215, -0.86, 0.215, 0.12, 'steel', d); });
  const wheels: Wheels = { at, bars: [0.88, 0.32] };
  return { shape: k, wheels };
}

/** A wheel with thin spokes or a pressed disc, seen from both sides. */
export function thin(k: Shape, part: number, y: number, z: number, r: number, t: number, spokes: number, d: Detail, rim: Look) {
  k.as(part, () => {
    k.both(() => { k.at([0, y, z], [0, 0, 0], () => {
      const n = d === 2 ? 8 : d ? 12 : 24; k.turned([[t * 0.28, r - t * 0.95], [t * 0.5, r - t * 0.45], [0, r]], n, TYRE); if (d < 2) k.turned([[t * 0.3, r - t * 1.35], [t * 0.34, r - t * 0.85]], n, rim, [0, 0, 0]);
      if (d < 2) { k.turned([[0, r - t * 1.35], [t * 0.3, r - t * 1.35]], n, rim, [0, 0, 0]); k.turned([[0.03, 0], [0.03, 0.018], [0, 0.024]], 8, STEEL); }
      for (let i = 0; i < (d === 2 ? 0 : d ? Math.min(6, spokes) : spokes); i++) { const a = ((i + (k.right ? 0.5 : 0)) / spokes) * Math.PI * 2, w = spokes > 8 ? 0.0016 : r * 0.11, l = r - t * 1.3, P = (q: number, s: number, x: number): V3 => [x, Math.sin(a) * q + Math.cos(a) * s, Math.cos(a) * q - Math.sin(a) * s]; k.quad(P(0.016, -w, 0.026), P(0.016, w, 0.026), P(l, w * 0.8, t * 0.25), P(l, -w * 0.8, t * 0.25), spokes > 8 ? CHROME : rim, { from: [-1, 0, 0] }); }
    }); });
  });
}

/** A scooter with a step-through floor, a rounded apron and a long seat. */
export function scooter(d: Detail): Model {
  const k = new Shape(), F = 0.62, B = -0.62, r = 0.225, n = d === 2 ? 3 : d ? 5 : 9, N = d === 2 ? 3 : d ? 5 : 9;
  thin(k, PART.wheel, r, F + 0.03, r, 0.095, 6, d, ALLOY); thin(k, PART.wheel + 1, r, B, r, 0.1, 6, d, ALLOY);
  // Tail: a teardrop over the rear wheel.
  const tail = (u: number, v: number): V3 => { const z = mix(-0.2, -0.93, v), w = (0.05 + 0.11 * Math.sin(Math.min(1, v * 1.5 + 0.12) * Math.PI * 0.5)) * (1 - 0.55 * ease(v, 0.55, 1)), lo = mix(0.34, 0.6, ease(v, 0, 0.9)), hi = 0.74 + 0.04 * v, a = u * Math.PI; return [w * Math.sin(a) ** 0.7, mix(lo, hi, (1 - Math.cos(a)) / 2), z]; };
  k.both(() => {
    k.grid(n, N, (i, j) => tail(i / n, j / N), PAINT, { from: [0, 0.6, -0.5] });
    k.grid(1, n, (i, j) => (i ? [0, tail(0, 1)[1] + (tail(1, 1)[1] - tail(0, 1)[1]) * 0.5, -0.94] : tail(j / n, 1)), PAINT, { from: [0, 0.65, 0] });
    // Apron, floor board and the hump in front of the seat.
    const apron = (u: number, v: number): V3 => { const y = mix(0.3, 0.92, v), w = mix(0.16, 0.24, ease(v, 0.1, 0.6)) - 0.09 * ease(v, 0.75, 1); return [w * u, y, mix(0.42, 0.3, v) + 0.1 * (1 - u ** 2.4) - 0.02]; };
    k.grid(d === 2 ? 1 : d ? 3 : 6, d === 2 ? 1 : d ? 3 : 7, (i, j) => apron(i / (d === 2 ? 1 : d ? 3 : 6), j / (d === 2 ? 1 : d ? 3 : 7)), PAINT, { from: [0, 0.6, 0] });
    k.grid(d === 2 ? 1 : 3, d === 2 ? 1 : 3, (i, j) => { const p = apron(i / (d === 2 ? 1 : 3), j / (d === 2 ? 1 : 3)); return [p[0], p[1], p[2] - 0.09 + 0.05 * (i / 3)]; }, PLASTIC, { from: [0, 0.6, 1] });
    k.box(0.17, 0.05, 0.62, [0.085, 0.295, 0.1], PLASTIC, d ? 0 : 0.015);
    // The long seat.
    const seat = (i: number, j: number): V3 => { const v = j / N, z = mix(-0.08, -0.78, v), w = mix(0.1, 0.135, ease(v, 0, 0.35)) - 0.03 * ease(v, 0.8, 1), a = (i / n) * Math.PI * 0.5; return [w * Math.sin(a) ** 0.6, 0.745 + (0.075 + 0.03 * ease(v, 0.5, 0.62)) * Math.cos(a) ** 0.55 - 0.02 * (1 - ease(v, 0, 0.12)), z]; };
    k.grid(n, N, seat, { c: '#26211f', rough: 0.7 }, { from: [0, 0.7, -0.4] });
    if (d === 2) return;
    k.poly([[-0.08, 0.32], [-0.2, 0.32], [-0.26, 0.74], [-0.08, 0.74]], (z, y) => [0.1, y, z], PLASTIC, { from: [0, 0.5, -0.2] });
    k.pipe([[0.13, 0.86, -0.5], [0.135, 0.87, -0.78], [0.09, 0.88, -0.92], [0, 0.88, -0.95]], 0.012, CHROME, 5, false);
    k.as(PART.bars, () => {
      k.pipe([[0, 0.99, 0.32], [0.16, 1.0, 0.3], [0.32, 0.985, 0.22]], 0.014, PLASTIC, 6); k.pipe([[0.2, 0.998, 0.285], [0.335, 0.982, 0.21]], 0.02, RUBBER, 6); k.pipe([[0.18, 0.985, 0.33], [0.3, 0.975, 0.28]], 0.006, STEEL, 4);
      k.pipe([[0.2, 1.0, 0.28], [0.25, 1.1, 0.27]], 0.005, STEEL, 4); k.box(0.1, 0.065, 0.02, [0.27, 1.13, 0.27], PLASTIC, 0.012); k.quad([0.23, 1.105, 0.258], [0.31, 1.105, 0.258], [0.31, 1.155, 0.258], [0.23, 1.155, 0.258], CHROME, { from: [0.27, 1.1, 2] });
      k.grid(4, 4, (i, j) => { const a = (i / 4) * Math.PI * 0.5, v = j / 4; return [0.115 * Math.sin(a) * (1 - 0.3 * v), 0.92 + 0.13 * v, 0.29 + (0.15 - 0.06 * v) * Math.cos(a)]; }, PAINT, { from: [0, 0.95, 0.2] });
      roundLamp(k, [0.1, 0.96, 0.385], [0.55, 0, 1], 0.024, k.right ? RIGHT : LEFT, 1, 0.03);
      k.pipe([[0.07, r, F + 0.03], [0.07, 0.5, F - 0.11]], 0.017, STEEL, 6);
    });
    roundLamp(k, [0.1, 0.66, -0.93], [0.5, 0, -1], 0.024, k.right ? RIGHT : LEFT, 1, 0.03);
  });
  k.as(PART.bars, () => {
    roundLamp(k, [0, 0.985, 0.425], [0, 0.05, 1], 0.062, HEAD, d, 0.05); k.pipe([[0, 0.45, F - 0.2], [0, 1.0, 0.3]], 0.024, PLASTIC, d === 2 ? 3 : 6, false);
    k.grid(d === 2 ? 2 : 7, d === 2 ? 1 : 4, (i, j) => { const q = mix(0.1, 2.5, i / (d === 2 ? 2 : 7)), v = j / (d === 2 ? 1 : 4), x = mix(-1, 1, v); return [x * 0.072, r + (0.255 + 0.025 * (1 - x * x)) * Math.sin(q), F + 0.03 + (0.255 + 0.025 * (1 - x * x)) * Math.cos(q)]; }, PAINT, { from: [0, r, F] });
  });
  k.grid(d === 2 ? 1 : 5, 1, (i, j) => { const q = mix(1.1, 3.0, i / (d === 2 ? 1 : 5)); return [j ? -0.07 : 0.07, r + 0.26 * Math.sin(q), B + 0.26 * Math.cos(q)]; }, PLASTIC, { from: [0, r, B] });
  k.box(0.2, 0.05, 0.03, [0, 0.69, -0.945], TAIL, d ? 0 : 0.012);
  if (d < 2) { k.box(0.1, 0.16, 0.34, [0.06, 0.3, -0.42], STEEL, 0.03); k.pipe([[-0.1, 0.27, -0.3], [-0.12, 0.27, -0.5], [-0.13, 0.33, -0.9]], (t) => 0.02 + 0.02 * ease(t, 0.3, 0.6), CHROME, 7); k.pipe([[0.05, 0.2, -0.1], [0.12, 0.05, -0.13], [0.13, 0.02, -0.1]], 0.008, STEEL, 4); }
  if (!d) { k.airy(() => { small(k, [0, 0.52, -0.955], Math.PI); }); k.box(0.12, 0.05, 0.05, [0, 1.0, 0.27], PLASTIC, 0.015); }
  return { shape: k, wheels: { at: [[0, r, F + 0.03, r, 1], [0, r, B, r, 0]], bars: [F + 0.06, 0.38] } };
}
/** The little plate of a two-wheeler. */
export function small(k: Shape, p: V3, turn: number) { k.at(p, [0.2, turn, 0], () => { k.box(0.2, 0.1, 0.008, [0, 0, 0], WORDING, 0, 'K'); k.quad([-0.05, 0.004, 0.005], [0.05, 0.004, 0.005], [0.05, 0.044, 0.005], [-0.05, 0.044, 0.005], WORDING, { word: 'state' }); }); }

/** An upright roadster with mudguards, a carrier and a bell. */
export function bicycle(d: Detail): Model {
  const k = new Shape(), r = 0.335, F = 0.54, B = -0.54, s = d === 2 ? 3 : d ? 4 : 7, tube = (a: V3, b: V3, q = 0.015, look: Look = PAINT) => { k.pipe([a, b], q, look, s, false); };
  thin(k, PART.wheel, r, F, r, 0.034, 20, d, CHROME); thin(k, PART.wheel + 1, r, B, r, 0.034, 20, d, CHROME);
  const crank: V3 = [0, 0.29, -0.09], saddle: V3 = [0, 0.8, -0.27], head0: V3 = [0, 0.66, 0.33], head1: V3 = [0, 0.84, 0.27];
  tube(crank, saddle); tube(crank, head0, 0.017); tube([0, 0.76, -0.258], head1); tube(head0, head1, 0.02);
  k.both(() => { tube([0.012, 0.75, -0.255], [0.05, r, B], 0.008); tube([0.02, 0.29, -0.1], [0.05, r, B], 0.009); if (d < 2) { k.as(PART.wheel + 2, () => { k.pipe([[0.055, 0.29, -0.09], [0.075, 0.29 + (k.right ? 0.165 : -0.165), -0.09]], 0.009, CHROME, 5); k.box(0.09, 0.02, 0.06, [0.125, 0.29 + (k.right ? 0.165 : -0.165), -0.09], RUBBER, 0.006); }); k.pipe([[0.05, 0.7, -0.4], [0.06, 0.7, -0.78]], 0.006, STEEL, 4); k.pipe([[0.055, r, B], [0.06, 0.7, -0.74]], 0.005, STEEL, 4); } });
  if (d < 2) { k.as(PART.wheel + 2, () => { k.turned([[0.045, 0.085], [0.045, 0.095], [0.04, 0.095]], 18, CHROME, [-0.095, 0.29, -0.09]); }); for (const y of [0.09, -0.088]) k.box(0.006, 0.01, 0.47, [-0.05, 0.31 + y * 0.8, -0.32], STEEL); for (let i = 0; i < 4; i++) k.box(0.12, 0.008, 0.012, [0, 0.705, -0.44 - i * 0.1], STEEL); }
  k.pipe([[0, 0.8, -0.27], [0, 0.89, -0.295]], 0.012, CHROME, s, false);
  k.both(() => { k.grid(d === 2 ? 1 : 3, d === 2 ? 2 : 6, (i, j) => { const v = j / (d === 2 ? 2 : 6), a = (i / (d === 2 ? 1 : 3)) * Math.PI * 0.5, w = mix(0.022, 0.1, ease(v, 0.25, 0.8)); return [w * Math.sin(a), 0.9 + 0.045 * Math.cos(a) + 0.012 * v, mix(-0.13, -0.41, v)]; }, { c: '#4a2c1b', rough: 0.6 }, { from: [0, 0.85, -0.3] }); });
  const guard = (z: number, from: number, to: number) => { const m = d === 2 ? 3 : d ? 6 : 12; k.grid(m, 2, (i, j) => { const q = mix(from, to, i / m); return [(j - 1) * 0.026, r + (0.352 + (j === 1 ? 0.012 : 0)) * Math.sin(q), z + (0.352 + (j === 1 ? 0.012 : 0)) * Math.cos(q)]; }, PAINT, { from: [0, r, z] }); };
  guard(B, 0.9, 3.4);
  k.as(PART.bars, () => {
    guard(F, 0.75, 2.6); k.both(() => { k.pipe([[0.012, 0.67, 0.335], [0.048, 0.6, 0.375], [0.05, r, F]], 0.009, PAINT, s, false); k.pipe([[0, 0.98, 0.235], [0.1, 1.0, 0.27], [0.24, 0.99, 0.2], [0.27, 0.98, 0.06]], 0.011, CHROME, s); k.pipe([[0.262, 0.983, 0.11], [0.272, 0.978, 0.0]], 0.016, RUBBER, 6); });
    k.pipe([[0, 0.84, 0.27], [0, 0.98, 0.235]], 0.013, CHROME, s, false); roundLamp(k, [0, 0.86, 0.36], [0, 0, 1], 0.04, HEAD, d ? 1 : 0, 0.06); if (!d) k.turned([[0.03, 0], [0.028, 0.018], [0, 0.026]], 10, CHROME, [0.12, 1.02, 0.27]);
  });
  if (d < 2) { k.box(0.05, 0.05, 0.02, [0, 0.62, -0.88], TAIL, 0.008); }
  return { shape: k, wheels: { at: [[0, r, F, r, 1], [0, r, B, r, 0], [0, 0.29, -0.09, r * 2.6, 0]], bars: [0.49, 0.31] } };
}
