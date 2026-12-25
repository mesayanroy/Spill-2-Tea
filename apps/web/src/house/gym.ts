import type { ModelKind } from '@s2t/shared';
import * as THREE from 'three';
import type { Kit, Make } from './kit';
import { M, fabric, glow, paint } from './materials';

const steel = () => paint('#c3c8ca', 0.25, 0.9), frame = () => paint('#2d3033', 0.45, 0.4), rubber = () => paint('#232426', 0.85), pad = () => fabric('#7d2f45');
/** A plate stands on its edge, with its axis along x. */
const plate = (k: Kit, r: number, x: number, y: number, z: number, t = 0.045) => { k.put(rubber(), new THREE.CylinderGeometry(r, r, t, 36), [x, y, z], [0, 0, Math.PI / 2]); k.put(paint('#c4703f', 0.5), new THREE.TorusGeometry(r * 0.62, 0.008, 8, 36), [x + Math.sign(x) * (t / 2), y, z], [0, Math.PI / 2, 0]); };
/** A bar with its plates, centred on the origin along x. */
export const barbell = (k: Kit, y = 0, z = 0) => { k.put(steel(), new THREE.CylinderGeometry(0.014, 0.014, 2.04, 14), [0, y, z], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) { k.put(steel(), new THREE.CylinderGeometry(0.03, 0.03, 0.02, 18), [s * 0.8, y, z], [0, 0, Math.PI / 2]); plate(k, 0.22, s * 0.835, y, z); plate(k, 0.22, s * 0.885, y, z); plate(k, 0.15, s * 0.935, y, z); } };
export const dumbbell = (k: Kit, x = 0, y = 0, z = 0, r = 0.05) => { k.put(steel(), new THREE.CylinderGeometry(0.014, 0.014, 0.2, 12), [x, y, z], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) k.put(rubber(), new THREE.CylinderGeometry(r, r, 0.07, 6), [x + s * 0.09, y, z], [0, 0, Math.PI / 2]); };
const stack = (k: Kit, x: number, z: number, h: number) => { for (let i = 0; i < 12; i++) k.box(rubber(), 0.26, 0.05, 0.12, [x, 0.1 + i * 0.056, z], 0.005); for (const s of [-1, 1]) k.rod(steel(), 0.009, h - 0.1, [x + s * 0.08, 0.05, z]); };

export const GYM = {
  treadmill(k, _o, w, h, d) {
    for (const x of [-w / 4, w / 4]) {
      k.box(frame(), 0.78, 0.13, d, [x, 0.01, 0], 0.03); k.box(rubber(), 0.52, 0.012, d - 0.12, [x, 0.14, -0.04], 0.004);
      for (const s of [-1, 1]) { k.box(paint('#8b8f91', 0.4), 0.09, 0.02, d - 0.1, [x + s * 0.32, 0.14, 0], 0.006); k.rod(frame(), 0.024, h - 0.2, [x + s * 0.34, 0.14, d / 2 - 0.2], 0.022, [0.08, 0, 0]); k.rod(frame(), 0.018, 0.5, [x + s * 0.34, h - 0.52, d / 2 - 0.36], 0.018, [Math.PI / 2, 0, 0]); }
      k.box(frame(), 0.74, 0.2, 0.06, [x, h - 0.22, d / 2 - 0.12], 0.02, [-0.5, 0, 0]); k.box(glow('#7fd0c0', 0.5), 0.3, 0.1, 0.012, [x, h - 0.15, d / 2 - 0.15], 0.004, [-0.5, 0, 0]);
    }
  },
  dumbbells(k, _o, w, h, d) {
    for (const x of [-1, 1]) k.box(frame(), 0.05, h, d - 0.08, [x * (w / 2 - 0.03), 0, 0], 0.01);
    for (let r = 0; r < 3; r++) { const y = 0.16 + r * 0.3; k.box(frame(), w - 0.08, 0.03, 0.26, [0, y, 0.05 - r * 0.06], 0.005, [0.25, 0, 0]); for (let i = 0; i < 6; i++) dumbbell(k, -w / 2 + 0.24 + i * ((w - 0.44) / 5), y + 0.09, 0.05 - r * 0.06, 0.062 - r * 0.009); }
  },
  squat_rack(k, _o, w, h, d) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(frame(), 0.07, h, 0.07, [x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05)], 0.008);
    for (const z of [-1, 1]) k.box(frame(), w, 0.07, 0.07, [0, h - 0.07, z * (d / 2 - 0.05)], 0.01); for (const x of [-1, 1]) for (const y of [0, h - 0.07]) k.box(frame(), 0.07, 0.07, d, [x * (w / 2 - 0.05), y, 0], 0.01);
    for (const x of [-1, 1]) { k.box(paint('#c4703f', 0.5), 0.06, 0.04, 0.12, [x * (w / 2 - 0.05), 1.2, d / 2 + 0.02], 0.008); plate(k, 0.2, x * (w / 2 + 0.03), 0.5, -d / 2 + 0.05); }
    k.box(rubber(), w - 0.16, 0.02, d + 0.3, [0, 0, 0], 0.004);
  },
  bench_press(k, _o, w, _h, d) {
    k.box(pad(), 0.3, 0.09, 1.25, [0, 0.38, -0.12], 0.035); for (const z of [-0.6, 0.36]) { k.box(frame(), 0.05, 0.37, 0.05, [0, 0.02, z], 0.006); k.box(frame(), 0.5, 0.04, 0.05, [0, 0, z], 0.006); }
    for (const x of [-1, 1]) { k.box(frame(), 0.06, 1.02, 0.06, [x * (w / 2 - 0.12), 0, -d / 2 + 0.18], 0.008); k.box(frame(), 0.06, 0.04, 0.5, [x * (w / 2 - 0.12), 0, -d / 2 + 0.25], 0.008); k.box(paint('#c4703f', 0.5), 0.06, 0.04, 0.12, [x * (w / 2 - 0.12), 0.98, -d / 2 + 0.22], 0.008); }
  },
  leg_press(k, _o, w, h, d) {
    k.box(frame(), 0.1, 0.08, d, [0, 0, 0], 0.01); k.box(pad(), 0.44, 0.1, 0.46, [0, 0.36, -0.3], 0.04); k.box(pad(), 0.44, 0.66, 0.1, [0, 0.44, -0.58], 0.04, [-0.32, 0, 0]);
    k.box(frame(), 0.08, 0.34, 0.08, [0, 0.04, -0.3], 0.008); for (const s of [-1, 1]) { k.rod(steel(), 0.013, 0.2, [s * 0.28, 0.42, -0.24]); k.box(frame(), 0.05, 0.05, 0.9, [s * 0.18, 0.06, 0.42], 0.006); }
    stack(k, w / 2 - 0.15, -d / 2 + 0.12, h); k.box(frame(), 0.34, 0.06, 0.16, [w / 2 - 0.15, h - 0.06, -d / 2 + 0.12], 0.01);
  },
  chest_press(k, _o, w, h, d) {
    k.box(frame(), 0.1, 0.08, d, [0, 0, 0], 0.01); k.box(pad(), 0.42, 0.09, 0.42, [0, 0.38, -0.05], 0.04); k.box(pad(), 0.36, 0.72, 0.09, [0, 0.5, -0.3], 0.04, [-0.1, 0, 0]); k.box(frame(), 0.08, 0.36, 0.08, [0, 0.04, -0.05], 0.008); k.box(frame(), 0.09, h, 0.09, [0, 0, -0.44], 0.01);
    for (const s of [-1, 1]) { k.box(frame(), 0.05, 0.05, 0.62, [s * 0.4, h - 0.2, -0.2], 0.008); k.rod(frame(), 0.02, 0.52, [s * 0.4, h - 0.7, 0.08]); k.box(frame(), 0.42, 0.05, 0.05, [s * 0.2, h - 0.2, -0.44], 0.008); }
    stack(k, w / 2 - 0.15, -d / 2 + 0.1, h);
  },
  cable(k, _o, w, h, d) {
    for (const x of [-1, 1]) k.box(frame(), 0.07, h, 0.07, [x * (w / 2 - 0.05), 0, -d / 2 + 0.06], 0.008); k.box(frame(), w, 0.08, 0.1, [0, h - 0.08, -d / 2 + 0.06], 0.01); k.box(frame(), 0.07, 0.07, 0.5, [0, h - 0.08, -d / 2 + 0.28], 0.01); k.box(frame(), w, 0.06, 0.4, [0, 0, -d / 2 + 0.2], 0.01);
    stack(k, 0, -d / 2 + 0.08, h); k.put(steel(), new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), [0, h - 0.13, d / 2 - 0.16], [0, 0, Math.PI / 2]);
    k.box(M.oak, 0.3, 0.03, 0.03, [0, 0.2, -d / 2 + 0.4], 0.006);
  },
} satisfies Partial<Record<ModelKind, Make>>;
