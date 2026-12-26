import type { Word } from '../words';
import { BUS, COACH } from './big';
import { helm, Hull, type Car } from './cars';
import { TUBE, wing } from './jet';
import { MODELS, SEDAN, TAXI, type Model } from './models';
import { baking, ease, GLOW, mix, Shape, type Look, type V3 } from './shape';
import { CEILING, CHROME, LINING, PLASTIC, RUBBER, STEEL, WORDING } from './stuff';

/** Things inside take a little light of their own from the lamp in the roof. */
const room = (c: string, rough = 0.85, metal = 0): Look => ({ c, rough, metal, glow: GLOW.room });
const BLACK = room('#222326', 0.7), SOFT = room('#34353a', 0.75), CHROMED = room('#c9ccce', 0.2, 0.9), CARPET = room('#2b2a29', 0.98), HEAD = room('#d8d3c8', 0.95), SHINE: Look = { ...WORDING, rough: 0.25, glow: GLOW.board }, LAMP: Look = { c: '#fff1d6', rough: 0.6, glow: GLOW.lamp };

/** Something written, `turn` about y: at 0 it faces +z. */
function sign(k: Shape, p: V3, w: number, h: number, word: Word, turn = Math.PI, look: Look = SHINE, tilt = 0) { k.at(p, [tilt, turn, 0], () => { k.airy(() => { k.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], look, { word }); }); }); }

type Chair = { w: number; high: number; cloth: Look; shell: Look; lean?: number; deep?: number; heads?: readonly number[]; head?: Look; fine?: boolean; word?: Word; thick?: number };
/** A padded seat: `y` is the top of its cushion, `z` the middle of it. The back is rounded, hollow in front and thinner at the top. */
function chair(k: Shape, x: number, y: number, z: number, o: Chair) {
  const deep = o.deep ?? 0.48, n = o.fine ? 16 : 8, m = o.fine ? 7 : 4, T = o.thick ?? 0.13;
  k.grid(o.fine ? 8 : 4, o.fine ? 4 : 2, (i, j) => { const u = (i / (o.fine ? 8 : 4)) * 2 - 1, v = j / (o.fine ? 4 : 2), front = ease(v, 0.7, 1); return [x + (o.w / 2) * Math.sign(u) * Math.abs(u) ** 0.8, y - 0.035 * Math.abs(u) ** 5 - 0.06 * front ** 2 + 0.012 * (1 - u * u) * Math.sin(v * 3), z - deep / 2 + deep * v + 0.01 * front]; }, o.cloth, { from: [x, y - 1, z], word: o.word });
  k.box(o.w * 0.99, 0.13, deep, [x, y - 0.1, z + 0.005], o.cloth, o.fine ? 0.03 : 0, 'T');
  k.at([x, y - 0.03, z - deep / 2 + 0.02], [o.lean ?? -0.2, 0, 0], () => {
    const P = (i: number, j: number, inn = 1): V3 => { const v = j / m, a = (i / n) * Math.PI * 2, C = Math.cos(a), S = Math.sin(a), w = (o.w / 2) * (1 - 0.16 * ease(v, 0.6, 1)) * inn, t = (T / 2) * (1 - 0.35 * v) * inn, X = w * Math.sign(C) * Math.abs(C) ** 0.55, e = X / (o.w / 2); return [X, o.high * v + (j === m ? -0.02 * e * e : 0), t * Math.sign(S) * Math.abs(S) ** 0.55 - (S > 0 ? 0.03 * (1 - e * e) * Math.sin(v * 3) : 0)]; };
    const g = k.newGroup(), front = (i: number) => (i < n / 2 ? o.cloth : o.shell);
    k.grid(n, m, (i, j) => P(i % n, j), (i) => front(i), { group: g, from: [0, o.high / 2, 0] });
    k.grid(n, 1, (i, j) => (j ? [0, o.high + 0.012, 0] : P(i % n, m)), (i) => front(i), { group: g, from: [0, 0, 0] });
    for (const hx of o.heads ?? []) {
      for (const s of [1, -1]) k.pipe([[hx + s * 0.055, o.high - 0.02, 0], [hx + s * 0.055, o.high + 0.08, 0.005]], 0.006, CHROMED, 5, false);
      k.box(Math.min(0.24, o.w * 0.62), 0.14, 0.085, [hx, o.high + 0.13, 0.01], o.head ?? o.cloth, 0.04);
    }
  });
}
/** Straps, slats, vents. */
function vent(k: Shape, p: V3, w: number, h: number) { k.box(w + 0.02, h + 0.02, 0.012, p, SOFT, 0.004); for (let i = 0; i < 4; i++) k.box(w, 0.007, 0.014, [p[0], p[1] - h / 2 + (h * (i + 0.5)) / 4, p[2] - 0.006], BLACK); }

type Room = { floor: number; seat: number; frontZ: number; rearZ: number; dash: number; x: number; cloth: Look; shell: Look; head?: Look; door: Look; board: Look; top: Look; helm: number; old: boolean };
/** Seats, doors, dashboard and roof of a car, as one sees them from the back seat. */
function car(k: Shape, h: Hull, o: Room) {
  const c = h.c, [cowl, header, , foot] = c.house, w = c.W / 2 - 0.13, top = h.edge(o.dash) - 0.012, side = (z: number) => h.width(z) - c.roll[1] - 0.035, roof = c.roof.reduce((m, [, y]) => Math.max(m, y), 0), zs = [mix(cowl - c.bow[0] - 0.06, foot + 0.1, 0), 0.5, 0.05, -0.02, -0.5, foot + 0.1];
  k.swap(CEILING, room(o.old ? '#b9ae97' : '#a7a29a', 0.95)); k.swap(LINING, room(o.old ? '#6d6350' : '#4a4743', 0.95));
  k.quad([-w, o.floor, cowl], [w, o.floor, cowl], [w, o.floor, foot], [-w, o.floor, foot], CARPET, { from: [0, 0, 0] });
  k.both(() => {
    for (const z of [o.frontZ + 0.42, o.rearZ + 0.48]) k.box(0.46, 0.014, 0.42, [o.x, o.floor + 0.01, z], BLACK, 0.006, 'B');
    // Doors: a soft upper half, a hard lower one, with an arm rest, a handle and a pocket.
    const y = [o.floor, mix(o.floor, h.edge(0), 0.5), mix(o.floor, h.edge(0), 0.56), mix(o.floor, h.edge(0), 0.8), 0], bulge = [0, 0.012, 0.03, 0.014, 0];
    k.grid(5, 4, (i, j) => [side(zs[i]!) - bulge[j]!, j === 4 ? h.edge(zs[i]!) + 0.004 : y[j]!, zs[i]!], (_, j) => (j === 0 ? SOFT : o.door), { from: [0, 0.6, (cowl + foot) / 2], flip: true });
    k.grid(8, 1, (i, j) => { const z = mix(cowl - c.bow[0] - 0.02, foot + c.bow[3] + 0.04, i / 8), e = h.topX(z); return [j ? e - 0.045 : e + (i % 8 ? 0.012 : 0), h.edge(z) + (j ? -0.004 : 0.003), z]; }, o.old ? o.door : BLACK, { from: [0, 0, 0] });
    for (const z of [0.36, -0.46]) {
      const X = side(z);
      k.box(0.06, 0.045, 0.36, [X - 0.045, y[2]! + 0.005, z - 0.06], BLACK, 0.016); k.box(0.016, 0.03, 0.1, [X - 0.026, y[3]! + 0.045, z + 0.14], CHROMED, 0.006); k.turned([[-0.022, 0], [-0.022, 0.06], [-0.01, 0.075]], 14, BLACK, [X, y[0]! + 0.17, z + 0.16], { flip: true });
      if (o.old) { k.pipe([[X - 0.02, y[3]! + 0.0, z - 0.1], [X - 0.045, y[3]! + 0.0, z - 0.1], [X - 0.05, y[3]! - 0.07, z - 0.13]], 0.007, CHROMED, 5); k.box(0.02, 0.02, 0.02, [X - 0.06, y[3]! - 0.07, z - 0.13], BLACK, 0.006); } else k.box(0.012, 0.012, 0.09, [X - 0.05, y[2]! + 0.034, z - 0.02], CHROMED, 0.003);
    }
    // A handle over each rear door, belts on the post, visors.
    const g: V3 = [c.roofHalf[1] - 0.045, roof - 0.045, 0]; k.pipe([[g[0] + 0.02, g[1], -0.24], [g[0] - 0.02, g[1] - 0.035, -0.28], [g[0] - 0.02, g[1] - 0.035, -0.44], [g[0] + 0.02, g[1], -0.48]], 0.009, SOFT, 6);
    if (!o.old) { const X = side(-0.02) - 0.02, E = h.edge(0); k.grid(6, 1, (i, j) => { const y = mix(roof - 0.16, o.floor + 0.12, i / 6); return [y > E ? mix(X - 0.02, c.roofHalf[0] - 0.05, (y - E) / (roof - E)) : X, y, -0.03 - 0.04 * (i / 6) + (j ? 0.022 : -0.022)]; }, room('#3b3c40', 0.8), { from: [2, 0.8, 0] }); }
    k.at([o.x, roof - 0.035, header - 0.14], [0.12, 0, 0], () => { k.box(0.4, 0.016, 0.15, [0, 0, 0], room(o.old ? '#8d8068' : '#8f8b83', 0.95), 0.006); });
  });
  // Seats. The older car has one bench in front.
  const heads = o.old ? undefined : [0], F: Chair = { w: 0.5, high: o.old ? 0.5 : 0.56, cloth: o.cloth, shell: o.shell, heads, head: o.head, fine: true, lean: -0.24, deep: 0.5, thick: 0.15 };
  if (o.old) { chair(k, 0, o.seat, o.frontZ, { ...F, w: 1.26 }); for (const x of [-0.42, 0, 0.42]) k.at([x, o.seat - 0.02, o.frontZ - 0.24], [-0.24, 0, 0], () => { k.box(0.012, 0.42, 0.014, [0.2, 0.26, -0.068], room('#3a1713', 0.7)); }); k.at([0, o.seat + 0.35, o.frontZ - 0.42], [-0.24, 0, 0], () => { k.pipe([[-0.5, 0.05, -0.02], [-0.46, 0.05, -0.06], [0.46, 0.05, -0.06], [0.5, 0.05, -0.02]], 0.011, CHROMED, 6); }); } else k.both(() => { chair(k, o.x, o.seat, o.frontZ, F); k.at([o.x, o.seat - 0.02, o.frontZ - 0.25], [-0.24, 0, 0], () => { k.box(0.36, 0.2, 0.02, [0, 0.17, -0.085], SOFT, 0.008); }); });
  chair(k, 0, o.seat + 0.03, o.rearZ, { ...F, w: Math.min(1.34, w * 1.82), heads: o.old ? undefined : [-0.4, 0.4], high: 0.54 });
  k.quad([-w, h.edge(foot) - 0.03, o.rearZ - 0.2], [w, h.edge(foot) - 0.03, o.rearZ - 0.2], [w, h.edge(foot) - 0.03, foot - 0.1], [-w, h.edge(foot) - 0.03, foot - 0.1], SOFT, { from: [0, 0, 0] });
  // Dashboard: from the foot of the windscreen over a soft edge down to the floor.
  const D: [number, number][] = [[top, cowl - 0.02], [top - 0.002, o.dash + 0.2], [top - 0.006, o.dash + 0.1], [top - 0.022, o.dash + 0.03], [top - 0.05, o.dash + 0.005], [top - 0.17, o.dash - 0.01], [top - 0.2, o.dash + 0.02], [top - 0.34, o.dash + 0.08], [o.floor, o.dash + 0.2]];
  k.grid(D.length - 1, 10, (i, j) => { const x = mix(-w - 0.02, w + 0.02, j / 10), f = (x / w) ** 2, z = i ? D[i]![1] + 0.03 * f * (i > 1 && i < 6 ? 1 : 0) : D[0]![1] - c.bow[0] * f; return [x, i ? D[i]![0] : Math.min(top, h.lid(x, z, h.topX(z)) - 0.015), z]; }, (i) => (i === 4 ? o.board : i < 4 ? o.top : BLACK), { from: [0, top - 0.25, cowl + 0.3] });
  const X = -o.x, zf = o.dash - 0.012;
  if (o.old) {
    k.box(0.44, 0.13, 0.05, [X, top - 0.08, zf + 0.01], BLACK, 0.03); sign(k, [X, top - 0.08, zf - 0.017], 0.24, 0.1, 'dials'); k.turned([[0, 0.05], [0.012, 0.056], [0, 0.062]], 16, CHROMED, [0, 0, 0]);
    k.box(0.36, 0.1, 0.02, [0.36, top - 0.1, zf], o.top, 0.01); k.box(0.05, 0.016, 0.02, [0.36, top - 0.07, zf - 0.014], CHROMED, 0.005); for (const x of [-0.05, 0.0, 0.05]) k.turned([[0, 0], [0, 0.014]], 8, CHROMED, [x, top - 0.15, zf]);
    k.box(0.16, 0.1, 0.1, [0.03, top + 0.05, o.dash + 0.1], BLACK, 0.015); sign(k, [0.03, top + 0.052, o.dash + 0.048], 0.13, 0.06, 'meter');
  } else {
    // Instruments under their hood, a screen, vents and a glove box.
    k.grid(8, 2, (i, j) => { const a = (i / 8) * Math.PI; return [X + Math.cos(a) * 0.17, top - 0.02 + Math.sin(a) * [0.07, 0.066, 0.045][j]!, o.dash - 0.03 + j * 0.1]; }, o.top, { from: [X, top - 0.1, o.dash] }); k.grid(8, 1, (i, j) => { const a = (i / 8) * Math.PI; return [X + Math.cos(a) * 0.165, top - 0.022 + Math.sin(a) * 0.066, o.dash - 0.03 + j * 0.09]; }, BLACK, { from: [X, top - 0.1, o.dash], flip: true });
    sign(k, [X, top - 0.012, o.dash + 0.03], 0.27, 0.09, 'dials', Math.PI, SHINE, -0.15);
    k.box(0.27, 0.15, 0.02, [0, top + 0.02, o.dash - 0.004], BLACK, 0.008); sign(k, [0, top + 0.02, o.dash - 0.016], 0.24, 0.12, 'screen');
    for (const x of [0.62, 0.22, -0.13, -0.66]) vent(k, [x, top - 0.1, zf + 0.004], 0.13, 0.05); k.box(0.42, 0.13, 0.016, [0.4, top - 0.24, o.dash + 0.03], SOFT, 0.006); k.box(0.07, 0.012, 0.02, [0.4, top - 0.2, o.dash + 0.02], CHROMED, 0.004);
    k.box(0.22, 0.06, 0.03, [0, top - 0.2, o.dash + 0.002], BLACK, 0.01); for (const x of [-0.07, 0, 0.07]) k.box(0.028, 0.028, 0.02, [x, top - 0.2, o.dash - 0.018], CHROMED, 0.01);
    k.box(0.19, 0.2, 0.9, [0, o.floor + 0.1, o.frontZ + 0.1], SOFT, 0.03); k.pipe([[0, o.floor + 0.18, o.frontZ + 0.36], [0, o.floor + 0.36, o.frontZ + 0.32]], 0.011, CHROMED, 6); k.box(0.045, 0.07, 0.05, [0, o.floor + 0.38, o.frontZ + 0.315], BLACK, 0.018);
  }
  helm(k, X, top - 0.02, o.dash - 0.15, o.old ? 0.205 : 0.185, o.helm, o.old ? room('#d9cda9', 0.4) : BLACK);
  k.at([X, top - 0.02, o.dash - 0.15], [o.helm, 0, 0], () => { for (const s of [1, -1]) k.pipe([[s * 0.04, 0, 0.07], [s * 0.14, 0.02, 0.06]], 0.008, BLACK, 5); });
  // Mirror with a string of marigolds, roof lamp, the driver's card.
  const m: V3 = [0, roof - 0.12, header + 0.03]; k.box(0.23, 0.068, 0.028, m, BLACK, 0.014); k.quad([-0.1, m[1] - 0.026, m[2] - 0.0155], [0.1, m[1] - 0.026, m[2] - 0.0155], [0.1, m[1] + 0.026, m[2] - 0.0155], [-0.1, m[1] + 0.026, m[2] - 0.0155], CHROME, { from: [0, m[1], 2] }); k.pipe([[0, m[1] + 0.03, m[2] + 0.01], [0, roof - 0.02, m[2] + 0.02]], 0.009, BLACK, 5, false);
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; k.box(0.017, 0.017, 0.017, [Math.cos(a) * 0.05, m[1] - 0.034 - Math.sin(a) * 0.09, m[2] - 0.006], room(i % 2 ? '#e9831d' : '#f2b01e', 0.9), 0.006); }
  k.box(0.16, 0.014, 0.09, [0, roof + 0.005, -0.12], HEAD, 0.005); k.box(0.11, 0.01, 0.055, [0, roof - 0.004, -0.12], { ...LAMP, glow: GLOW.window }, 0.004);
  sign(k, o.old ? [0.42, top - 0.02, o.dash - 0.03] : [o.x, o.seat + 0.42, o.frontZ - 0.435], 0.17, 0.082, 'licence', Math.PI, room('#ffffff', 0.4), o.old ? 0 : 0.24);
}

type Wagon = { floor: number; ceil: number; half: number; seat: number; from: number; to: number; rows: number; wide: number; high: number; z1: number; z2: number; sill: number; cloth: Look; shell: Look; wall: Look; roof: Look; skip?: (i: number, left: boolean) => boolean; poles: boolean };
/** The inside of a bus: floor, walls, seats in pairs, rails, lamps. */
function wagon(k: Shape, o: Wagon) {
  const S = o.half - 0.02, mid = (o.z1 + o.z2) / 2, len = o.z1 - o.z2;
  k.swap(CEILING, o.wall); k.swap(LINING, o.wall);
  k.quad([-S, o.floor, o.z1], [S, o.floor, o.z1], [S, o.floor, o.z2], [-S, o.floor, o.z2], CARPET, { from: [0, 0, 0] }); k.box(0.52, 0.008, len, [0, o.floor + 0.004, mid], room('#55565a', 0.9), 0, 'B'); k.both(() => { k.box(0.03, 0.012, len, [0.275, o.floor + 0.006, mid], room('#d3a63a', 0.7), 0, 'B'); });
  k.both(() => {
    k.quad([S + 0.02, o.floor, o.z1], [S + 0.02, o.floor, o.z2], [S + 0.02, o.sill, o.z2], [S + 0.02, o.sill, o.z1], o.wall, { from: [3, 1, 0] }); k.box(0.05, 0.03, len, [S, o.sill - 0.005, mid], SOFT, 0.008, 'FK');
    // Roof: flat in the middle, a cove with the lamp, down to the windows.
    const P: [number, number][] = [[0, o.ceil], [0.42, o.ceil], [0.5, o.ceil - 0.02], [0.68, o.ceil - 0.035], [0.78, o.ceil - 0.05], [S - 0.08, o.ceil - 0.12], [S + 0.01, o.ceil - 0.24]];
    k.grid(P.length - 1, 1, (i, j) => [P[i]![0], P[i]![1], j ? o.z1 - 0.1 : o.z2], (i) => (i === 2 ? { ...LAMP, glow: GLOW.window } : o.roof), { from: [0, 9, 0] });
    for (let z = o.z1 - 1.5; z > o.z2 + 0.4; z -= 1.5) k.box(0.4, 0.004, 0.012, [0.2, o.ceil - 0.001, z], SOFT);
    k.pipe([[0.36, o.ceil - 0.3, o.from + 0.9], [0.36, o.ceil - 0.3, o.to - 0.2]], 0.015, CHROMED, 7);
    for (let i = 0; i < o.rows; i++) {
      if (o.skip?.(i, !k.right)) continue;
      const z = mix(o.from, o.to, i / (o.rows - 1)), x = S - o.wide / 2 - 0.05, w = o.wide / 2 - 0.012;
      for (const s of [1, -1]) chair(k, x + (s * o.wide) / 4, o.seat, z, { w, high: o.high, cloth: o.cloth, shell: o.shell, deep: 0.42, lean: -0.18, thick: 0.1, heads: o.poles ? undefined : [0], head: HEAD });
      k.box(0.05, o.seat - o.floor - 0.1, 0.32, [x + 0.08, (o.seat + o.floor) / 2 - 0.08, z], STEEL, 0, 'TB'); k.at([x, o.seat - 0.03, z - 0.19], [-0.18, 0, 0], () => { if (o.poles) k.pipe([[-o.wide / 2 + 0.05, o.high - 0.05, -0.02], [-o.wide / 2 + 0.05, o.high + 0.07, -0.03], [o.wide / 2 - 0.05, o.high + 0.07, -0.03], [o.wide / 2 - 0.05, o.high - 0.05, -0.02]], 0.012, room('#e0a92e', 0.4), 6); else k.box(o.wide * 0.86, 0.18, 0.02, [0, 0.24, -0.07], SOFT, 0.006); });
      if (o.poles && i % 3 === 1) k.pipe([[x - o.wide / 2 + 0.02, o.floor, z + 0.24], [x - o.wide / 2 + 0.02, o.ceil - 0.02, z + 0.24]], 0.015, room('#e0a92e', 0.35), 7, false);
      if (o.poles && i % 2 === 0) for (const dz of [0, 0.36]) { k.box(0.028, 0.15, 0.006, [0.36, o.ceil - 0.38, z + dz], SOFT); k.pipe(Array.from({ length: 9 }, (_, q): V3 => { const a = (q / 8) * Math.PI * 2; return [0.36 + Math.sin(a) * 0.055, o.ceil - 0.51 - Math.cos(a) * 0.055, z + dz]; }), 0.008, HEAD, 5, false); }
    }
  });
  k.quad([-S, o.floor, o.z2 + 0.01], [S, o.floor, o.z2 + 0.01], [S, o.sill + 0.3, o.z2 + 0.01], [-S, o.sill + 0.3, o.z2 + 0.01], o.wall, { from: [0, 1, -9] });
}
/** Where the driver of a bus sits. */
function driver(k: Shape, h: Hull, x: number, floor: number, seat: number, z: number, dash: number, top: number, cloth: Look) {
  chair(k, x, seat, z, { w: 0.52, high: 0.62, cloth, shell: BLACK, fine: true, heads: [0], head: cloth, lean: -0.14 }); k.box(0.34, seat - floor - 0.1, 0.34, [x, (seat + floor) / 2 - 0.05, z], BLACK, 0.03);
  const F = h.c.L / 2, D: [number, number][] = [[top, F - 0.3], [top + 0.02, dash + 0.16], [top, dash + 0.03], [top - 0.05, dash], [top - 0.26, dash + 0.02], [floor, dash + 0.12]];
  k.grid(5, 10, (i, j) => { const u = (j / 10) * 2 - 1, s = h.sx(Math.abs(u) * 1.1), edge = h.at(s, top, -0.12); return [u * 1.1, D[i]![0], i ? D[i]![1] : edge[2]]; }, (i) => (i < 3 ? SOFT : BLACK), { from: [0, top - 0.3, F] });
  k.box(0.6, 0.12, 0.12, [x, top + 0.05, dash + 0.1], BLACK, 0.04); sign(k, [x, top + 0.045, dash + 0.037], 0.32, 0.1, 'dials'); for (const dx of [0.5, 0.95, 1.35]) vent(k, [x + dx, top - 0.13, dash - 0.004], 0.16, 0.07); helm(k, x, seat + 0.3, z + 0.46, 0.225, 1.0, BLACK); k.rod([x, seat + 0.29, z + 0.48], [x, top - 0.04, dash + 0.1], 0.035, BLACK, 8);
  k.box(0.9, 0.02, 0.02, [x + 0.05, seat + 0.32, z - 0.52], CHROMED, 0.006); k.box(0.9, 0.86, 0.02, [x + 0.05, floor + 0.44, z - 0.52], SOFT, 0.006); // the wall behind the driver
  k.box(0.28, 0.12, 0.035, [0, top + 1.18, dash + 0.02], BLACK, 0.012); k.quad([-0.12, top + 1.13, dash], [0.12, top + 1.13, dash], [0.12, top + 1.23, dash], [-0.12, top + 1.23, dash], CHROME, { from: [0, top + 1.18, dash + 1] });
}

/** Seats of the plane: rows, and places across from the window to the aisle. */
export const JET = { rows: 14, across: [1.47, 1.0, 0.53], first: TUBE.first - TUBE.pitch, pitch: TUBE.pitch, floor: TUBE.floor, cushion: TUBE.floor + 0.45 };
function plane(): Model {
  const k = new Shape(), f = TUBE.floor, z1 = TUBE.first + TUBE.pitch / 2, count = JET.rows + 2, z2 = z1 - count * TUBE.pitch, wall = room('#e6e1d6', 0.6), low = room('#cfc8ba', 0.75), bin = room('#efebe2', 0.45), line = room('#a59d90', 0.7), cloth = room('#7d3a2b', 0.92), shell = room('#4e4640', 0.8), clay = room('#a8432b', 0.8), wy = TUBE.windowY;
  // The side wall from the floor to the lockers, as x over height.
  const wallX = (y: number) => 1.83 - 0.05 * ease(f + 0.25 - y, 0, 0.25) - 0.31 * Math.max(0, y - 4.2) ** 1.75, H0 = 4.08, H1 = 4.78;
  k.both(() => {
    k.quad([0, f, z1], [1.82, f, z1], [1.82, f, z2], [0, f, z2], room('#4b4744', 0.97), { from: [0, 0, 5] }); k.box(0.02, 0.012, z1 - z2, [0.27, f + 0.004, (z1 + z2) / 2], { ...LAMP, c: '#ffe9c2', glow: GLOW.window }, 0, 'BFK');
    k.grid(1, 4, (i, j) => { const y = mix(f, H0, j / 4); return [wallX(y), y, i ? z2 : z1]; }, (_, j) => (j < 2 ? low : wall), { from: [5, 4, 5] });
    for (let i = 0; i < count; i++) {
      const zc = TUBE.first - i * TUBE.pitch, N = 20, hw = TUBE.pitch / 2, hh = (H1 - H0) / 2, ym = (H0 + H1) / 2, g = k.newGroup(), W = 0.155, T = 0.215;
      const ring = (q: number, j: number): V3 => {
        // Points along the edge of the panel, its corners among them, and the round window they belong to.
        const t = (q % 5) / 2.5 - 1, [ez, ey] = ([[1, t], [-t, 1], [-1, -t], [t, -1]] as const)[Math.floor(q / 5)]!;
        if (!j) { const y = ym + ey * hh; return [wallX(y), y, zc + ez * hw]; }
        const l = Math.hypot(ez, ey), cx = Math.sign(ez) * Math.abs(ez / l) ** 0.62, cy = Math.sign(ey) * Math.abs(ey / l) ** 0.62, s = [0, 1.2, 1.08, 0.94, 0.74][j]!, inn = [0, 0, -0.018, 0.02, 0.1][j]!, y = wy + cy * T * s; return [wallX(y) + inn, y, zc + cx * W * s];
      };
      k.grid(N, 1, (q, j) => ring(q % N, j), wall, { group: g, from: [5, wy, zc] }); k.grid(N, 3, (q, j) => ring(q % N, j + 1), (_, j) => (j < 2 ? bin : low), { group: g, from: [5, wy, zc] });
      k.box(0.006, H1 - f - 0.1, 0.01, [wallX(4.2) - 0.003, (H1 + f) / 2, zc + hw], line);
      // The blind is drawn a little at some windows.
      const down = [0.0, 0.1, 0.0, 0.15, 0.05, 0.0, 0.08][(i * 3 + (k.right ? 2 : 0)) % 7]!; if (down) k.quad([wallX(wy) + 0.055, wy + T, zc + W], [wallX(wy) + 0.055, wy + T, zc - W], [wallX(wy) + 0.055, wy + T - down, zc - W], [wallX(wy) + 0.055, wy + T - down, zc + W], bin, { from: [5, wy, zc] });
    }
    // Under the lockers: lamps, air and the sign for the belts. Then the lockers, and the ceiling with its hidden light.
    const top: [number, number, Look][] = [[wallX(H1), H1, wall], [1.62, 4.93, wall], [1.6, 4.97, line], [0.99, 5.02, bin], [0.955, 5.05, bin], [0.86, 5.4, bin], [0.88, 5.46, line], [1.0, 5.5, LAMP], [0.8, 5.6, bin], [0.4, 5.66, bin], [0, 5.67, bin]];
    k.grid(top.length - 1, 1, (i, j) => [top[i]![0], top[i]![1], j ? z2 : z1], (i) => top[i]![2], { from: [1.5, 5.4, 5] });
    for (let i = 0; i <= count / 2; i++) { const z = z1 - i * TUBE.pitch * 2; k.at([0.905, 5.225, z], [0, 0, 0.265], () => { k.box(0.008, 0.36, 0.014, [0, 0, 0], line); }); if (i < count / 2) k.at([0.945, 5.09, z - TUBE.pitch], [0, 0, 0.265], () => { k.box(0.016, 0.035, 0.16, [-0.004, 0, 0], CHROMED, 0.006); }); }
    for (let i = 0; i < JET.rows; i++) {
      const z = JET.first - i * JET.pitch;
      for (const [n, x] of JET.across.entries()) {
        chair(k, x, JET.cushion, z, { w: 0.445, high: 0.72, cloth, shell, deep: 0.45, lean: -0.13, thick: 0.115 });
        k.at([x, JET.cushion - 0.03, z - 0.205], [-0.13, 0, 0], () => {
          k.box(0.3, 0.17, 0.014, [0, 0.64, 0.052], HEAD, 0, 'K'); // cloth for the head
          k.box(0.38, 0.25, 0.022, [0, 0.36, -0.062], room('#6a625a', 0.6), 0, 'F'); k.box(0.05, 0.02, 0.012, [0, 0.505, -0.066], CHROMED, 0, 'F'); // table, folded up
          k.box(0.36, 0.17, 0.016, [0, 0.12, -0.075], shell, 0, 'F'); sign(k, [0.07, 0.17, -0.07], 0.1, 0.13, 'card', Math.PI, room('#ffffff', 0.5), 0.05); sign(k, [0, 0.61, -0.05], 0.2, 0.115, 'bigCup', Math.PI, room('#a8432b', 0.4)); k.box(0.23, 0.14, 0.01, [0, 0.61, -0.042], room('#17181b', 0.2), 0, 'F');
        });
        k.box(0.05, 0.04, 0.4, [x + 0.235, JET.cushion + 0.2, z], shell, 0, 'BK'); if (n === 2) k.box(0.05, 0.04, 0.4, [x - 0.235, JET.cushion + 0.2, z], shell, 0, 'BK');
        k.pipe([[x - 0.1, JET.cushion + 0.012, z - 0.08], [x, JET.cushion + 0.03, z - 0.05], [x + 0.1, JET.cushion + 0.012, z - 0.08]], 0.012, SOFT, 4, false, 0.4);
      }
      k.box(1.3, 0.035, 0.035, [1.0, f + 0.3, z + 0.12], STEEL); k.box(1.3, 0.035, 0.035, [1.0, f + 0.3, z - 0.14], STEEL); for (const x of [0.62, 1.36]) { k.box(0.035, 0.3, 0.3, [x, f + 0.15, z], STEEL); }
      sign(k, [1.3, 4.985, z + 0.3], 0.17, 0.065, 'belts', Math.PI, SHINE, 0.5); k.box(0.42, 0.02, 0.2, [1.3, 4.984, z + 0.12], low, 0, 'T'); for (const x of [1.17, 1.3, 1.43]) { k.box(0.045, 0.012, 0.045, [x, 4.974, z + 0.16], (i * 3 + Math.round(x * 10)) % 4 ? CHROMED : LAMP, 0, 'T'); k.box(0.03, 0.014, 0.03, [x, 4.974, z + 0.07], SOFT, 0, 'T'); }
    }
    // Walls at both ends with a way through, and curtains drawn aside.
    for (const [z, s] of [[z1 - 0.06, -1], [z2 + 0.06, 1]] as const) {
      k.poly([[0.4, f], [1.84, f], [1.86, 4.3], [1.72, 4.85], [1.2, 5.5], [0.4, 5.66]], (x, y) => [x, y, z], wall, { from: [0, 4, z - s * 5] });
      k.box(0.03, 2.24, 0.05, [0.4, f + 1.12, z], CHROMED, 0.008); k.grid(12, 1, (i, j) => [mix(0.39, 0.16, i / 12), j ? f + 2.08 : f + 0.04, z + s * (0.03 + 0.025 * Math.sin(i * 1.9))], clay, { from: [0.3, 4.4, z - s] });
      k.box(1.0, 0.72, 0.012, [1.15, 4.35, z + s * 0.01], room('#f2ecdf', 0.6), 0.004); sign(k, [1.15, 4.35, z + s * 0.02], 0.62, 0.142, 'airline', s < 0 ? Math.PI : 0, room('#f2ecdf', 0.6));
    }
  });
  for (const [z, s] of [[z1 - 0.06, -1], [z2 + 0.06, 1]] as const) { k.box(0.82, 0.16, 0.05, [0, f + 2.17, z], wall, 0.01); sign(k, [0, f + 2.17, z + s * 0.03], 0.24, 0.1, 'exit', s < 0 ? Math.PI : 0); k.quad([-0.6, f, z - s * 1.2], [0.6, f, z - s * 1.2], [0.6, f + 2.2, z - s * 1.2], [-0.6, f + 2.2, z - s * 1.2], room('#b9b1a2', 0.8), { from: [0, f + 1, z - s * 3] }); }
  k.both(() => { wing(k, 0); });
  return { shape: k, wheels: { at: [] } };
}

/** The near shape of a kind without its plain inside, and something finer put into it. */
const fitted = (kind: string, fit: (k: Shape) => void) => (): Model => { baking.cabin = true; const m = MODELS[kind]!(0); baking.cabin = false; fit(m.shape); return m; };
const busSkip = (i: number, left: boolean) => left && (i === 4 || i === 5);
export const CABINS: Record<'cab' | 'taxi' | 'auto' | 'bus' | 'coach' | 'jet', () => Model> = {
  cab: fitted('cab', (k) => { car(k, new Hull(SEDAN as Car), { floor: 0.28, seat: 0.53, frontZ: 0.06, rearZ: -0.72, dash: 0.66, x: 0.36, cloth: room('#7a756e', 0.95), shell: room('#6b6762', 0.9), door: room('#8d877d', 0.85), board: room('#8a8379', 0.6), top: room('#2f3034', 0.8), helm: 0.42, old: false }); }),
  taxi: fitted('taxi', (k) => { car(k, new Hull(TAXI), { floor: 0.3, seat: 0.58, frontZ: 0.02, rearZ: -0.66, dash: 0.52, x: 0.35, cloth: room('#7a2a22', 0.55), shell: room('#6b241d', 0.6), door: room('#8d3a2c', 0.6), board: room('#e2a316', 0.3), top: room('#e2a316', 0.3), helm: 0.55, old: true }); }),
  auto: fitted('auto', (k) => {
    const vinyl = room('#22384a', 0.5), frame = STEEL;
    // Ribs of the hood, padded seats, a rail to hold on to and a rubber mat.
    for (const z of [0.3, -0.42, -0.95]) k.both(() => { k.pipe([[0, 1.708 - 0.03 * Math.abs(z), z], [0.3, 1.685 - 0.03 * Math.abs(z), z], [0.5, 1.61, z], [0.6, 1.5, z]], 0.011, frame, 6, false); });
    k.both(() => { k.pipe([[0.59, 1.52, 0.4], [0.6, 1.52, -1.05]], 0.012, frame, 6, false); for (const [x, w] of [[0.28, 0.54]] as const) k.box(w, 0.05, 0.42, [x, 0.745, -0.55], vinyl, 0.022); k.at([0.28, 0.76, -0.76], [-0.14, 0, 0], () => { k.box(0.54, 0.42, 0.05, [0, 0.22, 0.05], vinyl, 0.022); }); k.pipe([[0.2, 0.93, -0.085], [0.2, 0.5, -0.1]], 0.013, frame, 6, false); });
    k.at([-0.02, 0.72, 0.02], [-0.1, 0, 0], () => { k.box(0.44, 0.22, 0.05, [0, 0.13, 0], vinyl, 0.022); }); for (let i = 0; i < 9; i++) k.box(1.1, 0.008, 0.02, [0, 0.36, 0.0 - i * 0.045 + 0.02], RUBBER);
    sign(k, [0.0, 0.885, -0.115], 0.15, 0.072, 'licence', Math.PI, room('#ffffff', 0.4)); k.swap({ c: '#4e4a42', rough: 0.95 }, room('#b09a62', 0.95)); k.swap({ c: '#1b1c1e', rough: 0.8 }, room('#2b2d30', 0.8)); k.swap({ c: '#22384a', rough: 0.55 }, vinyl); for (let i = 0; i < 13; i++) { const x = mix(-0.5, 0.5, i / 12); k.box(0.024, 0.024, 0.024, [x, 1.5 - 0.05 * Math.sin((i / 12) * Math.PI * 3) ** 2, 0.46 - 0.1 * x * x], room(i % 2 ? '#e9831d' : '#f2b01e', 0.9), 0.008); }
  }),
  bus: fitted('bus', (k) => {
    const h = new Hull(BUS), cloth = room('#27506b', 0.95); wagon(k, { floor: 0.86, ceil: 2.8, half: 1.2, seat: 1.3, from: 3.0, to: -4.6, rows: 10, wide: 0.86, high: 0.58, z1: 5.0, z2: -5.3, sill: 1.17, cloth, shell: room('#c9ccc8', 0.6), wall: room('#b9b7ae', 0.7), roof: room('#d8d6cd', 0.7), skip: busSkip, poles: true });
    driver(k, h, -0.72, 0.86, 1.3, 4.2, 4.86, 1.16, cloth);
  }),
  coach: fitted('coach', (k) => {
    const h = new Hull(COACH), cloth = room('#7a2f27', 0.95); wagon(k, { floor: 1.2, ceil: 3.12, half: 1.22, seat: 1.66, from: 3.5, to: -5.1, rows: 11, wide: 0.92, high: 0.72, z1: 5.2, z2: -5.7, sill: 1.61, cloth, shell: room('#5a4d45', 0.8), wall: room('#8d8071', 0.85), roof: room('#cfc5b4', 0.8), poles: false });
    k.both(() => { k.box(0.44, 0.15, 9.0, [0.98, 2.98, -0.9], room('#ded5c5', 0.6), 0.03); k.box(0.012, 0.012, 9.0, [0.757, 2.95, -0.9], PLASTIC); for (let i = 0; i < 11; i++) k.box(0.1, 0.012, 0.05, [0.95, 2.902, mix(3.6, -5.0, i / 10)], i % 3 ? CHROMED : LAMP, 0.004); });
    driver(k, h, -0.74, 1.2, 1.5, 4.55, 5.14, 1.3, cloth);
  }),
  jet: plane,
};
