import type { HouseObject, ModelKind } from '@s2t/shared';
import * as THREE from 'three';
import { EXTRAS, guitarBody, kettlebell } from './extras';
import { FITTINGS } from './fittings';
import { PLAY } from './games';
import { TRIMMINGS } from './trimmings';
import { GYM, barbell, dumbbell } from './gym';
import { Kit, cabinet, wood, type Make, type Mat } from './kit';
import { M, fabric, glow, lit, paint, stoneTop } from './materials';

/** Cupboards with a real hollow. Their doors, racks and lights move in Moving.tsx. */
export const HOLLOW = { oven: { y: 0.2, high: 0.44, wide: 0.6 }, dishwasher: { y: 0.12, high: 0.66, wide: 0.7 } };
function hollow(k: Kit, o: HouseObject, w: number, h: number, d: number, { y, high, wide }: typeof HOLLOW.oven, inside: Mat, back: Mat) {
  const c = paint(o.model.colour ?? '#5f7466', 0.55), side = (w - wide) / 2, top = y + high;
  k.box(paint('#2c2825', 0.8), w - 0.02, 0.09, d - 0.08, [0, 0, -0.03], 0);
  for (const x of [-1, 1]) k.box(c, side, h - 0.13, d - 0.01, [x * (w / 2 - side / 2), 0.09, 0], 0.004);
  k.box(c, wide, y - 0.09, d - 0.01, [0, 0.09, 0], 0.004); k.box(c, wide, h - 0.036 - top, d - 0.01, [0, top, 0], 0.004); k.box(back, wide, high, 0.02, [0, y, -d / 2 + 0.05], 0);
  for (const x of [-1, 1]) k.box(inside, 0.012, high, d - 0.06, [x * (wide / 2 - 0.006), y, -0.02], 0); k.box(inside, wide, 0.01, d - 0.06, [0, y, -0.02], 0); k.box(inside, wide, 0.01, d - 0.06, [0, top - 0.01, -0.02], 0);
  k.box(stoneTop(), w, 0.036, d + 0.015, [0, h - 0.036, 0.007], 0.006);
}
const MAKE: Record<ModelKind, Make> = {
  dishwasher(k, o, w, h, d) {
    const steel = paint('#aeb4b6', 0.35, 0.7);
    hollow(k, o, w, h, d, HOLLOW.dishwasher, steel, steel);
    k.put(lit(o.id, '#8fd0a0'), new THREE.CylinderGeometry(0.007, 0.007, 0.006, 14), [w / 2 - 0.09, h - 0.075, d / 2 - 0.002], [Math.PI / 2, 0, 0]);
  },
  table_set() { /* comes and goes, see Moving.tsx */ },
  candles(k, o) {
    for (const [x, h] of [[-0.11, 0.2], [0, 0.26], [0.11, 0.17]] as const) {
      k.turned(M.brass, [[0, 0], [0.034, 0], [0.036, 0.006], [0.008, 0.014], [0.008, 0.04], [0.017, 0.05], [0.014, 0.055], [0, 0.05]], [x, 0, 0], 24); k.rod(paint('#f3e8d2', 0.6), 0.01, h - 0.05, [x, 0.048, 0], 0.009);
      k.put(lit(o.id, '#ffb347'), new THREE.SphereGeometry(0.008, 10, 12).scale(1, 2.3, 1), [x, h + 0.018, 0]);
    }
  },
  party_lights(k, o, w, h, d) { k.box(wood(o), w, h, d, [0, 0, 0], 0.012); for (const [y, r] of [[0.32, 0.17], [0.72, 0.12], [0.98, 0.06]] as const) { k.put(paint('#1c1c1e', 0.8), new THREE.CylinderGeometry(r, r, 0.012, 32), [0, y, d / 2], [Math.PI / 2, 0, 0]); k.put(M.brass, new THREE.TorusGeometry(r, 0.005, 8, 40), [0, y, d / 2 + 0.006]); } },
  ...EXTRAS,
  ...FITTINGS,
  ...GYM,
  ...PLAY,
  ...TRIMMINGS,
  sofa(k, o, w, h, d) {
    const c = fabric(o.model.colour!), n = 3, arm = 0.17, seat = (w - arm * 2) / n;
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(M.walnut, 0.014, 0.13, [x * (w / 2 - 0.12), 0, z * (d / 2 - 0.12)], 0.022);
    k.box(c, w - 0.04, 0.17, d - 0.06, [0, 0.12, 0], 0.04);
    k.box(c, w - 0.1, h - 0.24, 0.2, [0, 0.2, -d / 2 + 0.13], 0.08, [-0.1, 0, 0]);
    for (const x of [-1, 1]) k.box(c, arm, 0.44, d - 0.04, [x * (w / 2 - arm / 2), 0.13, 0], 0.075);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + arm + seat * (i + 0.5);
      k.box(c, seat - 0.008, 0.17, d - 0.26, [x, 0.265, 0.1], 0.055);
      k.box(c, seat - 0.02, 0.4, 0.17, [x, 0.41, -d / 2 + 0.265], 0.075, [-0.2, 0, 0]);
    }
    k.box(fabric('#b5563c'), 0.42, 0.4, 0.13, [w / 2 - 0.36, 0.44, -0.08], 0.062, [-0.35, -0.25, 0.08]);
    k.box(fabric('#e2c88f'), 0.38, 0.36, 0.12, [-w / 2 + 0.36, 0.44, -0.08], 0.058, [-0.35, 0.3, -0.1]);
  },
  bed(k, o, w, h, d) {
    const m = wood(o), sheet = fabric('#efe8db');
    k.box(m, w, 0.12, d, [0, 0.2, 0], 0.015);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(m, 0.07, 0.22, 0.07, [x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)], 0.008);
    k.box(m, w, h - 0.18, 0.05, [0, 0.18, -d / 2 + 0.025], 0.02);
    k.box(fabric(o.model.colour!), w - 0.14, 0.48, 0.07, [0, 0.5, -d / 2 + 0.075], 0.03);
    k.box(sheet, w - 0.06, 0.25, d - 0.12, [0, 0.31, 0.03], 0.07);
    for (const x of [-1, 1]) k.box(fabric('#f6f0e4'), w / 2 - 0.16, 0.13, 0.42, [x * (w / 4 - 0.01), 0.55, -d / 2 + 0.36], 0.062, [0.1, 0, 0]);
  },
  table(k, o, w, h, d) {
    const m = wood(o), leg = h > 0.6 ? 0.065 : 0.05;
    k.box(m, w, 0.034, d, [0, h - 0.034, 0], 0.012);
    k.box(m, w - 0.2, 0.06, 0.02, [0, h - 0.094, d / 2 - 0.09], 0.004); k.box(m, w - 0.2, 0.06, 0.02, [0, h - 0.094, -d / 2 + 0.09], 0.004);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(m, leg * 0.32, h - 0.03, [x * (w / 2 - 0.09), 0, z * (d / 2 - 0.09)], leg * 0.55);
  },
  chair(k, o, w, h, d) {
    const seatTop = 0.47, soft = fabric(o.model.colour!), office = !o.model.wood;
    k.box(soft, w - 0.02, 0.07, d - 0.06, [0, seatTop - 0.07, 0.01], 0.03);
    if (office) {
      k.rod(M.iron, 0.022, 0.3, [0, 0.09, 0]);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; k.box(M.iron, 0.03, 0.025, 0.25, [Math.sin(a) * 0.125, 0.06, Math.cos(a) * 0.125], 0.008, [0, a, 0]); k.rod(paint('#1f1f22', 0.6), 0.026, 0.03, [Math.sin(a) * 0.24, 0.012, Math.cos(a) * 0.24], 0.026, [0, a, Math.PI / 2]); }
      k.box(soft, w - 0.06, h - 0.56, 0.06, [0, 0.55, -d / 2 + 0.05], 0.028, [-0.1, 0, 0]);
      k.box(M.iron, 0.05, 0.2, 0.02, [0, 0.42, -d / 2 + 0.03], 0.005, [-0.1, 0, 0]);
      return;
    }
    const m = wood(o);
    for (const x of [-1, 1]) {
      k.rod(m, 0.013, seatTop - 0.05, [x * (w / 2 - 0.04), 0, d / 2 - 0.05], 0.019);
      k.rod(m, 0.014, h, [x * (w / 2 - 0.04), 0, -d / 2 + 0.03], 0.017, [-0.05, 0, 0]);
    }
    k.box(m, w - 0.05, 0.035, d - 0.06, [0, seatTop - 0.1, 0], 0.006);
    k.box(m, w - 0.06, 0.09, 0.022, [0, h - 0.12, -d / 2 + 0.012], 0.01, [-0.05, 0, 0]);
    k.box(m, w - 0.06, 0.05, 0.02, [0, h - 0.27, -d / 2 + 0.018], 0.008, [-0.05, 0, 0]);
  },
  desk(k, o, w, h, d) {
    const m = wood(o), screen = paint('#191b1f', 0.35);
    k.box(m, w, 0.032, d, [0, h - 0.032, 0], 0.008);
    for (const x of [-1, 1]) { k.box(M.iron, 0.04, 0.03, d - 0.1, [x * (w / 2 - 0.08), 0, 0], 0.004); k.box(M.iron, 0.04, h - 0.05, 0.05, [x * (w / 2 - 0.08), 0.02, -0.08], 0.004); }
    k.box(m, 0.42, 0.12, d - 0.14, [w / 2 - 0.34, h - 0.155, -0.03], 0.006); k.rod(M.brass, 0.005, 0.1, [w / 2 - 0.34, h - 0.15, d / 2 - 0.09], 0.005, [0, 0, Math.PI / 2]);
    for (const x of [-1, 1]) {
      k.box(screen, 0.6, 0.35, 0.024, [x * 0.31, h + 0.13, -d / 2 + 0.16], 0.008, [0, x * -0.16, 0]);
      k.box(screen, 0.2, 0.012, 0.15, [x * 0.3, h, -d / 2 + 0.14], 0.004); k.box(screen, 0.035, 0.18, 0.02, [x * 0.3, h, -d / 2 + 0.12], 0.004);
    }
    k.box(paint('#d9d3c7', 0.6), 0.42, 0.016, 0.13, [0, h, 0.1], 0.006); k.box(paint('#d9d3c7', 0.5), 0.06, 0.026, 0.1, [0.31, h, 0.11], 0.012);
    k.box(paint('#3a4a50', 0.6), 0.16, 0.03, 0.08, [-w / 2 + 0.16, h, -0.1], 0.006);
    k.turned(paint('#c8714d', 0.45), [[0, 0], [0.036, 0], [0.04, 0.09], [0.036, 0.09], [0.032, 0.01], [0, 0.01]], [-0.42, h, 0.14]);
  },
  counter(k, o, w, h, d) { cabinet(k, o, w, h, d); },
  stove(k, o, w, h, d) {
    hollow(k, o, w, h, d, HOLLOW.oven, paint('#1d1c1c', 0.7), lit('oven', '#3a2c22'));
    for (let i = 0; i < 4; i++) k.put(M.brass, new THREE.CylinderGeometry(0.018, 0.02, 0.022, 20), [-0.225 + i * 0.15, 0.76, d / 2 + 0.008], [Math.PI / 2, 0, 0]);
    k.box(paint('#17181a', 0.15), w - 0.16, 0.012, d - 0.12, [0, h, 0.01], 0.004);
    for (const [x, z, r] of [[-0.2, 0.1, 0.09], [0.2, 0.1, 0.11], [-0.2, -0.13, 0.08], [0.2, -0.13, 0.08]] as const) k.put(paint('#4a4c50', 0.3), new THREE.TorusGeometry(r, 0.003, 6, 40), [x, h + 0.013, z], [Math.PI / 2, 0, 0]);
    // A deep pan, always out. Food and steam are drawn while someone cooks.
    k.turned(paint('#2a2b2e', 0.35, 0.6), [[0, 0], [0.12, 0], [0.145, 0.06], [0.14, 0.06], [0.116, 0.008], [0, 0.008]], [0.2, h + 0.014, 0.1], 36);
    k.rod(M.walnut, 0.011, 0.2, [0.2, h - 0.018, 0.34], 0.013, [Math.PI / 2 - 0.12, 0, 0]);
  },
  sink(k, o, w, h, d) {
    cabinet(k, o, w, h, d);
    const steel = paint('#b9bcbd', 0.28, 0.9);
    k.box(steel, 0.62, 0.012, 0.42, [0, h - 0.004, 0.02], 0.02); k.box(paint('#77797a', 0.35, 0.8), 0.55, 0.012, 0.35, [0, h - 0.002, 0.03], 0.03);
    k.rod(M.brass, 0.014, 0.27, [0, h, -d / 2 + 0.07]);
    k.put(M.brass, new THREE.TorusGeometry(0.075, 0.012, 10, 20, Math.PI), [0, h + 0.27, -d / 2 + 0.145], [0, Math.PI / 2, 0]);
    k.rod(M.brass, 0.012, 0.05, [0, h + 0.22, -d / 2 + 0.22]);
  },
  fridge(k, o, w, h, d) {
    const c = paint(o.model.colour!, 0.32);
    k.box(paint('#3a3a3a', 0.8), w - 0.06, 0.06, d - 0.08, [0, 0, 0], 0);
    k.box(c, w - 0.006, 0.62, 0.06, [0, 0.06, d / 2 - 0.035], 0.018); k.rod(M.brass, 0.009, 0.12, [-w / 2 + 0.07, 0.5, d / 2 + 0.02]);
    k.box(c, w, 0.64, d - 0.07, [0, 0.05, -0.035], 0.01); k.box(c, w, 0.04, d - 0.07, [0, h - 0.04, -0.035], 0.012); k.box(c, w, h - 0.69, 0.03, [0, 0.69, -d / 2 + 0.015], 0.004);
    for (const x of [-1, 1]) k.box(c, 0.035, h - 0.69, d - 0.07, [x * (w / 2 - 0.0175), 0.69, -0.035], 0.006);
    const white = lit(o.id, '#fdfaf2'), glass = paint('#cfe3e2', 0.1); // the upper door is separate, see Moving.tsx
    k.box(white, w - 0.07, h - 0.76, 0.006, [0, 0.71, -d / 2 + 0.034], 0.001); k.box(white, w - 0.08, 0.004, d - 0.12, [0, 0.692, -0.03], 0.001);
    for (const [i, y] of [0.7, 0.98, 1.26, 1.52].entries()) {
      if (i) k.box(glass, w - 0.075, 0.01, d - 0.14, [0, y - 0.01, -0.03], 0.002);
      for (let j = 0; j < 5; j++) { const x = -0.24 + j * 0.12, q = (i * 5 + j * 3) % 7; if (q < 2) k.rod(paint(['#e2d6c2', '#c4703f'][q]!, 0.25), 0.034, 0.19, [x, y, -0.05], 0.03); else if (q < 4) k.put(paint(['#c4312f', '#6f9c4a'][q - 2]!, 0.4), new THREE.SphereGeometry(0.042, 16, 12), [x, y + 0.04, 0.02]); else k.box(paint(['#f0cf4a', '#efe8db', '#8a5a44'][q - 4]!, 0.6), 0.095, 0.08 + q * 0.012, 0.2, [x, y, -0.03], 0.01); }
    }
  },
  tea_counter(k, o, w, h, d) {
    cabinet(k, o, w, h, d);
    const steel = paint('#c9b8a0', 0.25, 0.7);
    k.turned(steel, [[0, 0], [0.075, 0], [0.09, 0.05], [0.075, 0.12], [0.04, 0.15], [0.012, 0.16], [0.016, 0.185], [0, 0.19]], [0.1, h + 0.015, -0.06]);
    k.put(steel, new THREE.CylinderGeometry(0.009, 0.018, 0.13, 12), [0.205, h + 0.105, -0.06], [0, 0, -0.85]);
    k.put(M.walnut, new THREE.TorusGeometry(0.06, 0.008, 8, 20, Math.PI), [0.1, h + 0.17, -0.06]);
    k.box(paint('#2b2b2b', 0.4), 0.22, 0.014, 0.22, [0.1, h, -0.06], 0.006);
    for (const x of [-0.18, -0.06]) k.turned(paint(x < -0.1 ? '#5f7466' : '#c8714d', 0.4), [[0, 0], [0.026, 0], [0.036, 0.03], [0.038, 0.075], [0.034, 0.075], [0.03, 0.02], [0, 0.016]], [x, h, 0.06]);
    for (const [i, c] of ['#d8b45a', '#a8623f', '#e6dcc6'].entries()) { k.rod(paint(c, 0.4), 0.045, 0.13, [-0.72 + i * 0.12, h, -0.12]); k.rod(M.walnut, 0.047, 0.02, [-0.72 + i * 0.12, h + 0.13, -0.12]); }
  },
  terminal(k, o, w, h, d) {
    const m = wood(o);
    k.box(m, w, 0.03, d, [0, h - 0.2, 0], 0.008); k.box(m, 0.03, h - 0.2, d - 0.04, [-w / 2 + 0.04, 0, 0], 0.004); k.box(m, 0.03, h - 0.2, d - 0.04, [w / 2 - 0.04, 0, 0], 0.004); k.box(m, w - 0.1, 0.03, d - 0.08, [0, 0.2, 0], 0.004);
    k.box(paint('#23262a', 0.4), 0.46, 0.02, 0.3, [0, h - 0.13, 0.02], 0.008, [0.6, 0, 0]);
    k.box(glow('#f3d9a4', 0.9), 0.42, 0.006, 0.26, [0, h - 0.112, 0.026], 0.002, [0.6, 0, 0]);
    k.box(paint('#23262a', 0.4), 0.05, 0.08, 0.05, [0, h - 0.18, -0.03], 0.004);
    for (const [x, c] of [[-0.36, '#b5563c'], [-0.22, '#d8b45a'], [0.3, '#5f7466']] as const) k.box(paint(c, 0.7), 0.2, 0.15, 0.24, [x, 0.23, 0], 0.006);
  },
  nightstand(k, o, w, h, d) {
    const m = wood(o);
    k.box(m, w, h - 0.12, d, [0, 0.12, 0], 0.012);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(m, 0.012, 0.13, [x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)], 0.018);
    k.box(m, w - 0.03, 0.16, 0.014, [0, h - 0.19, d / 2], 0.004); k.box(m, w - 0.03, 0.16, 0.014, [0, h - 0.37, d / 2], 0.004);
    for (const y of [0.11, 0.29]) k.put(M.brass, new THREE.SphereGeometry(0.011, 12, 8), [0, h - y, d / 2 + 0.018]);
    k.turned(paint('#c9704c', 0.5), [[0, 0], [0.055, 0], [0.065, 0.06], [0.03, 0.14], [0.018, 0.16], [0, 0.16]], [-0.1, h, -0.06]);
    k.put(o.power ? lit(o.id) : glow('#ffdca8', 0.8), new THREE.CylinderGeometry(0.075, 0.115, 0.15, 24, 1, true), [-0.1, h + 0.24, -0.06]);
  },
  rug(k, o, w, _h, d) {
    k.box(fabric(o.model.colour!), w, 0.012, d, [0, 0, 0], 0.004);
    k.box(fabric('#e6d5b0'), w - 0.5, 0.013, d - 0.5, [0, 0, 0], 0.003); k.box(fabric(o.model.colour!), w - 0.62, 0.0136, d - 0.62, [0, 0, 0], 0.003);
  },
  lamp(k, o, _w, h) {
    k.rod(M.brass, 0.13, 0.022, [0, 0, 0], 0.12, undefined, 32); k.rod(M.brass, 0.01, h - 0.3, [0, 0.02, 0]);
    k.put(o.power ? lit(o.id) : glow('#ffdca8', 0.9), new THREE.CylinderGeometry(0.13, 0.2, 0.28, 32, 1, true), [0, h - 0.14, 0]);
  },
  tv(k, o, w, h, d) {
    const m = wood(o);
    k.box(m, w, 0.36, d, [0, 0.12, 0], 0.012);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(m, 0.013, 0.13, [x * (w / 2 - 0.1), 0, z * (d / 2 - 0.07)], 0.02);
    for (let i = 0; i < 3; i++) { k.box(m, w / 3 - 0.02, 0.32, 0.014, [(i - 1) * (w / 3), 0.14, d / 2], 0.004); k.put(M.brass, new THREE.SphereGeometry(0.012, 12, 8), [(i - 1) * (w / 3), 0.42, d / 2 + 0.018]); }
    k.box(paint('#121316', 0.2), 1.66, 0.95, 0.045, [0, h - 1.0, -d / 2 + 0.06], 0.01);
    k.put(lit(o.id, '#1c2126'), new THREE.PlaneGeometry(1.62, 0.91), [0, h - 0.525, -d / 2 + 0.09]);
  },
  shelf(k, o, w, h, d) {
    const m = wood(o);
    for (const x of [-w / 2 + 0.016, 0, w / 2 - 0.016]) k.box(m, 0.03, h, d, [x, 0, 0], 0.004);
    for (let i = 0; i < 5; i++) k.box(m, w - 0.03, 0.026, d - 0.01, [0, 0.06 + i * ((h - 0.09) / 4), 0], 0.004);
    const colours = ['#a5573c', '#5f7466', '#d8b45a', '#34507a', '#e2d6c2', '#7d2f45', '#8f9c8c'];
    let s = 3;
    const rnd = () => (s = (s * 73) % 101) / 101;
    for (let row = 0; row < 4; row++) for (let x = -w / 2 + 0.09; x < w / 2 - 0.12;) {
      if (Math.abs(x) < 0.08) { x = 0.09; continue; }
      const book = rnd() > 0.4, bw = book ? 0.028 + rnd() * 0.02 : 0.16 + rnd() * 0.08, bh = book ? 0.2 + rnd() * 0.09 : 0.14 + rnd() * 0.1;
      if (x < 0 && x + bw > -0.03) { x = 0.09; continue; }
      k.box(paint(colours[Math.floor(rnd() * 7)]!, 0.8), bw, bh, book ? 0.2 : 0.22, [x + bw / 2, 0.086 + row * ((h - 0.09) / 4), 0.02], 0.004);
      x += bw + (book ? 0.003 : 0.05);
    }
  },
};
export function furnish(k: Kit, o: HouseObject) { MAKE[o.model.kind](k.at(o), o, ...(o.model.size as [number, number, number])); }

/** A wrapped box and a served dish, for tables and hands. The base is at the origin. */
export function giftBox(): THREE.Group {
  const k = new Kit(), paper = paint('#b5563c', 0.6), ribbon = paint('#e8c98a', 0.35);
  k.box(paper, 0.24, 0.16, 0.18, [0, 0, 0], 0.004); k.box(ribbon, 0.244, 0.164, 0.026, [0, -0.002, 0], 0.002); k.box(ribbon, 0.026, 0.164, 0.184, [0, -0.002, 0], 0.002);
  for (const s of [-1, 1]) k.put(ribbon, new THREE.TorusGeometry(0.032, 0.009, 8, 20), [s * 0.034, 0.182, 0], [0.5, s * 0.5, s * 0.35]);
  k.put(ribbon, new THREE.SphereGeometry(0.014, 12, 8), [0, 0.172, 0]);
  return new THREE.Group().add(...k.build());
}
export function dish(dirty: boolean, colour = '#dba63f', how: 'plate' | 'bowl' | 'cake' = 'plate'): THREE.Group {
  const k = new Kit(), clay = paint('#e9e0cf', 0.35);
  if (how !== 'plate') {
    if (how === 'bowl') k.turned(clay, [[0, 0], [0.06, 0], [0.11, 0.04], [0.125, 0.08], [0.12, 0.08], [0.1, 0.04], [0, 0.016]], [0, 0, 0], 40); else k.rod(clay, 0.14, 0.012, [0, 0, 0], 0.145, undefined, 40);
    if (dirty) { k.put(paint('#a9772f', 0.8), new THREE.CircleGeometry(0.05, 20), [0.01, how === 'bowl' ? 0.02 : 0.013, 0.01], [-Math.PI / 2, 0, 0]); return new THREE.Group().add(...k.build()); }
    if (how === 'bowl') { k.put(paint(colour, 0.3), new THREE.CircleGeometry(0.113, 36), [0, 0.064, 0], [-Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) k.put(paint(i % 3 ? '#4f7a45' : '#a8323a', 0.7), new THREE.BoxGeometry(0.012, 0.003, 0.006), [Math.cos(i * 2.4) * 0.02 * Math.sqrt(i), 0.066, Math.sin(i * 2.4) * 0.02 * Math.sqrt(i)], [0, i, 0]); }
    else { k.box(paint(colour, 0.85), 0.21, 0.075, 0.105, [0, 0.012, 0], 0.028); k.box(paint('#fbf6ea', 0.35), 0.19, 0.012, 0.088, [0, 0.08, 0], 0.006); for (const x of [-0.06, 0, 0.06]) { k.rod(paint('#f0cf4a', 0.5), 0.02, 0.004, [x, 0.091, 0], 0.02, undefined, 20); k.rod(paint('#fbf1b8', 0.6), 0.015, 0.0045, [x, 0.091, 0], 0.015, undefined, 20); } }
    return new THREE.Group().add(...k.build());
  }
  k.turned(clay, [[0, 0], [0.07, 0], [0.075, 0.008], [0.14, 0.035], [0.137, 0.04], [0.07, 0.014], [0, 0.012]], [0, 0, 0], 40);
  if (dirty) k.put(paint('#a9772f', 0.7), new THREE.CircleGeometry(0.055, 20), [0.01, 0.0146, 0.012], [-Math.PI / 2, 0, 0]);
  else {
    k.put(paint(colour, 0.85), new THREE.SphereGeometry(0.1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1), [0, 0.016, 0]);
    let s = 9;
    const rnd = () => (s = (s * 73) % 101) / 101;
    for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.085; k.put(paint(['#e2733a', '#6f9c4a', '#f2e4b6'][i % 3]!, 0.7), new THREE.BoxGeometry(0.011, 0.007, 0.014), [Math.cos(a) * r, 0.018 + 0.041 * Math.sqrt(1 - (r / 0.1) ** 2), Math.sin(a) * r], [rnd(), rnd() * 3, rnd()]); }
  }
  k.box(paint('#c9ccce', 0.25, 0.9), 0.022, 0.004, 0.17, [0.17, 0, 0], 0.001);
  return new THREE.Group().add(...k.build());
}

/** Held between two hands: a bar with plates, a cloth being folded, the handle of a cable. Along x, centred. */
export function wideTools(): Record<'bar' | 'cloth' | 'handle' | 'grip' | 'kettle' | 'guitar', THREE.Group> {
  const make = (f: (k: Kit) => void) => { const k = new Kit(); f(k); return new THREE.Group().add(...k.build()); };
  return {
    bar: make((k) => { barbell(k); }),
    grip: make((k) => { k.put(paint('#2a2b2e', 0.6), new THREE.CylinderGeometry(0.015, 0.015, 0.5, 14), [0, 0, 0], [0, 0, Math.PI / 2]); }),
    kettle: make((k) => { kettlebell(k, '#c4703f', 0, -0.255, 0); }),
    guitar: make((k) => { guitarBody(k); }),
    handle: make((k) => { k.put(paint('#2a2b2e', 0.6), new THREE.CylinderGeometry(0.015, 0.015, 0.62, 14), [0, 0, 0], [0, 0, Math.PI / 2]); k.rod(paint('#c3c8ca', 0.3, 0.9), 0.004, 3, [0, 0.02, 0]); }),
    cloth: make((k) => { const g = new THREE.PlaneGeometry(1, 0.42, 16, 8), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setZ(i, 0.02 * Math.sin(p.getX(i) * 19) + 0.012 * Math.sin(p.getY(i) * 17 + p.getX(i) * 6)); g.computeVertexNormals(); const m = fabric('#efe8db'); m.side = THREE.DoubleSide; k.put(m, g, [0, -0.19, 0]); }),
  };
}
/** What a right hand holds, with the grip at the origin and forward along +z. */
export type Tool = 'knife' | 'spatula' | 'cup' | 'spoon' | 'toothbrush' | 'brush' | 'can' | 'iron' | 'pen' | 'book' | 'dumbbell' | 'glove';
export function handTools(): Record<Tool, THREE.Group> {
  const steel = paint('#cfd3d6', 0.22, 0.95), wood = paint('#6b4630', 0.6), clay = paint('#e9e0cf', 0.35), tea = paint('#8a5227', 0.25);
  const make = (f: (k: Kit) => void) => { const k = new Kit(); f(k); return new THREE.Group().add(...k.build()); };
  return {
    knife: make((k) => { k.box(wood, 0.02, 0.026, 0.11, [0, -0.013, -0.01], 0.006); k.box(steel, 0.003, 0.042, 0.17, [0, -0.032, 0.13], 0.001); }),
    spatula: make((k) => { k.put(wood, new THREE.CylinderGeometry(0.007, 0.008, 0.26, 10), [0, -0.05, 0.08], [2.2, 0, 0]); k.put(wood, new THREE.BoxGeometry(0.055, 0.075, 0.008), [0, -0.135, 0.2], [0.7, 0, 0]); }),
    cup: make((k) => { k.turned(clay, [[0, -0.045], [0.026, -0.045], [0.037, -0.03], [0.04, 0.045], [0.037, 0.045], [0.034, 0.03], [0, 0.03]], [0.02, 0, 0.035], 28); k.put(tea, new THREE.CircleGeometry(0.034, 24), [0.02, 0.031, 0.035], [-Math.PI / 2, 0, 0]); k.put(clay, new THREE.TorusGeometry(0.02, 0.006, 8, 18), [-0.024, 0, 0.035]); }),
    toothbrush: make((k) => { k.put(paint('#c4455a', 0.4), new THREE.CylinderGeometry(0.004, 0.006, 0.16, 8), [0.06, 0, 0.01], [0, 0, -Math.PI / 2]); k.put(paint('#fbfaf6', 0.8), new THREE.BoxGeometry(0.026, 0.012, 0.01), [0.128, 0, 0.0]); }),
    brush: make((k) => { k.put(wood, new THREE.CylinderGeometry(0.004, 0.006, 0.22, 8), [0, 0, 0.08], [Math.PI / 2, 0, 0]); k.put(steel, new THREE.CylinderGeometry(0.006, 0.005, 0.03, 8), [0, 0, 0.2], [Math.PI / 2, 0, 0]); k.put(paint('#c4703f', 0.8), new THREE.ConeGeometry(0.008, 0.035, 10), [0, 0, 0.23], [Math.PI / 2, 0, 0]); }),
    can: make((k) => { const tin = paint('#7d8f86', 0.3, 0.4); k.put(tin, new THREE.CylinderGeometry(0.075, 0.085, 0.16, 28), [0, -0.12, 0.08], [0.25, 0, 0]); k.put(tin, new THREE.CylinderGeometry(0.009, 0.013, 0.26, 10), [0, -0.12, 0.25], [1.35, 0, 0]); k.put(tin, new THREE.SphereGeometry(0.026, 14, 8, 0, 6.3, 0, 1.6), [0, -0.147, 0.375], [2.2, 0, 0]); k.put(tin, new THREE.TorusGeometry(0.06, 0.007, 8, 20, Math.PI), [0, -0.04, 0.06], [0, Math.PI / 2, 0]); }),
    iron: make((k) => { k.box(paint('#c4455a', 0.35), 0.1, 0.05, 0.2, [0, -0.085, 0.04], 0.025); k.box(steel, 0.11, 0.012, 0.23, [0, -0.1, 0.045], 0.005); k.put(paint('#2a2b2e', 0.45, 0.3), new THREE.TorusGeometry(0.05, 0.012, 8, 18, Math.PI), [0, -0.04, 0.03], [0, Math.PI / 2, 0]); }),
    pen: make((k) => { k.put(paint('#34507a', 0.5), new THREE.CylinderGeometry(0.008, 0.008, 0.12, 12), [0, 0, 0.05], [Math.PI / 2, 0, 0]); }),
    book: make((k) => { // open, resting on both palms
      for (const s of [-1, 1]) { k.put(paint('#7d2f45', 0.8), new THREE.BoxGeometry(0.15, 0.006, 0.21), [s * 0.074, 0, 0], [0, 0, s * 0.16]); k.put(paint('#fbf6ea', 0.95), new THREE.BoxGeometry(0.138, 0.014, 0.196), [s * 0.071, 0.01, 0], [0, 0, s * 0.16]); for (let i = 0; i < 11; i++) k.put(paint('#8c857c', 1), new THREE.BoxGeometry(0.1 - (i % 4) * 0.012, 0.0006, 0.003), [s * 0.071, 0.0177, -0.078 + i * 0.0155], [0, 0, s * 0.16]); }
    }),
    dumbbell: make((k) => { dumbbell(k, 0, 0, 0.02); }),
    glove: make((k) => { const red = paint('#b3262e', 0.35); k.put(red, new THREE.SphereGeometry(0.082, 22, 16).scale(0.86, 0.92, 1.12), [0, 0, 0.015]); k.put(red, new THREE.SphereGeometry(0.036, 14, 10).scale(0.9, 0.9, 1.4), [0, 0.05, 0.0]); k.put(red, new THREE.CylinderGeometry(0.05, 0.056, 0.1, 22), [0, 0, -0.085], [Math.PI / 2, 0, 0]); k.put(paint('#f6efe0', 0.6), new THREE.CylinderGeometry(0.0575, 0.0575, 0.03, 22), [0, 0, -0.115], [Math.PI / 2, 0, 0]); }),
    spoon: make((k) => { k.put(steel, new THREE.CylinderGeometry(0.003, 0.004, 0.13, 8), [0.04, 0, 0.03], [0, 0, -Math.PI / 2]); k.put(steel, new THREE.SphereGeometry(0.02, 16, 10).scale(1.3, 0.35, 0.95), [0.115, 0, 0.03]); }),
  };
}
