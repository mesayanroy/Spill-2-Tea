import type { ModelKind } from '@s2t/shared';
import * as THREE from 'three';
import { cabinet, wood, type Make } from './kit';
import { M, fabric, lit, paint } from './materials';

const cloth = (w: number, h: number, sag = 0.02) => { // a piece of cloth over a rod, a little uneven
  const g = new THREE.BoxGeometry(w, h, 0.022, 10, 6, 1), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + Math.sin(p.getX(i) * 34) * sag * (0.5 - p.getY(i) / h));
  g.computeVertexNormals(); return g;
};
const metal = () => paint('#c9ccce', 0.3, 0.85);

/** The smaller things that make a room lived in. */
export const TRIMMINGS = {
  hooks(k, o, w, h) {
    k.box(wood(o), w, 0.09, 0.022, [0, h - 0.09, -0.06], 0.006);
    for (let i = 0; i < 5; i++) { const x = -w / 2 + (w / 5) * (i + 0.5); k.put(M.brass, new THREE.TorusGeometry(0.022, 0.005, 8, 16, Math.PI), [x, h - 0.06, -0.026], [0, Math.PI / 2, Math.PI]); }
    for (const [i, c] of [[0, '#d8b45a'], [2, '#34507a'], [3, '#a5573c']] as const) { const x = -w / 2 + (w / 5) * (i + 0.5); k.put(fabric(c), cloth(0.25, 0.62, 0.035), [x, h - 0.36, 0.015]); k.put(fabric(c), new THREE.SphereGeometry(0.1, 16, 10).scale(1.15, 0.5, 0.5), [x, h - 0.09, 0.01]); }
  },
  towel_rail(k, o, w, h) {
    for (const x of [-1, 1]) k.box(M.brass, 0.02, 0.02, 0.09, [x * (w / 2 - 0.02), h - 0.05, 0], 0.003);
    k.put(M.brass, new THREE.CylinderGeometry(0.008, 0.008, w, 12), [0, h - 0.04, 0.035], [0, 0, Math.PI / 2]);
    k.put(fabric(o.model.colour ?? '#5f7466'), cloth(w * 0.42, h - 0.1), [-w * 0.22, h / 2 - 0.01, 0.04]); k.put(fabric('#efe8db'), cloth(w * 0.32, h - 0.24), [w * 0.23, h / 2 + 0.06, 0.04]);
  },
  utensils(k, _o, w, h) {
    k.put(M.brass, new THREE.CylinderGeometry(0.007, 0.007, w, 12), [0, h - 0.02, 0.01], [0, 0, Math.PI / 2]);
    for (const x of [-1, 1]) k.box(M.brass, 0.02, 0.02, 0.05, [x * (w / 2 - 0.03), h - 0.03, -0.015], 0.002);
    for (let i = 0; i < 4; i++) { // spoons, a ladle and a turner
      const x = -w / 2 + 0.12 + i * 0.11, m = i % 2 ? metal() : M.oak, l = 0.2 + (i % 3) * 0.02; k.rod(m, 0.005, l, [x, h - 0.03 - l, 0.015], 0.006); k.put(m, i === 3 ? new THREE.BoxGeometry(0.055, 0.075, 0.004) : new THREE.SphereGeometry(0.03, 16, 10).scale(0.85, 1.15, 0.35), [x, h - 0.05 - l, 0.015]);
    }
    for (const [x, r] of [[w / 2 - 0.42, 0.09], [w / 2 - 0.16, 0.115]] as const) { k.rod(M.iron, 0.007, 0.16, [x, h - 0.19, 0.015]); k.turned(paint('#b8734a', 0.28, 0.85), [[0, 0], [r * 0.9, 0], [r, 0.045], [r - 0.004, 0.045], [r * 0.86, 0.006], [0, 0.006]].map(([a, b]) => [a!, b!] as const), [x, 0, 0], 30); }
  },
  cabinet(k, o, w, h, d) { cabinet(k, o, w, h, d, false); k.box(wood(o), w + 0.02, 0.03, d + 0.02, [0, h - 0.04, 0], 0.005); },
  drying_rack(k, _o, w, h, d) {
    for (const x of [-1, 1]) for (const s of [-1, 1]) k.rod(metal(), 0.008, h, [x * (w / 2 - 0.02), -0.01, s * 0.01], 0.008, [s * Math.atan((d / 2) / h) * 0.9, 0, 0], 8);
    for (let i = 0; i < 6; i++) k.put(metal(), new THREE.CylinderGeometry(0.004, 0.004, w - 0.04, 8), [0, h - 0.04, -d / 2 + 0.04 + (i * (d - 0.08)) / 5], [0, 0, Math.PI / 2]);
    for (const [x, i, ww, hh, c] of [[-0.2, 5, 0.34, 0.5, '#e2c88f'], [0.2, 5, 0.3, 0.42, '#c4703f'], [0.05, 2, 0.6, 0.56, '#efe8db'], [-0.1, 0, 0.4, 0.44, '#34507a']] as const) k.put(fabric(c), cloth(ww, hh, 0.012), [x * w, h - 0.04 - hh / 2, -d / 2 + 0.04 + (i * (d - 0.08)) / 5]);
  },
  /** Case and name plate. Face, hands and name are in Clocks.tsx, because they change. */
  clock(k, o, w, h, d) {
    k.rod(wood(o), w / 2, d - 0.012, [0, 0.3 - (d - 0.012) / 2, -0.006], w / 2, [Math.PI / 2, 0, 0], 48); k.put(M.brass, new THREE.TorusGeometry(w / 2 - 0.018, 0.006, 8, 48), [0, 0.3, d / 2 - 0.01]);
    k.box(wood(o), 0.284, 0.1, 0.026, [0, 0.002, -d / 2 + 0.024], 0.004);
  },
  remote(k, _o, w, h, d) {
    k.box(paint('#1d1f24', 0.45), w, h, d, [0, 0, 0], 0.007); k.put(paint('#d94f64', 0.4), new THREE.CylinderGeometry(0.006, 0.006, 0.004, 12), [0, h, -d / 2 + 0.018]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) k.put(paint('#8d929b', 0.5), new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 10), [(i - 1) * 0.014, h, -0.03 + j * 0.017]);
    k.put(paint('#8d929b', 0.5), new THREE.TorusGeometry(0.012, 0.0028, 8, 20), [0, h + 0.001, d / 2 - 0.03], [Math.PI / 2, 0, 0]);
  },
  speaker(k, o, w, h, d) {
    k.box(wood(o), w, h - 0.05, d, [0, 0.05, 0], 0.012); k.box(M.iron, w - 0.04, 0.05, d - 0.04, [0, 0, 0], 0.004); k.box(fabric('#3b3b40'), w - 0.03, h - 0.12, 0.012, [0, 0.085, d / 2], 0.004);
    for (const [y, r] of [[0.32, 0.085], [0.56, 0.085], [0.76, 0.035]] as const) k.put(M.brass, new THREE.TorusGeometry(Math.min(r, w / 2 - 0.03), 0.003, 8, 36), [0, y * (h / 0.95), d / 2 + 0.007]);
  },
  safe(k, _o, w, h, d) {
    const m = paint('#3d4a44', 0.45, 0.4); k.box(m, w, h, d, [0, 0, 0], 0.015); k.box(m, w - 0.07, h - 0.07, 0.03, [0, 0.035, d / 2], 0.008); k.put(M.brass, new THREE.CylinderGeometry(0.055, 0.06, 0.03, 32), [0.06, h * 0.55, d / 2 + 0.04], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) k.put(M.brass, new THREE.CylinderGeometry(0.006, 0.006, 0.18, 10), [-0.12, h * 0.55, d / 2 + 0.05], [0, 0, (i * Math.PI) / 3]); for (const y of [0.18, 0.78]) k.rod(M.brass, 0.012, 0.09, [w / 2 - 0.03, h * y, d / 2 + 0.02]);
  },
  cushion(k, o, w, h) { k.put(fabric(o.model.colour ?? '#c4703f'), new THREE.SphereGeometry(w / 2, 30, 16).scale(1, h / w, 1), [0, h / 2, 0]); k.put(fabric('#e2c88f'), new THREE.TorusGeometry(w / 2 - 0.006, 0.008, 8, 40), [0, h / 2, 0], [Math.PI / 2, 0, 0]); },
  small_fridge(k, o, w, h, d) {
    const m = paint(o.model.colour ?? '#e8d9b8', 0.3); k.box(m, w, h - 0.05, d - 0.05, [0, 0.05, -0.02], 0.05); k.box(m, w - 0.01, h - 0.07, 0.05, [0, 0.06, d / 2 - 0.03], 0.024); k.box(metal(), 0.02, 0.22, 0.025, [-w / 2 + 0.07, h - 0.36, d / 2 + 0.012], 0.006);
    for (const x of [-1, 1]) k.rod(M.iron, 0.02, 0.05, [x * (w / 2 - 0.08), 0, 0.1]); k.turned(paint('#4d7a86', 0.35), [[0, 0], [0.1, 0], [0.14, 0.05], [0.134, 0.05], [0.095, 0.008], [0, 0.008]], [0, h, 0], 30);
    for (const [x, z, c] of [[-0.04, 0.02, '#e39a2d'], [0.045, 0.03, '#c9742a'], [0, -0.045, '#a8b34a']] as const) k.put(paint(c, 0.55), new THREE.SphereGeometry(0.042, 18, 12), [x, h + 0.048, z]);
  },
  tripod(k, o, _w, h) {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; k.put(M.oak, new THREE.CylinderGeometry(0.012, 0.009, h - 0.2, 8), [Math.sin(a) * 0.11, (h - 0.24) / 2, Math.cos(a) * 0.11], new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(a) * 0.22, h - 0.24, -Math.cos(a) * 0.22).normalize())).toArray().slice(0, 3) as [number, number, number]); }
    k.rod(M.iron, 0.03, 0.05, [0, h - 0.26, 0]); k.box(paint('#2f2b28', 0.6), 0.15, 0.1, 0.08, [0, h - 0.21, 0], 0.012); k.box(metal(), 0.148, 0.022, 0.078, [0, h - 0.115, 0], 0.006); k.put(M.iron, new THREE.CylinderGeometry(0.034, 0.038, 0.07, 30), [0, h - 0.16, 0.07], [Math.PI / 2, 0, 0]); k.put(lit(o.id, '#1f3340'), new THREE.CircleGeometry(0.027, 28), [0, h - 0.16, 0.1055]);
  },
} satisfies Partial<Record<ModelKind, Make>>;
