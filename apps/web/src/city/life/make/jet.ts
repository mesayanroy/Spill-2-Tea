import type { Detail } from './cars';
import type { Model } from './models';
import { add, curve, ease, GLOW, mix, PART, Shape, type Look, type V3 } from './shape';
import { ALLOY, DARK, GLOSS, painted, PANE, STEEL, TYRE, WORDING } from './stuff';

export const CREAM = painted('#f3ead9', 0.24), CLAY = painted('#a8432b', 0.24), GREY: Look = { c: '#b9bdc0', rough: 0.35, metal: 0.25 }, METAL: Look = { c: '#c9ccce', rough: 0.22, metal: 0.95 }, BELLY: Look = { c: '#d5cfc3', rough: 0.35 };
/** The tube: its middle is 4.05 m up, it is 3.95 m wide. The cabin floor lies at 3.62. */
export const TUBE = { y: 4.05, r: 1.975, nose: 18.5, tail: -18.5, floor: 3.42, windowY: 4.42, first: 11.6, pitch: 0.82, count: 27 };
const width = curve([[-18.5, 0.09], [-17, 0.2], [-14, 0.5], [-11, 0.8], [-7.5, 0.985], [-6, 1], [12.5, 1], [14.5, 0.93], [16.2, 0.76], [17.4, 0.52], [18.1, 0.3], [18.42, 0.13], [18.5, 0.01]]);
const lift = curve([[-18.5, 1.42], [-14, 0.86], [-10, 0.34], [-6.5, 0], [12.5, 0], [15, -0.08], [17, -0.26], [18.5, -0.46]]);
/** A point of the hull: `a` runs from the top (0) round the left side to the bottom (pi). */
export function hull(z: number, a: number, off = 0): V3 { const r = width(z) * TUBE.r + off; return [Math.sin(a) * r, TUBE.y + lift(z) + Math.cos(a) * r * (1 + 0.03 * Math.max(0, -Math.cos(a))), z]; }
const angle = (y: number) => Math.acos((y - TUBE.y) / TUBE.r);

/** A wing-like surface from section to section: front edge, back edge, thickness, all along `at`. */
type Rib = { at: V3; chord: number; thick: number; };
function foil(k: Shape, ribs: readonly Rib[], look: (i: number, j: number) => Look, d: Detail, upright = false, from?: V3) {
  const prof: [number, number][] = d === 2 ? [[1, 0], [0.4, 0.5], [0, 0], [0.4, -0.4], [1, 0]] : d ? [[1, 0], [0.6, 0.42], [0.22, 0.5], [0, 0], [0.22, -0.38], [0.6, -0.3], [1, 0]] : [[1, 0], [0.78, 0.24], [0.52, 0.44], [0.28, 0.5], [0.1, 0.36], [0.02, 0.15], [0, 0], [0.02, -0.12], [0.1, -0.27], [0.28, -0.38], [0.52, -0.33], [0.78, -0.17], [1, 0]];
  k.grid(ribs.length - 1, prof.length - 1, (i, j) => { const r = ribs[i]!, [c, t] = prof[j]!; return upright ? [r.at[0] + t * r.thick, r.at[1], r.at[2] - c * r.chord] : [r.at[0], r.at[1] + t * r.thick, r.at[2] - c * r.chord]; }, look, { flip: !upright, from });
  const tip = ribs[ribs.length - 1]!; for (let j = 0; j + 1 < prof.length / 2; j++) { const P = (q: number): V3 => { const [c, t] = prof[q]!; return upright ? [tip.at[0] + t * tip.thick, tip.at[1], tip.at[2] - c * tip.chord] : [tip.at[0], tip.at[1] + t * tip.thick, tip.at[2] - c * tip.chord]; }; const n = prof.length - 1; k.quad(P(j), P(j + 1), P(n - j - 1), P(n - j), look(0, 0), { from: add(tip.at, upright ? [0, -3, 0] : [-3, 0, 0]) }); }
}
const WING: Rib[] = [
  { at: [1.2, 2.72, 5.2], chord: 6.6, thick: 0.95 }, { at: [2.1, 2.78, 4.5], chord: 5.9, thick: 0.82 }, { at: [5.9, 3.18, 1.85], chord: 3.85, thick: 0.5 }, { at: [11, 3.74, -0.72], chord: 2.55, thick: 0.31 }, { at: [15.6, 4.27, -3.02], chord: 1.55, thick: 0.17 },
  { at: [16.25, 4.52, -3.38], chord: 1.36, thick: 0.13 }, { at: [16.62, 5.1, -3.9], chord: 1.12, thick: 0.1 }, { at: [16.86, 6.1, -4.75], chord: 0.66, thick: 0.06 },
];
/** Where the engines hang. The program turns the fans about this line. */
export const ENGINE: V3 = [5.75, 2.02, 3.3];

function engine(k: Shape, d: Detail) {
  const [x, y, z] = ENGINE, n = d === 2 ? 8 : d ? 14 : 28, spin = (p: readonly (readonly [number, number])[], look: Look | ((j: number) => Look), flip = true) => { k.grid(n, p.length - 1, (i, j) => { const a = (i / n) * Math.PI * 2, [dz, r] = p[j]!; return [x + Math.cos(a) * r, y + Math.sin(a) * r * (Math.sin(a) < 0 ? 0.96 : 1), z + dz]; }, typeof look === 'function' ? (_, j) => look(j) : look, { flip }); };
  if (d === 2) { spin([[1.5, 0], [1.6, 0.9], [0, 1.08], [-2.2, 0.75], [-2.2, 0]], (j) => (j === 0 || j === 3 ? DARK : CLAY)); return; }
  spin([[1.62, 0.88], [1.72, 0.93], [1.7, 1.0], [1.45, 1.06]], METAL); spin([[1.45, 1.06], [0.8, 1.12], [0, 1.12], [-1.0, 1.0], [-1.75, 0.84]], CLAY); spin([[-1.75, 0.84], [-1.72, 0.8], [-1.0, 0.8]], DARK);
  spin([[-1.4, 0.62], [-2.1, 0.52], [-2.7, 0.36]], STEEL); spin([[-2.5, 0.3], [-2.9, 0.17], [-3.2, 0]], STEEL); spin([[1.62, 0.88], [1.2, 0.86], [0.7, 0.9]], GREY); spin([[0.68, 0], [0.68, 0.9]], DARK, false); spin([[-2.6, 0], [-2.55, 0.35]], DARK); spin([[-1.2, 0.5], [-1.2, 0.82]], DARK);
  k.as(PART.fan, () => {
    const blades = d ? 9 : 18; for (let i = 0; i < blades; i++) { const a = (i / blades) * Math.PI * 2, w = (Math.PI * 2 * 0.92) / blades, g = k.newGroup(), P = (r: number, q: number, dz: number): V3 => [x + Math.cos(a + q) * r, y + Math.sin(a + q) * r, z + 0.92 + dz]; k.grid(2, 1, (u, v) => { const r = [0.24, 0.55, 0.865][u]!; return P(r, (v ? 1 : -0.1) * w * 0.55 + u * 0.05, v ? -0.1 : 0.06); }, { c: '#3b3e43', rough: 0.35, metal: 0.8 }, { group: g, from: [x, y, z - 9] }); }
    k.grid(d ? 8 : 14, 3, (i, j) => { const a = (i / (d ? 8 : 14)) * Math.PI * 2, r = [0.27, 0.21, 0.1, 0][j]!; return [x + Math.cos(a) * r, y + Math.sin(a) * r, z + [0.95, 1.12, 1.24, 1.28][j]!]; }, (i, j) => (j === 1 && i < 3 ? { c: '#e9e4d8', rough: 0.4 } : STEEL), { from: [x, y, z] });
  });
  k.grid(4, 1, (i, j) => [x + (j ? 0.09 : -0.09), i < 2 ? y + 1.08 + i * 0.12 : y + 1.35, z + [0.9, 0.2, -1, -2.4][Math.min(3, i)]!], BELLY, { from: [x, y, z] }); for (const s of [1, -1]) k.quad([x + s * 0.09, y + 0.98, z + 0.95], [x + s * 0.09, y + 0.7, z - 1.9], [x + s * 0.09, 3.1, z - 2.6], [x + s * 0.09, 3.1, z + 0.1], BELLY, { from: [x, y + 1, z] });
}

/** One wing with its engine. The cabin has them too, to look out at. */
export function wing(k: Shape, d: Detail) {
  const D = d === 2 ? [0, 2, 4, 7] : d ? [0, 1, 2, 3, 4, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7], ribs = D.map((i) => WING[i]!), tipAt = ribs.length - (d === 2 ? 1 : 3), top = d === 2 ? 2 : d ? 3 : 6;
  foil(k, ribs, (i, j) => (i >= tipAt ? CLAY : !d && (j === top || j === top - 1) ? METAL : GREY), d);
  engine(k, d);
  if (!d) for (const x of [4.0, 7.7, 10.4]) { const t = (x - 2.1) / 13.5, z = mix(-1.3, -4.4, t), y = mix(2.78, 4.22, t); k.pipe([[x, y - 0.1, z + 1.1], [x, y - 0.26, z + 0.3], [x, y - 0.22, z - 0.5], [x, y - 0.05, z - 1.0]], (q) => 0.13 * Math.sin(Math.min(1, q * 0.9 + 0.1) * Math.PI) ** 0.6 + 0.01, GREY, 6); }
}

/** A twin-engine airliner, 37 m long. Its livery is that of an airline which does not exist. */
export function jet(d: Detail): Model {
  const k = new Shape(), zs = d === 2 ? [18.5, 17.4, 14.5, 12.5, -6, -11, -18.5] : d ? [18.5, 18.42, 18.1, 17.4, 16.2, 14.5, 12.5, 6, 0, -6, -9, -12, -15, -17.4, -18.5] : [18.5, 18.46, 18.36, 18.1, 17.75, 17.4, 16.85, 16.2, 15.4, 14.5, 13.5, 12.5, 9, 5, 1, -3, -6, -7.5, -9, -10.5, -12, -13.5, -15, -16.3, -17.5, -18.5], n = d === 2 ? 4 : d ? 8 : 16;
  k.both(() => {
    k.grid(zs.length - 1, n, (i, j) => hull(zs[i]!, (j / n) * Math.PI), (i, j) => { const a = ((j + 0.5) / n) * Math.PI, z = (zs[i]! + zs[i + 1]!) / 2; return z < -13.4 ? CLAY : a > 2.45 ? BELLY : CREAM; }, { from: [0, TUBE.y, 0] });
    const lie = (z0: number, z1: number, a0: number, a1: number, u: number, v: number, off: number, look: Look | ((i: number, j: number) => Look | null), word?: Parameters<Shape['grid']>[4]) => k.grid(u, v, (i, j) => hull(mix(z0, z1, i / u), mix(a1, a0, j / v), off), look, { from: [0, TUBE.y, (z0 + z1) / 2], ...word });
    // A band of clay under the windows that climbs to the tail.
    k.grid(d === 2 ? 3 : d ? 8 : 26, 1, (i, j) => { const z = mix(15.6, -13.5, i / (d === 2 ? 3 : d ? 8 : 26)), c = 1.88 - 0.57 * ease(-z, 4, 13.5); return hull(z, c + (j ? -1 : 1) * mix(0.028, 0.12, ease(-z, 3, 13.5)), d === 2 ? 0.06 : 0.012); }, CLAY, { from: [0, TUBE.y, 0] });
    // Cockpit windows.
    // A belt of three panes a side between two heights, which follows the nose round from its middle.
    const crest = (y: number) => { let a = 14, b = 18.49; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (hull(m, 0)[1] > y) a = m; else b = m; } return a; };
    const cock = (s: number, v: number): V3 => { const y = mix(mix(4.3, 4.5, s), mix(4.86, 4.93, s) - 0.1 * ease(s, 0.72, 1), v), z = mix(crest(y), mix(15.75, 15.95, v), s ** 1.7), r = width(z) * TUBE.r; return hull(z, Math.acos(Math.min(1, Math.max(-1, (y - TUBE.y - lift(z)) / r))), d === 2 ? 0.05 : 0.014); };
    for (const [a, b] of d === 2 ? [[0, 1]] as const : [[0.02, 0.4], [0.425, 0.7], [0.725, 1]] as const) { const n = d === 2 ? 3 : d ? 2 : 6; k.grid(n, d ? 1 : 3, (i, j) => cock(mix(a, b, i / n), j / (d ? 1 : 3)), PANE, { from: [0, 3.9, 14] }); }
    // Cabin windows, doors, name.
    const lit: Look = { ...PANE, glow: GLOW.window };
    if (d === 2) lie(12, -10, angle(4.55), angle(4.28), 2, 1, 0.03, PANE);
    else for (let i = 0; i < TUBE.count; i++) {
      const z = TUBE.first - i * TUBE.pitch, a = angle(TUBE.windowY), w = 0.125, h = 0.088;
      if (d) { lie(z + w, z - w, a - h, a + h, 1, 1, 0.025, lit); continue; }
      const g = k.newGroup(), g2 = k.newGroup(), P = (q: number, s: number, off: number) => { const t = (q / 10) * Math.PI * 2, C = Math.cos(t), S = Math.sin(t); return hull(z + w * s * Math.sign(C) * Math.abs(C) ** 0.7, a - h * s * Math.sign(S) * Math.abs(S) ** 0.7, off); };
      k.grid(10, 1, (q, j) => P(q % 10, j ? 0.97 : 1.28, 0.008), GREY, { group: g, from: [0, TUBE.y, z] }); k.grid(10, 1, (q, j) => P(q % 10, j ? 0 : 0.97, 0.008), lit, { group: g2, from: [0, TUBE.y, z] });
    }
    for (const [z, w] of [[13.35, 0.44], [-10.6, 0.42]] as const) if (d < 2) { const a0 = angle(5.25), a1 = angle(3.42), t = 0.018; for (const [p, q, r, s] of [[z + w, z + w - t * 2, a0, a1], [z - w + t * 2, z - w, a0, a1], [z + w, z - w, a0, a0 + t], [z + w, z - w, a1 - t, a1]] as const) lie(p, q, r, s, 1, p - q > 0.1 ? 1 : 6, 0.01, { c: '#8a7c6c', rough: 0.5 }); if (!d) lie(z + 0.1, z - 0.1, angle(4.62), angle(4.42), 1, 1, 0.014, PANE); }
    for (const z of [2.3, 1.2]) if (!d) { const a0 = angle(5.0), a1 = angle(3.95), t = 0.012; for (const [p, q, r, s] of [[z + 0.3, z + 0.27, a0, a1], [z - 0.27, z - 0.3, a0, a1], [z + 0.3, z - 0.3, a0, a0 + t], [z + 0.3, z - 0.3, a1 - t, a1]] as const) lie(p, q, r, s, 1, 3, 0.01, { c: '#8a7c6c', rough: 0.5 }); }
    if (d < 2) lie(k.right ? 11.9 : 11.9, 5.3, angle(5.62), angle(4.86), 8, 3, 0.012, { ...WORDING, c: '#f3ead9', rough: 0.24 }, { word: 'airline', backwards: k.right });
    wing(k, d);
    if (d < 2) k.grid(d ? 6 : 12, d ? 4 : 6, (i, j) => { const t = i / (d ? 6 : 12), z = mix(8.2, -5.4, t), v = j / (d ? 4 : 6), a = mix(2.02, Math.PI, v), b = Math.sin(t * Math.PI) ** 0.9, p = hull(z, a, 0.004); return [p[0] * (1 + 0.14 * b * ease(v, 0, 0.35)), p[1] - 0.44 * b * ease(v, 0, 0.6), z]; }, BELLY, { from: [0, TUBE.y, 1] });
    // Tailplane.
    foil(k, [{ at: [0.2, 5.1, -14.2], chord: 3.5, thick: 0.42 }, { at: [1.0, 5.18, -14.75], chord: 3.1, thick: 0.34 }, { at: [6.2, 5.75, -17.6], chord: 1.35, thick: 0.13 }], () => GREY, d);
    // Main wheels and their legs.
    if (d < 2) { k.pipe([[3.0, 2.75, -0.95], [3.05, 0.62, -0.95]], 0.11, STEEL, 8); k.pipe([[3.0, 2.3, -0.95], [2.2, 2.75, -0.5]], 0.05, STEEL, 5); k.quad([3.45, 1.0, -1.45], [3.45, 1.0, -0.45], [3.35, 2.6, -0.45], [3.35, 2.6, -1.45], GREY, { from: [0, 1.5, -1] }); k.quad([3.44, 1.0, -1.45], [3.44, 1.0, -0.45], [3.34, 2.6, -0.45], [3.34, 2.6, -1.45], GREY, { from: [9, 1.5, -1] }); }
    k.as(PART.wheel + (k.right ? 2 : 1), () => { for (const x of [2.72, 3.34]) tyre(k, x, 0.58, -0.95, 0.58, 0.4, d); });
    k.as(PART.wheel, () => { tyre(k, 0.22, 0.38, 12.05, 0.38, 0.22, d); });
  });
  // Fin, with the cup on both sides.
  const fin: Rib[] = [{ at: [0, 5.55, -11.2], chord: 6.3, thick: 0.42 }, { at: [0, 6.2, -12.35], chord: 5.35, thick: 0.4 }, { at: [0, 9.2, -14.55], chord: 3.6, thick: 0.27 }, { at: [0, 11.55, -16.25], chord: 2.25, thick: 0.15 }];
  foil(k, d === 2 ? [fin[1]!, fin[3]!] : fin, () => CLAY, d, true);
  // The cup lies on the fin, wherever that is.
  const on = (y: number, c: number): V3 => { let i = 0; while (i < fin.length - 2 && fin[i + 1]!.at[1] < y) i++; const A = fin[i]!, B = fin[i + 1]!, t = (y - A.at[1]) / (B.at[1] - A.at[1]), swell = curve([[0, 0], [0.02, 0.15], [0.1, 0.36], [0.28, 0.5], [0.52, 0.44], [0.78, 0.24], [1, 0]])(c); return [mix(A.thick, B.thick, t) * swell + 0.014, y, mix(A.at[2], B.at[2], t) - c * mix(A.chord, B.chord, t)]; };
  if (d < 2) k.airy(() => { k.both(() => { k.grid(5, 4, (i, j) => { const y = mix(7.35, 9.45, j / 4), p = mix(-13.95, -16.05, i / 5) - 0.62 * (y - 7.35), A = on(y, 0), B = on(y, 1); return on(y, (A[2] - p) / (A[2] - B[2])); }, CLAY, { word: 'bigCup', from: [-3, 8, -15.5], backwards: k.right }); }); });
  if (d < 2) { k.pipe([[0, 2.35, 12.35], [0, 0.42, 12.05]], 0.085, STEEL, 8); k.pipe([[0, 1.4, 12.2], [0, 2.3, 13.1]], 0.045, STEEL, 5); for (const s of [1, -1]) k.box(0.02, 0.75, 0.9, [s * 0.36, 1.95, 12.4], BELLY); k.box(0.3, 0.2, 0.08, [0, 1.35, 12.33], GLOSS, 0.03); k.box(0.24, 0.13, 0.03, [0, 1.35, 12.38], { c: '#f4f7fa', rough: 0.1, glow: GLOW.head }, 0.01); }
  // Lamps: red on the left wing, green on the right, white at the tail, a red flash above and below.
  k.box(0.16, 0.09, 0.2, [16.3, 4.62, -3.5], { c: '#d8433c', rough: 0.2, glow: GLOW.red }, 0); k.box(0.16, 0.09, 0.2, [-16.3, 4.62, -3.5], { c: '#37c96b', rough: 0.2, glow: GLOW.green }, 0);
  k.both(() => { k.box(0.12, 0.08, 0.14, [16.25, 4.5, -4.72], { c: '#f0f0f0', rough: 0.2, glow: GLOW.strobe }, 0); k.box(0.5, 0.16, 0.06, [2.35, 2.82, 4.28], { c: '#f4f7fa', rough: 0.1, glow: GLOW.head }, 0); });
  for (const y of [6.06, 1.86]) k.box(0.16, 0.12, 0.3, [0, y, 1.2], { c: '#b3282d', rough: 0.2, glow: GLOW.flash }, 0); k.box(0.12, 0.12, 0.1, [0, 5.47, -18.52], { c: '#f0f0f0', rough: 0.2, glow: GLOW.head }, 0);
  return { shape: k, wheels: { at: [[0, 0.38, 12.05, 0.38, 1], [3.03, 0.58, -0.95, 0.58, 0], [-3.03, 0.58, -0.95, 0.58, 0]] } };
}
function tyre(k: Shape, x: number, y: number, z: number, r: number, t: number, d: Detail) {
  k.at([x, y, z], [0, 0, 0], () => { if (d === 2) { k.turned([[-t / 2, r], [t / 2, r], [t / 2, 0]], 6, TYRE); return; } const n = d ? 10 : 18; k.turned([[-t / 2, 0], [-t / 2, r * 0.9], [-t / 4, r], [t / 4, r], [t / 2, r * 0.9], [t / 2, r * 0.55], [t / 2 - 0.05, r * 0.5], [t / 2 - 0.05, 0]], n, (j) => (j > 4 ? ALLOY : TYRE), [0, 0, 0], { flip: true }); });
}
