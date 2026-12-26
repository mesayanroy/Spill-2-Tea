import type { Word } from '../words';
import { dummy, helm, Hull, plate, roundLamp, wheel, type Car, type Detail, type Pane } from './cars';
import type { Model, Wheels } from './models';
import { baking, GLOW, mix, PART, Shape, type Look, type V3 } from './shape';
import { CEILING, CHROME, DARK, GLOSS, HEAD, LEFT, LINING, painted, PANE, PLASTIC, RIGHT, RUBBER, STEEL, TAIL, WORDING } from './stuff';

const lamp = (l: Look): Look => ({ ...l, glow: GLOW.room });
/** Rows of plain double seats on both sides of an aisle. */
export function rows(k: Shape, z0: number, z1: number, n: number, y: number, half: number, wide: number, cloth: Look, high = 0.62, skip: (i: number, left: boolean) => boolean = () => false) {
  k.both(() => { for (let i = 0; i < n; i++) { if (skip(i, !k.right)) continue; const z = mix(z0, z1, n > 1 ? i / (n - 1) : 0), x = half - wide / 2 - 0.06; k.box(wide, 0.09, 0.42, [x, y - 0.045, z], cloth, 0, 'B'); k.at([x, y, z - 0.22], [-0.16, 0, 0], () => { k.box(wide, high, 0.07, [0, high / 2, 0], cloth, 0, 'B'); }); k.box(0.05, y - 0.55, 0.3, [x + 0.05, (y + 0.45) / 2 - 0.05, z], STEEL, 0, 'TB'); } });
}
function axles(k: Shape, h: Hull, d: Detail, twin: boolean): Wheels {
  const c = h.c, at: [number, number, number, number, 0 | 1][] = [];
  h.axles.forEach((z, i) => { k.both(() => { const w = i && twin ? c.tyre * 1.9 : c.tyre, x = h.width(z) - w / 2 - 0.03, n = i * 2 + (k.right ? 1 : 0); at[n] = [k.right ? -x : x, c.r, z, c.r, i ? 0 : 1]; wheel(k, PART.wheel + n, x, c.r, z, c.r, w, 'bus', d); }); });
  return { at };
}
/** A door of two leaves with tall panes, a little proud of the side. */
function door(k: Shape, h: Hull, z0: number, z1: number, y0: number, y1: number, d: Detail, frame: Look, below?: Look) {
  if (below) { h.patch(k, h.sz(z0), h.sz(z1), y0, y1, d ? [0, 1] : [0, 0.05, 0.1, 0.9, 0.95, 1], d ? [0, 0.4, 1] : [0, 0.03, 0.4, 0.43, 0.96, 1], 0.014, (i, j) => (d ? (j ? PANE : below) : i === 0 || i === 4 || j === 0 || j === 4 ? RUBBER : j === 3 && i === 2 ? PANE : j === 1 ? below : frame)); return; }
  h.patch(k, h.sz(z0), h.sz(z1), y0, y1, d ? [0, 1] : [0, 0.07, 0.44, 0.49, 0.51, 0.56, 0.93, 1], d ? [0, 1] : [0, 0.09, 0.95, 1], 0.014, (i, j) => (d ? PANE : (i === 1 || i === 5) && j === 1 ? PANE : i === 3 ? RUBBER : frame));
}
const wiper = (k: Shape, x: number, y: number, z: number, l: number, s: number) => { k.pipe([[x, y, z], [x + s * 0.05, y + l, z - 0.03]], 0.012, RUBBER, 4, false); k.pipe([[x + s * 0.05 - 0.02, y + l * 0.35, z - 0.012], [x + s * 0.05 + 0.02, y + l * 1.25, z - 0.03]], 0.014, RUBBER, 4, false); };
/** A mirror on an arm, as buses and trucks have. */
function arm(k: Shape, p: V3, out: number, drop: number) { k.pipe([p, [p[0] + out * 0.7, p[1] + 0.06, p[2] + 0.12], [p[0] + out, p[1] - 0.04, p[2] + 0.16]], 0.016, PLASTIC, 5); k.box(0.2, drop, 0.07, [p[0] + out, p[1] - 0.05 - drop / 2, p[2] + 0.16], PLASTIC, 0.03); k.quad([p[0] + out - 0.08, p[1] - 0.02 - drop, p[2] + 0.122], [p[0] + out + 0.08, p[1] - 0.02 - drop, p[2] + 0.122], [p[0] + out + 0.08, p[1] - 0.09, p[2] + 0.122], [p[0] + out - 0.08, p[1] - 0.09, p[2] + 0.122], CHROME, { from: [p[0] + out, p[1], p[2] + 1] }); }
/** A board with writing that shines, facing forwards or, when turned, backwards. */
export function board(k: Shape, p: V3, w: number, h: number, word: Word, turn = 0, tilt = 0) { k.at(p, [tilt, turn, 0], () => { k.airy(() => { k.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], { ...WORDING, rough: 0.2, glow: GLOW.board }, { word }); }); }); }

const BLUE = painted('#1c5596'), CREAM = painted('#eef0ec'), SKY = painted('#6fa7d3');
const busPanes: Pane[] = [
  { on: 'nose', x: 1.12, y0: 1.18, y1: 2.42 }, { on: 'tail', x: 0.86, y0: 1.5, y1: 2.36 },
  ...[[5.2, 4.72], [4.62, 3.95], [3.85, 2.75], [2.65, 1.45], [1.35, 0.15], [0.05, -1.15], [-1.25, -2.45], [-2.55, -3.75], [-3.85, -4.95]].map(([z0, z1]): Pane => ({ on: 'side', z0: z0!, z1: z1!, y0: 1.18, y1: 2.36 })),
];
export const BUS: Car = {
  L: 11, W: 2.5, wb: 5.8, front: 2.45, r: 0.48, tyre: 0.27, arch: 0.57, low: [0.34, 0.32, 0.42], corners: [0.24, 3, 0.16, 3.4],
  half: [[-5.5, 0.995], [0, 1], [5.5, 0.99]], edge: [[-5.5, 3.02], [5.5, 3.02]],
  side: [[0.3, -0.03], [0.42, 0], [1.1, 0], [1.6, -0.012], [2.4, -0.05], [3.02, -0.08]],
  nose: [[0.34, -0.04], [0.45, 0.02], [0.75, 0.03], [1.1, 0], [3.02, 0]], lean: [[1.1, 0], [1.7, 0.05], [2.45, 0.17], [3.02, 0.24]],
  tail: [[0.42, -0.02], [0.5, 0.02], [1, 0.01], [3.02, 0]], leanBack: [[1, 0], [2.4, 0.04], [3.02, 0.1]],
  roll: [0.2, 0.26], crown: [0.05, 0.05], house: [0, 0, 0, 0], bow: [-0.03, 0, 0, -0.03], roof: [[0, 3]], roofHalf: [1, 1], roofCrown: 0, windows: [], wheel: 'steel',
  levels: [1.08, 1.18, 1.5, 2.36, 2.42], panes: busPanes, lit: true, paint: CREAM,
  skin: (_, y) => (y < 1.08 ? BLUE : y > 2.5 ? CREAM : y < 1.18 ? CREAM : y > 2.36 ? CREAM : PLASTIC),
};
export function bus(d: Detail): Model {
  const k = new Shape(), h = new Hull(BUS), F = 5.5;
  h.build(k, d);
  k.both(() => {
    if (d < 2) { h.patch(k, h.sz(5.1), h.sz(-5.3), 1.075, 1.12, d ? 1 : 10, 1, 0.006, SKY); }
    const L = (x: number, y: number, r: number, look: Look) => { const p = h.on(h.sx(x), y, 0.004); roundLamp(k, p, [0.05, 0, 1], r, look, d, 0.03, PLASTIC); };
    h.patch(k, h.sx(0.62), h.sx(1.14), 0.62, 0.9, d ? 1 : 3, 1, 0.012, GLOSS); L(0.76, 0.76, 0.1, HEAD); if (d < 2) L(0.99, 0.76, 0.085, HEAD);
    h.patch(k, h.sx(1.16), h.sz(5.12), 0.66, 0.86, 1, 1, 0.016, k.right ? RIGHT : LEFT);
    h.patch(k, 3 - h.sx(1.14), 3 - h.sx(0.95), 0.72, 1.5, 1, d ? 1 : 3, 0.014, d ? TAIL : (_, j) => (j === 1 ? (k.right ? RIGHT : LEFT) : TAIL));
    if (d < 2) h.patch(k, 0, h.sx(1.02), 0.4, 0.56, d ? 1 : 4, 1, 0.03, PLASTIC);
    if (d) return;
    h.patch(k, 0, h.sx(0.5), 0.66, 0.9, 3, [0, 0.16, 0.24, 0.4, 0.48, 0.64, 0.72, 0.88, 1], 0.014, (_, j) => (j % 2 ? STEEL : GLOSS));
    arm(k, h.at(h.sz(5.25), 2.3, 0), 0.24, 0.42); wiper(k, 0.55, 1.12, F + 0.005, 0.62, -1);
    for (const x of [0.4, 0.8]) k.box(0.08, 0.04, 0.03, [x, 2.95, F - 0.33], { c: '#c76a14', rough: 0.3, glow: GLOW.window }, 0.01);
  });
  if (d < 2) { // The door is on the left, where one waits.
    door(k, h, 4.72, 3.55, 0.36, 2.44, d, STEEL); door(k, h, -0.05, -1.2, 0.36, 2.44, d, STEEL);
    k.box(1.7, 0.27, 0.1, [0, 2.6, F - 0.16], GLOSS, 0.02); board(k, [0, 2.6, F - 0.105], 1.6, 0.235, 'route');
    const p = h.at(h.sz(3.3), 2.52, 0.02); k.at([p[0], 2.52, 3.0], [0, Math.PI / 2, 0], () => { board(k, [0, 0, 0], 0.72, 0.2, 'routeSide'); });
    board(k, [0, 2.55, -F + 0.045], 0.9, 0.2, 'routeSide', Math.PI);
  }
  if (!d) {
    plate(k, [0, 0.48, F + 0.07], 0, true); plate(k, [0, 0.62, -F - 0.025], Math.PI, true);
    if (!baking.cabin) {
      const floor = 0.86, seatLook = lamp({ c: '#27506b', rough: 0.95 });
      k.quad([-1.16, floor, 5.1], [1.16, floor, 5.1], [1.16, floor, -5.3], [-1.16, floor, -5.3], lamp({ c: '#4b4c4e', rough: 0.9 }), { from: [0, 0, 0] });
      k.both(() => { k.quad([1.2, floor, 5.1], [1.2, floor, -5.3], [1.2, 1.17, -5.3], [1.2, 1.17, 5.1], lamp(LINING), { from: [3, 1, 0] }); k.box(0.09, 0.03, 8.6, [0.55, 2.72, -0.5], { c: '#fff1d6', rough: 0.6, glow: GLOW.window }, 0, 'T'); k.pipe([[0.34, 2.3, 4.2], [0.34, 2.3, -4.6]], 0.016, STEEL, 5, false); for (const z of [3.4, 0.6, -2.2]) k.pipe([[0.36, floor, z], [0.36, 2.72, z]], 0.016, STEEL, 5, false); });
      k.quad([-1.16, 2.78, 5.0], [1.16, 2.78, 5.0], [1.16, 2.78, -5.3], [-1.16, 2.78, -5.3], lamp(CEILING), { from: [0, 9, 0] });
      rows(k, 3.0, -4.6, 10, 1.3, 1.18, 0.86, seatLook, 0.58, (i, left) => left && (i === 4 || i === 5));
      k.box(0.56, 0.12, 0.5, [-0.72, 1.3, 4.2], seatLook, 0.04); k.box(0.5, 0.7, 0.1, [-0.72, 1.66, 3.92], seatLook, 0.04);
      k.box(2.2, 0.42, 0.42, [0, 1.0, 5.08], PLASTIC, 0.06); helm(k, -0.72, 1.6, 4.66, 0.24, 1.0);
    }
    for (const [y, x] of [[0.58, 1.05], [2.56, 1.05]] as const) k.gap('rear', [[0, y], [x, y]]);
    k.gap('side', [[3.1, 0.62], [2.0, 0.62], [2.0, 0.34]]); k.gap('side', [[-1.6, 0.34], [-1.6, 0.94]]); k.gap('side', [[-3.9, 0.34], [-3.9, 0.94]]); k.gap('side', [[1.9, 0.34], [1.9, 0.94]]); k.gap('side', [[0.3, 0.34], [0.3, 0.94]]);
    k.gap('rear', [[0.8, 0.62], [0.8, 1.42], [0, 1.42]]);
  } else dummy(k, -0.72, 1.28, 4.25, d);
  return { shape: k, wheels: axles(k, h, d, true) };
}

const RED = painted('#8f2226'), SAND = painted('#efe3cb'), GOLD = painted('#d79a2b');
export const COACH: Car = {
  L: 12, W: 2.55, wb: 6.2, front: 2.6, r: 0.5, tyre: 0.28, arch: 0.59, low: [0.32, 0.3, 0.42], corners: [0.42, 2.6, 0.2, 3.2],
  half: [[-6, 0.99], [0, 1], [6, 0.97]], edge: [[-6, 3.46], [6, 3.46]],
  side: [[0.3, -0.04], [0.44, 0], [1.4, 0.006], [2, -0.01], [2.9, -0.05], [3.46, -0.08]],
  nose: [[0.32, -0.05], [0.45, 0.02], [0.8, 0.03], [1.2, 0], [3.46, 0]], lean: [[1.2, 0], [1.9, 0.1], [2.8, 0.32], [3.46, 0.56]],
  tail: [[0.42, -0.02], [0.55, 0.02], [1.4, 0.01], [3.46, 0]], leanBack: [[1.4, 0], [2.6, 0.06], [3.46, 0.16]],
  roll: [0.24, 0.32], crown: [0.05, 0.05], house: [0, 0, 0, 0], bow: [-0.03, 0, 0, -0.03], roof: [[0, 3]], roofHalf: [1, 1], roofCrown: 0, windows: [], wheel: 'steel',
  levels: [1.24, 1.62, 2.0, 2.92, 3.04], lit: true, paint: SAND,
  panes: [{ on: 'nose', x: 1.13, y0: 1.24, y1: 3.04 }, { on: 'tail', x: 0.9, y0: 2.0, y1: 2.92 }, ...[[5.4, 4.8], [4.7, 3.3], [3.22, 1.72], [1.64, 0.14], [0.06, -1.44], [-1.52, -3.02], [-3.1, -4.9]].map(([z0, z1]): Pane => ({ on: 'side', z0: z0!, z1: z1!, y0: 1.62, y1: 2.92 }))],
  skin: (z, y) => (y > 1.6 && y < 2.95 && Math.abs(z) < 5.3 ? GLOSS : y > 3 ? SAND : y < 1.24 ? RED : SAND),
};
export function coach(d: Detail): Model {
  const k = new Shape(), h = new Hull(COACH), F = 6;
  h.build(k, d);
  k.both(() => {
    // A sweep of gold along the side.
    h.patch(k, h.sz(5.2), h.sz(-5.6), (t) => 1.2 + 0.1 * Math.sin(t * 3.1) - 0.02, (t) => 1.26 + 0.16 * Math.sin(t * 3.1), d ? 2 : 16, 1, 0.012, GOLD);
    h.patch(k, h.sx(0.66), h.sz(5.5), (t) => 0.66 + 0.04 * t, (t) => 0.9 + 0.12 * t, d ? 1 : [0, 0.05, 0.75, 0.95, 1], d ? 1 : [0, 0.1, 0.9, 1], 0.014, d ? HEAD : (i, j) => (j !== 1 || i === 0 || i === 3 ? GLOSS : i === 2 ? (k.right ? RIGHT : LEFT) : { c: '#50575c', rough: 0.1, metal: 0.6 }));
    if (d < 2) { for (const x of [0.8, 0.98]) roundLamp(k, h.on(h.sx(x), 0.79, 0.018), [0.12, 0, 1], 0.075, HEAD, d, 0.02); h.patch(k, 0, h.sx(1.05), 0.4, 0.55, d ? 1 : 4, 1, 0.03, PLASTIC); }
    h.patch(k, 3 - h.sx(1.17), 3 - h.sx(1.0), 0.9, 1.75, 1, d ? 1 : 4, 0.014, d ? TAIL : (_, j) => (j === 0 ? (k.right ? RIGHT : LEFT) : TAIL));
    if (d) return;
    h.patch(k, 0, h.sx(0.5), 0.68, 0.98, 3, [0, 0.14, 0.24, 0.42, 0.52, 0.7, 0.8, 1], 0.014, (_, j) => (j % 2 ? CHROME : GLOSS));
    arm(k, h.at(h.sz(5.5), 2.9, -0.1), 0.26, 0.5); wiper(k, 0.6, 1.2, F - 0.01, 0.8, -1);
  });
  if (d < 2) { door(k, h, 5.4, 4.62, 0.36, 2.9, d, GLOSS, RED); k.box(1.3, 0.24, 0.08, [0, 2.82, F - 0.5], GLOSS, 0.02); board(k, [0, 2.82, F - 0.455], 1.2, 0.215, 'coach', 0, 0); }
  if (!d) {
    plate(k, [0, 0.47, F + 0.065], 0, true); plate(k, [0, 0.66, -F - 0.03], Math.PI, true);
    if (!baking.cabin) {
      const floor = 1.2, cloth = lamp({ c: '#7a2723', rough: 0.95 });
      k.quad([-1.18, floor, 5.2], [1.18, floor, 5.2], [1.18, floor, -5.7], [-1.18, floor, -5.7], lamp({ c: '#4a3f39', rough: 0.95 }), { from: [0, 0, 0] });
      k.both(() => { k.quad([1.22, floor, 5], [1.22, floor, -5.7], [1.22, 1.61, -5.7], [1.22, 1.61, 5], lamp(LINING), { from: [3, 1, 0] }); k.box(0.42, 0.16, 9.6, [0.98, 2.98, -0.6], lamp({ c: '#b9aea0', rough: 0.9 }), 0, 'T'); k.box(0.05, 0.02, 9.4, [0.74, 2.9, -0.6], { c: '#fff1d6', rough: 0.6, glow: GLOW.window }, 0, 'T'); });
      k.quad([-1.18, 3.16, 5.0], [1.18, 3.16, 5.0], [1.18, 3.16, -5.7], [-1.18, 3.16, -5.7], lamp(CEILING), { from: [0, 9, 0] });
      rows(k, 3.5, -5.1, 11, 1.66, 1.2, 0.92, cloth, 0.76);
      k.box(0.56, 0.12, 0.5, [-0.74, 1.5, 4.55], cloth, 0.04); k.box(0.5, 0.75, 0.1, [-0.74, 1.88, 4.27], cloth, 0.04);
      k.box(2.1, 0.4, 0.42, [0, 1.12, 5.35], PLASTIC, 0.06); helm(k, -0.74, 1.8, 5.01, 0.24, 1.0);
    }
    for (const z of [2.6, 1.3, 0, -1.3]) k.gap('side', [[z, 0.36], [z, 1.14]]); k.gap('side', [[2.6, 1.14], [-1.3, 1.14]]); k.gap('side', [[-4.0, 0.4], [-4.0, 1.14], [-5.6, 1.14]]); k.gap('rear', [[0.92, 0.6], [0.92, 1.85], [0, 1.85]]);
  } else dummy(k, -0.74, 1.48, 4.6, d);
  return { shape: k, wheels: axles(k, h, d, true) };
}

const ORANGE = painted('#d9641e');
const CABIN: Car = {
  L: 2.0, W: 2.3, wb: 9, front: 0.86, r: 0.49, tyre: 0.27, arch: 0.56, low: [0.55, 0.62, 0.62], corners: [0.3, 2.8, 0.1, 5],
  half: [[-1, 1], [0.4, 1], [1, 0.97]], edge: [[-1, 1.72], [0.4, 1.72], [1, 1.66]],
  side: [[0.55, -0.02], [0.8, 0], [1.72, -0.02]], nose: [[0.55, -0.03], [0.8, 0.02], [1.2, 0.02], [1.66, -0.03]], tail: [[0.5, 0], [1.7, 0]],
  roll: [0.05, 0.05], crown: [0.02, 0], house: [0.9, 0.74, -0.86, -0.9], bow: [0.16, 0.12, 0, 0], roof: [[-0.9, 2.5], [0, 2.54], [0.74, 2.5]], roofHalf: [1.0, 1.02], roofCrown: 0.05,
  windows: [[0.56, 0.48, -0.34, -0.34]], rows: [0.08, 0.86], wheel: 'steel', paint: ORANGE,
};
export function truck(d: Detail): Model {
  const k = new Shape(), h = new Hull(CABIN), Z = 3.1, F = 4.1, ART = { ...WORDING, rough: 0.45 }, wood = painted('#7e2c22', 0.55), rib = painted('#e0a62a', 0.5), green = painted('#1b6e5a', 0.5);
  k.at([0, 0, Z], [0, 0, 0], () => {
    h.build(k, d); h.house(k, d);
    k.both(() => {
      h.patch(k, h.sx(0.72), h.sx(1.04), 0.78, 1.06, d ? 1 : 2, 1, 0.012, painted('#f2ecdc'));
      roundLamp(k, h.on(h.sx(0.87), 0.92, 0.02), [0.05, 0, 1], 0.095, HEAD, d, 0.02);
      if (d < 2) h.patch(k, h.sx(1.07), h.sz(0.72), 0.84, 1.0, 1, 1, 0.014, k.right ? RIGHT : LEFT);
      if (d < 2) h.patch(k, 0, h.sx(0.66), 0.86, 1.36, d ? 1 : [0, 0.94, 1], d ? 1 : [0, 0.05, 0.17, 0.24, 0.36, 0.43, 0.55, 0.62, 0.74, 0.81, 0.95, 1], 0.014, (i, j) => (d ? GLOSS : i === 1 || j === 0 || j === 10 ? CHROME : j % 2 ? GLOSS : CHROME));
      h.patch(k, 0, h.sz(0.7), 0.56, 0.74, d ? 1 : 5, 1, 0.05, painted('#e0a62a'));
      if (d) return;
      h.patch(k, 0, h.sx(1.0), 1.43, 1.62, 6, 1, 0.012, ART, undefined);
      arm(k, h.at(h.sz(0.7), 2.2, 0), 0.22, 0.4); wiper(k, 0.5, 1.72, 0.94, 0.5, -1);
      k.gap('side', [[0.52, 1.7], [0.52, 1.3], [0.42, 0.66], [-0.4, 0.66], [-0.4, 1.7]]);
      const p = h.at(h.sz(-0.2), 1.5, 0); k.box(0.03, 0.03, 0.18, [p[0] + 0.02, 1.5, -0.24], CHROME, 0.01);
    });
    // The crown above the windscreen, with its writing.
    k.grid(d ? 1 : 6, 1, (i, j) => { const x = mix(-1.02, 1.02, i / (d ? 1 : 6)); return [x, j ? 2.94 + 0.1 * (1 - x * x) : 2.5, 0.72 - x * x * 0.1 + (j ? 0.1 : 0.02)]; }, ART, { word: 'art', from: [0, 2.7, 0] });
    k.box(2.04, 0.42, 0.06, [0, 2.7, 0.56], wood, 0);
    if (!d) { board(k, [0, 1.53, 1.03], 0, 0, 'horn'); k.at([0, 1.525, 1.018], [-0.06, 0, 0], () => { k.quad([-0.62, -0.09, 0], [0.62, -0.09, 0], [0.62, 0.09, 0], [-0.62, 0.09, 0], { ...ART, c: '#a02a1c' }, { word: 'permit' }); }); }
  });
  // Frame and load bed.
  const back = -F, front = 1.95, w = 1.2, floor = 1.12, top = 2.66;
  k.both(() => { k.box(0.09, 0.22, 6.2, [0.42, 0.82, -0.85], DARK, 0); if (d < 2) { k.box(0.4, 0.4, 0.8, [0.92, 0.72, 0.95], STEEL, d ? 0 : 0.08); k.box(0.5, 0.5, 0.012, [0.86, 0.48, -2.72], RUBBER, 0); } });
  k.box(w * 2, 0.12, front - back, [0, floor - 0.06, (front + back) / 2], wood, 0);
  k.both(() => {
    k.box(0.05, top - floor, front - back, [w - 0.03, (top + floor) / 2, (front + back) / 2], wood, 0, 'B');
    k.grid(1, 1, (i, j) => [w + 0.002, j ? 1.86 : 1.42, i ? back + 0.12 : front - 0.12], ART, { word: 'art', from: [0, 1.6, 0], backwards: k.right });
    if (d === 2) return;
    for (let i = 0; i < 8; i++) k.box(0.06, top - floor + 0.1, 0.09, [w + 0.02, (top + floor) / 2, mix(front - 0.05, back + 0.05, i / 7)], i % 2 ? green : rib, d ? 0 : 0.012, 'B');
    k.box(0.09, 0.08, front - back + 0.06, [w, top + 0.03, (front + back) / 2], rib, d ? 0 : 0.02); k.box(0.07, 0.07, front - back, [w + 0.015, floor - 0.02, (front + back) / 2], rib, d ? 0 : 0.015);
    if (!d) for (const y of [1.98, 2.16, 2.34, 2.52]) k.box(0.02, 0.035, front - back, [w - 0.002, y, (front + back) / 2], DARK, 0, 'FK');
  });
  k.box(w * 2 - 0.06, top - floor, 0.05, [0, (top + floor) / 2, front - 0.03], wood, 0); k.box(w * 2 - 0.06, 1.0, 0.06, [0, floor + 0.5, back + 0.03], wood, 0);
  k.quad([-1.1, 1.18, back - 0.003], [1.1, 1.18, back - 0.003], [1.1, 1.62, back - 0.003], [-1.1, 1.62, back - 0.003], ART, { word: 'art', from: [0, 1.4, 0], backwards: true });
  if (!d) {
    k.at([0, 1.86, back - 0.006], [0, Math.PI, 0], () => { k.quad([-0.62, -0.13, 0], [0.62, -0.13, 0], [0.62, 0.13, 0], [-0.62, 0.13, 0], { ...ART, c: '#1b6e5a' }, { word: 'horn' }); });
    for (const [x, word] of [[-0.88, 'lotus'], [0.88, 'eye']] as const) k.at([x, 1.86, back - 0.006], [0, Math.PI, 0], () => { k.quad([-0.17, -0.17, 0], [0.17, -0.17, 0], [0.17, 0.17, 0], [-0.17, 0.17, 0], ART, { word }); });
    k.quad([-1.1, 0.86, back - 0.003], [1.1, 0.86, back - 0.003], [1.1, 1.05, back - 0.003], [-1.1, 1.05, back - 0.003], ART, { word: 'fringe', from: [0, 1, 0] });
    // Sacks under a tarpaulin.
    k.grid(8, 8, (i, j) => { const x = mix(-w + 0.05, w - 0.05, i / 8), z = mix(front - 0.05, back + 0.05, j / 8), e = Math.max(Math.abs(i - 4) / 4, Math.abs(j - 4) / 4); return [x, top - 0.12 + (1 - e ** 2.4) * 0.42 + 0.05 * Math.sin(i * 2.3 + j * 1.7) * (1 - e), z]; }, { c: '#5d6b4c', rough: 0.9 }, { from: [0, 0, 0] });
    plate(k, [0, 0.66, F + 0.095], 0, true); plate(k, [0, 0.72, back - 0.02], Math.PI, true); k.box(2.2, 0.1, 0.08, [0, 0.62, back + 0.03], rib, 0.02);
    k.box(0.5, 0.12, 0.5, [-0.62, 1.42, Z - 0.2], { c: '#4a3227', rough: 0.8 }, 0.04); k.box(1.9, 0.62, 0.1, [0, 1.72, Z - 0.5], { c: '#4a3227', rough: 0.8 }, 0.04); k.box(0.9, 0.12, 0.5, [0.5, 1.42, Z - 0.2], { c: '#4a3227', rough: 0.8 }, 0.04);
    k.box(2.0, 0.3, 0.3, [0, 1.5, Z + 0.62], PLASTIC, 0.05); helm(k, -0.62, 1.78, Z + 0.34, 0.23, 1.0); k.quad([-1.1, 0.95, Z - 0.9], [1.1, 0.95, Z - 0.9], [1.1, 0.95, Z + 0.8], [-1.1, 0.95, Z + 0.8], LINING, { from: [0, 0, Z] });
  } else dummy(k, -0.62, 1.4, Z - 0.15, d);
  k.both(() => { k.box(0.24, 0.12, 0.04, [0.98, 0.78, back - 0.005], TAIL, 0); if (d < 2) k.box(0.12, 0.12, 0.04, [0.78, 0.78, back - 0.005], k.right ? RIGHT : LEFT, 0); });
  const at: [number, number, number, number, 0 | 1][] = [];
  [Z + 0.14, -1.95].forEach((z, i) => { k.both(() => { const t = i ? 0.52 : 0.27, x = (i ? 1.16 : 1.13) - t / 2, n = i * 2 + (k.right ? 1 : 0); at[n] = [k.right ? -x : x, 0.49, z, 0.49, i ? 0 : 1]; wheel(k, PART.wheel + n, x, 0.49, z, 0.49, t, 'bus', d); }); });
  return { shape: k, wheels: { at } };
}
