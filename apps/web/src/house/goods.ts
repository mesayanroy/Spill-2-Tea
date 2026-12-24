import type { Item, Shape } from '@s2t/shared';
import * as THREE from 'three';
import { Kit, type Mat } from './kit';
import { M, fabric, glow, paint } from './materials';
import { furnish } from './models';

const dice = (n: number) => { let s = n * 7919 + 13; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; };
type Build = (k: Kit, c: string, w: number, h: number, d: number, seed: number, id: string) => void;
const leaf = () => paint('#4f7a45', 0.75);
/** A shape borrowed from the furniture, in the colour of the thing bought. */
const like = (kind: 'sofa' | 'armchair' | 'lamp' | 'plant' | 'rug' | 'tv' | 'picture'): Build => (k, colour, w, h, d, seed) => {
  furnish(k, { id: `goods_${kind}`, name: '', room: 'inventory', model: { kind, size: [w, h, d], colour, wood: 'walnut' }, at: [0, 0, 0], yaw: 0, anchors: [], verbs: [] }); void seed;
};

const BUILD: Record<Shape, Build> = {
  bouquet(k, c, _w, _h, _d, seed) {
    const r = dice(seed), petal = paint(c, 0.7);
    k.put(paint('#d9c7a3', 0.9), new THREE.ConeGeometry(0.075, 0.2, 18, 1, true).rotateX(Math.PI), [0, 0.1, 0]);
    for (let i = 0; i < 13; i++) {
      const a = r() * 6.28, q = 0.075 * Math.sqrt(r()), x = Math.cos(a) * q * 1.3, z = Math.sin(a) * q * 1.3, y = 0.23 + 0.05 * (1 - q / 0.075) + r() * 0.03;
      k.rod(leaf(), 0.0025, y - 0.12, [x * 0.7, 0.12, z * 0.7], 0.002, undefined, 5);
      for (let j = 0; j < 6; j++) k.put(petal, new THREE.SphereGeometry(0.014, 7, 5).scale(1, 0.55, 1), [x + Math.cos(j * 1.05) * 0.014, y, z + Math.sin(j * 1.05) * 0.014]);
      k.put(paint('#e8c15a', 0.8), new THREE.SphereGeometry(0.009, 8, 6), [x, y + 0.006, z]);
      if (i % 2) k.put(leaf(), new THREE.SphereGeometry(0.028, 7, 5).scale(0.45, 0.12, 1), [x * 1.5, 0.2, z * 1.5], [0.5, a, 0]);
    }
    k.rod(fabric('#c4455a'), 0.03, 0.014, [0, 0.055, 0]);
  },
  tin(k, c) { k.rod(paint(c, 0.35, 0.25), 0.05, 0.12, [0, 0, 0], 0.05, undefined, 30); k.rod(paint('#d8b45a', 0.3, 0.6), 0.052, 0.022, [0, 0.12, 0], 0.052, undefined, 30); k.rod(paint('#f3e8d2', 0.8), 0.0505, 0.05, [0, 0.035, 0], 0.0505, undefined, 30); },
  box(k, c) { k.box(paint(c, 0.6), 0.2, 0.045, 0.14, [0, 0, 0], 0.005); k.box(paint('#f3e8d2', 0.7), 0.202, 0.012, 0.142, [0, 0.036, 0], 0.004); k.box(paint('#c79a4b', 0.35, 0.5), 0.014, 0.05, 0.144, [0.04, 0, 0], 0.002); },
  mug(k, c) { for (const [x, q] of [[-0.05, c], [0.055, '#c8714d']] as const) { k.turned(paint(q, 0.35), [[0, 0], [0.032, 0], [0.038, 0.01], [0.038, 0.085], [0.034, 0.085], [0.033, 0.012], [0, 0.01]], [x, 0, 0], 28); k.put(paint(q, 0.35), new THREE.TorusGeometry(0.022, 0.006, 8, 18), [x + Math.sign(x) * 0.042, 0.045, 0]); } },
  pan(k, c) { k.turned(paint(c, 0.25, 0.85), [[0, 0], [0.1, 0], [0.115, 0.055], [0.111, 0.055], [0.096, 0.006], [0, 0.006]], [0, 0, 0], 36); k.rod(M.walnut, 0.01, 0.17, [0, -0.025, 0.195], 0.012, [Math.PI / 2 - 0.12, 0, 0]); },
  folded(k, c) { const m = fabric(c); for (let i = 0; i < 3; i++) k.box(m, 0.26 - i * 0.006, 0.02, 0.2 - i * 0.004, [0, i * 0.019, 0], 0.009); k.box(m, 0.09, 0.01, 0.05, [0, 0.056, 0.06], 0.004); },
  shoes(k, c) { for (const x of [-0.055, 0.055]) { k.box(paint('#e6ddcc', 0.8), 0.085, 0.018, 0.25, [x, 0, 0], 0.008); k.put(paint(c, 0.55), new THREE.SphereGeometry(0.042, 14, 10).scale(1, 0.85, 1.7), [x, 0.04, 0.05]); k.box(paint(c, 0.55), 0.075, 0.08, 0.12, [x, 0.012, -0.055], 0.03); } },
  jewel(k, c) { const v = fabric('#4d3a63'); k.box(v, 0.1, 0.03, 0.08, [0, 0, 0], 0.008); k.box(v, 0.1, 0.012, 0.08, [0, 0.05, -0.045], 0.005, [-1.15, 0, 0]); k.box(fabric('#efe8db'), 0.084, 0.006, 0.064, [0, 0.028, 0], 0.003); k.put(paint(c, 0.18, 0.9), new THREE.TorusGeometry(0.018, 0.0028, 10, 32), [0, 0.04, 0], [Math.PI / 2 - 0.5, 0, 0]); k.put(paint('#f7f3ea', 0.1), new THREE.SphereGeometry(0.005, 12, 8), [0, 0.05, -0.014]); },
  watch(k, c) { k.box(M.walnut, 0.12, 0.05, 0.1, [0, 0, 0], 0.006); k.put(fabric('#efe8db'), new THREE.CylinderGeometry(0.03, 0.03, 0.09, 20), [0, 0.065, 0], [0, 0, Math.PI / 2]); k.put(paint('#4a3426', 0.6), new THREE.TorusGeometry(0.034, 0.008, 8, 28).scale(1, 1, 1.6), [0, 0.065, 0], [0, Math.PI / 2, 0]); k.put(paint(c, 0.25, 0.7), new THREE.CylinderGeometry(0.021, 0.021, 0.008, 30), [0, 0.101, 0]); k.put(paint('#f7f1e4', 0.4), new THREE.CylinderGeometry(0.017, 0.017, 0.001, 30), [0, 0.106, 0]); },
  table_lamp(k, c) { k.rod(M.brass, 0.05, 0.012, [0, 0, 0]); k.rod(M.brass, 0.006, 0.16, [0, 0.01, 0]); k.put(glow(c, 0.9), new THREE.SphereGeometry(0.09, 24, 16).scale(1, 0.85, 1), [0, 0.21, 0]); },
  cushion(k, c, w, h) { k.put(fabric(c), new THREE.SphereGeometry(w / 2, 28, 14).scale(1, h / w, 1), [0, h / 2, 0]); k.put(fabric('#e2c88f'), new THREE.SphereGeometry(0.02, 10, 8), [0, h - 0.006, 0]); },
  armchair: like('armchair'), sofa: like('sofa'), floor_lamp: like('lamp'), plant: like('plant'), rug: like('rug'), tv: like('tv'),
  frame(k, c, w, h, d, seed, id) { // built around its own middle, because it hangs
    const r = dice(seed), z = d / 2, iw = w - 0.16, ih = h - 0.16, ink = ['#e2c88f', '#34507a', '#f2e4d0', '#7d2f45', '#5e7a5a', '#c4703f'];
    k.box(seed % 2 ? M.oak : M.walnut, w, h, d - 0.01, [0, -h / 2, 0], 0.006); k.box(paint('#f6efe0', 0.95), w - 0.05, h - 0.05, 0.004, [0, 0.025 - h / 2, z - 0.004], 0.001); k.put(paint(c, 0.9), new THREE.PlaneGeometry(iw, ih), [0, 0, z + 0.001]);
    const kind = ['sea_print', 'mountain_print', 'painting_1', 'painting_4'].includes(id) ? 0 : ['city_night', 'painting_2', 'painting_5'].includes(id) ? 1 : 2;
    if (kind === 0) for (let i = 0; i < 4; i++) { const s = new THREE.Shape(), a = r() * 6, t = ih * (0.55 - i * 0.14); s.moveTo(-iw / 2, 0); for (let j = 0; j <= 20; j++) s.lineTo(-iw / 2 + (iw * j) / 20, t + Math.sin(a + j * 0.45) * ih * 0.05); s.lineTo(iw / 2, 0); k.put(paint(ink[(i + seed) % 6]!, 0.9), new THREE.ShapeGeometry(s), [0, -ih / 2, z + 0.0018 + i * 0.0006]); }
    else if (kind === 1) for (let i = 0; i < 16; i++) { const bw = iw * (0.05 + r() * 0.07), bh = ih * (0.2 + r() * 0.5), x = (r() - 0.5) * (iw - bw); k.put(paint(ink[i % 2 ? 1 : 3]!, 0.9), new THREE.PlaneGeometry(bw, bh), [x, -ih / 2 + bh / 2, z + 0.0018 + i * 0.0001]); if (i % 3 === 0) k.put(paint('#f2c14e', 0.6), new THREE.PlaneGeometry(bw * 0.25, bw * 0.3), [x, -ih / 2 + bh * 0.7, z + 0.004]); }
    else for (let i = 0; i < 7; i++) k.put(paint(ink[(i * 2 + seed) % 6]!, 0.9), i % 2 ? new THREE.CircleGeometry(ih * (0.06 + r() * 0.14), 30) : new THREE.PlaneGeometry(iw * (0.1 + r() * 0.2), ih * (0.08 + r() * 0.25)), [(r() - 0.5) * iw * 0.6, (r() - 0.5) * ih * 0.55, z + 0.002 + i * 0.0005], [0, 0, i % 2 ? 0 : r()]);
  },
  clock(k, c, w) { const r = w / 2; k.put(M.walnut, new THREE.CylinderGeometry(r, r, 0.04, 44), [0, 0, 0], [Math.PI / 2, 0, 0]); k.put(paint(c, 0.6), new THREE.CylinderGeometry(r - 0.02, r - 0.02, 0.004, 44), [0, 0, 0.021], [Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; k.box(paint('#2b2d31', 0.5), 0.006, i % 3 ? 0.014 : 0.026, 0.002, [Math.sin(a) * (r - 0.045), Math.cos(a) * (r - 0.045) - 0.01, 0.0235], 0.0005, [0, 0, -a]); } k.box(M.iron, 0.008, r * 0.5, 0.002, [-0.03, 0, 0.026], 0.0005, [0, 0, 0.9]); k.box(M.iron, 0.005, r * 0.72, 0.002, [0.04, -0.01, 0.027], 0.0005, [0, 0, -0.6]); },
  speaker(k, c) { k.box(paint(c, 0.7), 0.15, 0.23, 0.14, [0, 0, 0], 0.012); k.put(fabric('#8a8578'), new THREE.CylinderGeometry(0.05, 0.05, 0.006, 30), [0, 0.085, 0.071], [Math.PI / 2, 0, 0]); k.put(M.brass, new THREE.TorusGeometry(0.051, 0.0025, 8, 36), [0, 0.085, 0.073]); k.put(fabric('#8a8578'), new THREE.CylinderGeometry(0.024, 0.024, 0.006, 24), [0, 0.178, 0.071], [Math.PI / 2, 0, 0]); },
  camera(k, c) { k.box(paint(c, 0.7), 0.14, 0.08, 0.045, [0, 0, 0], 0.01); k.box(paint('#c9ccce', 0.3, 0.8), 0.136, 0.022, 0.044, [0, 0.075, 0], 0.006); k.put(M.iron, new THREE.CylinderGeometry(0.028, 0.03, 0.045, 28), [0, 0.042, 0.04], [Math.PI / 2, 0, 0]); k.put(paint('#1f3340', 0.05), new THREE.CylinderGeometry(0.021, 0.021, 0.002, 28), [0, 0.042, 0.064], [Math.PI / 2, 0, 0]); k.rod(M.brass, 0.007, 0.01, [0.045, 0.097, 0]); },
  plush(k, c, w, h) {
    const m = fabric(c), light = fabric('#efe0bd'), s = h; if (h < 0.5) { k.put(m, new THREE.SphereGeometry(0.05, 18, 12).scale(1.5, 0.8, 0.9), [0, 0.04, 0]); k.put(m, new THREE.SphereGeometry(0.034, 14, 10), [0.075, 0.055, 0]); for (const z of [-1, 1]) k.put(light, new THREE.SphereGeometry(0.014, 10, 8).scale(0.5, 1, 1), [0.07, 0.088, z * 0.02]); k.put(m, new THREE.TorusGeometry(0.05, 0.004, 6, 16, 2.4), [-0.09, 0.05, 0], [Math.PI / 2, 0, 1]); return; }
    k.put(m, new THREE.SphereGeometry(0.3 * s, 26, 18).scale(1, 1.05, 0.9), [0, 0.3 * s, 0]); k.put(light, new THREE.SphereGeometry(0.22 * s, 24, 16).scale(0.9, 1, 0.5), [0, 0.29 * s, 0.17 * s]); k.put(m, new THREE.SphereGeometry(0.2 * s, 26, 18), [0, 0.74 * s, 0.03 * s]); k.put(light, new THREE.SphereGeometry(0.085 * s, 18, 12).scale(1.1, 0.8, 0.9), [0, 0.7 * s, 0.2 * s]); k.put(paint('#2a2320', 0.3), new THREE.SphereGeometry(0.024 * s, 12, 8).scale(1.3, 0.9, 1), [0, 0.725 * s, 0.275 * s]);
    for (const x of [-1, 1]) { k.put(m, new THREE.SphereGeometry(0.07 * s, 16, 12).scale(1, 1, 0.6), [x * 0.15 * s, 0.9 * s, 0]); k.put(paint('#2a2320', 0.15), new THREE.SphereGeometry(0.016 * s, 12, 8), [x * 0.07 * s, 0.78 * s, 0.205 * s]); k.put(m, new THREE.SphereGeometry(0.1 * s, 16, 12).scale(1, 0.9, 2), [x * 0.2 * s, 0.1 * s, 0.24 * s], [0, x * 0.3, 0]); k.put(m, new THREE.SphereGeometry(0.08 * s, 16, 12).scale(1, 2.1, 1), [x * 0.29 * s, 0.42 * s, 0.09 * s], [0.4, 0, x * 0.5]); } void w;
  },
  ball(k, c) { k.put(paint(c, 0.6), new THREE.SphereGeometry(0.045, 24, 16), [0, 0.045, 0]); },
  teapot(k, c) { const m = paint(c, 0.4); k.turned(m, [[0, 0], [0.05, 0], [0.075, 0.04], [0.07, 0.085], [0.035, 0.105], [0.03, 0.112], [0.01, 0.118], [0.012, 0.135], [0, 0.138]], [0, 0, 0], 30); k.put(m, new THREE.CylinderGeometry(0.008, 0.014, 0.08, 12), [0.09, 0.07, 0], [0, 0, -0.8]); k.put(m, new THREE.TorusGeometry(0.032, 0.007, 8, 18, Math.PI * 1.2), [-0.075, 0.06, 0], [0, 0, 1.3]); },
  candle(k, c) { for (const [x, h] of [[-0.045, 0.11], [0.01, 0.15], [0.06, 0.08]] as const) { k.rod(paint(c, 0.6), 0.02, h, [x, 0, 0]); k.rod(M.iron, 0.0012, 0.012, [x, h, 0]); } },
  books(k, c, _w, _h, _d, seed) { const r = dice(seed); for (let i = 0, y = 0; i < 4; i++) { const t = 0.022 + r() * 0.018; k.box(paint([c, '#34507a', '#e2c88f', '#5e7a5a'][i]!, 0.8), 0.2 - i * 0.01, t, 0.14, [r() * 0.012, y, 0], 0.003, [0, (r() - 0.5) * 0.3, 0]); y += t; } },
  vase(k, c) { k.turned(paint(c, 0.6), [[0, 0], [0.04, 0], [0.07, 0.06], [0.06, 0.13], [0.026, 0.18], [0.034, 0.21], [0.028, 0.21], [0.02, 0.18], [0, 0.1]], [0, 0, 0], 30); for (const [a, h] of [[0.3, 0.3], [1.9, 0.26], [4, 0.34]] as const) { k.rod(paint('#8a7a4d', 0.9), 0.002, h, [Math.cos(a) * 0.01, 0.15, Math.sin(a) * 0.01], 0.001, [Math.sin(a) * 0.2, 0, Math.cos(a) * -0.2], 5); k.put(paint('#e2d6c2', 0.95), new THREE.SphereGeometry(0.016, 8, 6).scale(1, 2, 1), [Math.cos(a) * 0.05, 0.13 + h, Math.sin(a) * 0.05]); } },
  guitar(k, c, w, h) { const m = paint(c, 0.35), t: [number, number, number] = [-0.16, 0, 0]; for (const [y, r] of [[0.2, 0.19], [0.44, 0.145]] as const) k.put(m, new THREE.CylinderGeometry(r, r, 0.09, 36), [0, y, -0.02 * y], [Math.PI / 2 + t[0], 0, 0]); k.put(paint('#2a2320', 0.6), new THREE.CylinderGeometry(0.05, 0.05, 0.004, 28), [0, 0.37, 0.042 - 0.03], [Math.PI / 2 + t[0], 0, 0]); k.box(M.walnut, 0.05, h - 0.5, 0.022, [0, 0.52, -0.045], 0.006, t); k.box(M.walnut, 0.075, 0.14, 0.018, [0, h - 0.06, -0.12], 0.008, t); for (const x of [-1, 1]) k.put(M.iron, new THREE.CylinderGeometry(0.009, 0.009, 0.5, 8), [x * 0.12, 0.2, -0.14], [0.45, 0, x * 0.1]); void w; },
  side_table(k, c, w, h) { k.rod(M.walnut, w / 2, 0.025, [0, h - 0.025, 0], w / 2, undefined, 40); for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283; k.rod(M.walnut, 0.012, h - 0.02, [Math.sin(a) * w * 0.33, 0, Math.cos(a) * w * 0.33], 0.016, [Math.cos(a) * -0.14, 0, Math.sin(a) * 0.14]); } void c; },
  gramophone(k, c) { k.box(paint(c, 0.4), 0.3, 0.09, 0.26, [0, 0, 0], 0.01); k.rod(paint('#17181a', 0.2), 0.105, 0.006, [-0.02, 0.092, 0.01], 0.105, undefined, 40); k.rod(paint('#c4455a', 0.6), 0.03, 0.007, [-0.02, 0.092, 0.01], 0.03, undefined, 24); k.rod(M.brass, 0.008, 0.05, [0.115, 0.09, -0.08]); k.box(M.brass, 0.006, 0.006, 0.15, [0.09, 0.115, -0.015], 0.002, [0, -0.4, 0]); },
  bag(k, c) { k.put(fabric(c), new THREE.SphereGeometry(0.085, 18, 14).scale(1, 1.15, 0.75), [0, 0.09, 0]); k.rod(fabric(c), 0.03, 0.04, [0, 0.165, 0], 0.05); k.put(paint('#b08d57', 0.9), new THREE.TorusGeometry(0.031, 0.004, 6, 20), [0, 0.172, 0], [Math.PI / 2, 0, 0]); },
  bottle(k, c) { k.turned(paint(c, 0.12), [[0, 0], [0.034, 0], [0.036, 0.02], [0.036, 0.15], [0.013, 0.19], [0.013, 0.235], [0, 0.235]], [0, 0, 0], 26); k.rod(M.oak, 0.011, 0.025, [0, 0.235, 0]); k.rod(paint('#f3e8d2', 0.9), 0.0366, 0.07, [0, 0.05, 0], 0.0366, undefined, 26); },
  hat(k, c) { const m = fabric(c); k.rod(m, 0.17, 0.008, [0, 0, 0], 0.17, undefined, 40); k.put(m, new THREE.SphereGeometry(0.088, 24, 10, 0, 6.3, 0, 1.6).scale(1, 1.1, 1), [0, 0.006, 0]); k.rod(fabric('#c4455a'), 0.0895, 0.022, [0, 0.008, 0], 0.088, undefined, 30); },
  projector(k, c) { k.box(paint(c, 0.4), 0.26, 0.09, 0.22, [0, 0.012, 0], 0.02); k.put(paint('#23262a', 0.3), new THREE.CylinderGeometry(0.03, 0.03, 0.03, 26), [0.06, 0.06, 0.115], [Math.PI / 2, 0, 0]); k.put(paint('#5b7f98', 0.05), new THREE.CylinderGeometry(0.022, 0.022, 0.002, 26), [0.06, 0.06, 0.131], [Math.PI / 2, 0, 0]); for (let i = 0; i < 5; i++) k.box(paint('#8a8578', 0.8), 0.07, 0.004, 0.003, [-0.06, 0.035 + i * 0.011, 0.11], 0.001); },
  car(k, c, w, h, d) {
    const m = paint(c, 0.18, 0.25), glass = paint('#26343b', 0.06), dark: Mat = paint('#1c1c1e', 0.7), chrome = paint('#c9ccce', 0.25, 0.8), L = d / 2, wheel = 0.31, axle = d * 0.31;
    /** A side view, drawn nose to the right, made as wide as asked. */
    const slab = (mat: Mat, wide: number, bevel: number, draw: (q: THREE.Shape) => void) => { const q = new THREE.Shape(); draw(q); k.put(mat, new THREE.ExtrudeGeometry(q, { depth: wide - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 }).translate(0, 0, bevel - wide / 2).rotateY(-Math.PI / 2), [0, 0, 0]); };
    slab(m, w, 0.07, (q) => {
      q.moveTo(-L + 0.1, 0.3); q.lineTo(-axle - 0.37, 0.3); q.absarc(-axle, 0.3, 0.37, Math.PI, 0, true); q.lineTo(axle - 0.37, 0.3); q.absarc(axle, 0.3, 0.37, Math.PI, 0, true); q.lineTo(L - 0.1, 0.3);
      q.quadraticCurveTo(L - 0.04, 0.62, L - 0.22, 0.74); q.quadraticCurveTo(L - 0.8, 0.84, 0.72, 0.86); q.lineTo(-1.2, 0.86); q.quadraticCurveTo(-L + 0.12, 0.84, -L + 0.08, 0.6); q.closePath();
    });
    slab(glass, w - 0.3, 0.05, (q) => { q.moveTo(-1.18, 0.86); q.quadraticCurveTo(-1.08, h - 0.12, -0.78, h - 0.09); q.lineTo(0.12, h - 0.09); q.quadraticCurveTo(0.4, h - 0.12, 0.74, 0.86); q.closePath(); });
    slab(m, w - 0.24, 0.03, (q) => { q.moveTo(-1.02, h - 0.17); q.quadraticCurveTo(-0.5, h, 0.3, h - 0.17); q.quadraticCurveTo(-0.4, h - 0.1, -1.02, h - 0.17); });
    for (const x of [-1, 1]) {
      const px = x * (w / 2 - 0.145);
      k.box(m, 0.03, 0.5, 0.07, [px, 0.85, -0.3], 0.01); k.box(m, 0.03, 0.6, 0.06, [px, 0.8, 0.52], 0.01, [-0.62, 0, 0]); k.box(m, 0.03, 0.47, 0.16, [px, 0.82, -1.06], 0.01, [0.2, 0, 0]);
      for (const z of [-1, 1]) { k.put(dark, new THREE.CylinderGeometry(wheel, wheel, 0.2, 36), [x * (w / 2 - 0.11), wheel, z * axle], [0, 0, Math.PI / 2]); k.put(chrome, new THREE.CylinderGeometry(0.18, 0.18, 0.206, 28), [x * (w / 2 - 0.11), wheel, z * axle], [0, 0, Math.PI / 2]); k.put(m, new THREE.SphereGeometry(0.06, 16, 10).scale(0.3, 1, 1), [x * (w / 2 - 0.008), wheel, z * axle]); }
      k.put(chrome, new THREE.CylinderGeometry(0.115, 0.115, 0.05, 28), [x * (w / 2 - 0.3), 0.6, L - 0.09], [Math.PI / 2, 0, 0]); k.put(paint('#fbf6ea', 0.08), new THREE.SphereGeometry(0.1, 22, 14).scale(1, 1, 0.45), [x * (w / 2 - 0.3), 0.6, L - 0.065]);
      k.box(paint('#c4312f', 0.2), 0.12, 0.09, 0.03, [x * (w / 2 - 0.22), 0.55, -L + 0.05], 0.012); k.box(chrome, 0.02, 0.018, 0.16, [x * (w / 2 + 0.002), 0.74, -0.18], 0.006); k.box(m, 0.13, 0.09, 0.05, [x * (w / 2 + 0.02), 0.9, 0.52], 0.02);
    }
    for (const z of [-1, 1]) k.box(chrome, w - 0.12, 0.07, 0.07, [0, 0.32, z * (L - 0.02)], 0.03);
    k.box(paint('#efe8db', 0.5), 0.4, 0.09, 0.012, [0, 0.42, L - 0.03], 0.003); k.box(paint('#efe8db', 0.5), 0.4, 0.09, 0.012, [0, 0.45, -L + 0.045], 0.003);
  },
};
const made = new Map<string, THREE.Group>();
/** One of a thing from the shop. Wall things are built around their middle, all others stand on their base. */
export function goods(item: Item): THREE.Group {
  let g = made.get(item.id);
  if (!g) {
    const k = new Kit(), seed = [...item.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) % 9973, 7);
    BUILD[item.shape](k, item.colour, item.size[0], item.size[1], item.size[2], seed, item.id);
    made.set(item.id, (g = new THREE.Group().add(...k.build())));
  }
  return g.clone(); // shares shapes and materials
}
/** Big things are carried in a box. */
export function parcel(): THREE.Group {
  const k = new Kit(), card = paint('#b98f5f', 0.9);
  k.box(card, 0.44, 0.34, 0.34, [0, 0, 0], 0.004); k.box(paint('#d9c29a', 0.5), 0.445, 0.345, 0.05, [0, -0.002, 0], 0.002);
  return new THREE.Group().add(...k.build());
}
/** A folded note with a few lines on it. Stands upright for a fridge or a mirror, and lies flat on a table. */
export function noteCard(flat: boolean): THREE.Group {
  const k = new Kit(), t: [number, number, number] = flat ? [-Math.PI / 2, 0, 0.3] : [0, 0, 0.05], at = (y: number, z: number): [number, number, number] => (flat ? [0, z + 0.001, -y] : [0, y, z]);
  k.put(paint('#f7edcf', 0.95), new THREE.BoxGeometry(0.11, 0.09, 0.0015), at(0, 0), t);
  for (let i = 0; i < 4; i++) k.put(paint('#3b4a66', 0.9), new THREE.PlaneGeometry(0.075 - (i === 3 ? 0.03 : 0), 0.003), at(0.024 - i * 0.015, 0.0012), t);
  if (!flat) k.put(paint('#c4455a', 0.4), new THREE.CylinderGeometry(0.009, 0.009, 0.006, 16), [0, 0.034, 0.003], [Math.PI / 2, 0, 0]);
  return new THREE.Group().add(...k.build());
}
