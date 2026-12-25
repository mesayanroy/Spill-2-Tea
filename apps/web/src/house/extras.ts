import type { ModelKind } from '@s2t/shared';
import * as THREE from 'three';
import { wood, type Kit, type Make, type Mat } from './kit';
import { M, fabric, glow, paint } from './materials';

const steel = () => paint('#c3c8ca', 0.25, 0.9), frame = () => paint('#2d3033', 0.45, 0.4), rubber = () => paint('#232426', 0.85);
const dice = (s = 7) => () => (s = (s * 73 + 11) % 1009) / 1009;
/** A straight bar between two points. */
export const bar = (k: Kit, m: Mat, a: readonly [number, number, number], b: readonly [number, number, number], r = 0.015, sides = 10) => {
  const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  p.add(q).multiplyScalar(0.5); k.put(m, new THREE.CylinderGeometry(r, r, d.length(), sides), [p.x, p.y, p.z], [e.x, e.y, e.z]);
};
const ball = (k: Kit, m: Mat, r: number, x: number, y: number, z: number, sides = 20) => k.put(m, new THREE.SphereGeometry(r, sides, Math.round(sides * 0.6)), [x, y, z]);
export const kettlebell = (k: Kit, colour: string, x = 0, y = 0, z = 0, s = 1) => {
  k.put(paint(colour, 0.55), new THREE.SphereGeometry(0.095 * s, 18, 11).scale(1, 0.94, 1), [x, y + 0.092 * s, z]); k.box(rubber(), 0.1 * s, 0.012, 0.1 * s, [x, y, z], 0.005);
  k.put(steel(), new THREE.TorusGeometry(0.058 * s, 0.0135 * s, 7, 14, Math.PI * 1.36), [x, y + 0.2 * s, z], [0, 0, -Math.PI * 0.18]);
};
/** Body, neck and strings, along +x from the middle of the body. */
export const guitarBody = (k: Kit, x = 0, y = 0, z = 0, turn: readonly [number, number, number] = [0, 0, 0]) => {
  const g = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)), at = (p: readonly [number, number, number]): [number, number, number] => { const v = new THREE.Vector3(...p).applyMatrix4(g); return [x + v.x, y + v.y, z + v.z]; };
  const side = paint('#7a4a2a', 0.4), top = paint('#c98d4e', 0.35), dark = paint('#2a1c14', 0.5);
  const s = new THREE.Shape(); s.moveTo(-0.24, 0); s.bezierCurveTo(-0.24, 0.2, -0.04, 0.22, 0.02, 0.125); s.bezierCurveTo(0.07, 0.11, 0.1, 0.17, 0.17, 0.13); s.bezierCurveTo(0.22, 0.1, 0.22, 0.05, 0.22, 0); s.bezierCurveTo(0.22, -0.05, 0.22, -0.1, 0.17, -0.13); s.bezierCurveTo(0.1, -0.17, 0.07, -0.11, 0.02, -0.125); s.bezierCurveTo(-0.04, -0.22, -0.24, -0.2, -0.24, 0);
  k.put(side, new THREE.ExtrudeGeometry(s, { depth: 0.085, bevelEnabled: false, curveSegments: 14 }), at([0, 0, -0.045]), [...turn]);
  k.put(top, new THREE.ShapeGeometry(s, 14), at([0, 0, 0.0415]), [...turn]); k.put(dark, new THREE.CircleGeometry(0.042, 26), at([0.065, 0, 0.0425]), [...turn]);
  k.put(dark, new THREE.BoxGeometry(0.02, 0.12, 0.01), at([-0.12, 0, 0.046]), [...turn]); k.put(side, new THREE.BoxGeometry(0.46, 0.05, 0.022), at([0.4, 0, 0.036]), [...turn]); k.put(dark, new THREE.BoxGeometry(0.5, 0.044, 0.006), at([0.37, 0, 0.049]), [...turn]);
  k.put(side, new THREE.BoxGeometry(0.13, 0.066, 0.016), at([0.69, 0, 0.03]), [...turn]); for (let i = 0; i < 6; i++) { k.put(steel(), new THREE.BoxGeometry(0.76, 0.0012, 0.0012), at([0.26, -0.016 + i * 0.0064, 0.054]), [...turn]); k.put(steel(), new THREE.CylinderGeometry(0.004, 0.004, 0.02, 8), at([0.65 + (i % 3) * 0.035, i < 3 ? 0.04 : -0.04, 0.03]), [...turn]); }
};

/** What fills the gym, the ball room and the store rooms. */
export const EXTRAS = {
  platform(k, o, w, h, d) {
    k.box(wood(o), w * 0.5, h, d, [0, 0, 0], 0.003); for (const x of [-1, 1]) k.box(rubber(), w * 0.25, h, d, [x * w * 0.375, 0, 0], 0.003);
    for (const x of [-1, 1]) k.box(frame(), 0.03, h + 0.004, d, [x * (w / 2 - 0.015), 0, 0], 0.003); for (const z of [-1, 1]) k.box(frame(), w, h + 0.004, 0.03, [0, 0, z * (d / 2 - 0.015)], 0.003);
  },
  barbell() { /* on the floor or in somebody's hands, see GymMoves.tsx */ },
  punch_bag(k, _o, _w, h) {
    k.rod(M.iron, 0.012, 3.02 - h, [0, h, 0]); k.rod(frame(), 0.07, 0.03, [0, 2.97, 0], 0.07, undefined, 24); // the bag swings, see GymMoves.tsx
  },
  plate_tree(k, _o, w, h, d) {
    k.box(frame(), 0.07, h, 0.07, [0, 0, 0], 0.008); for (const a of [-1, 1]) { k.box(frame(), w, 0.05, 0.06, [0, 0, a * (d / 2 - 0.06)], 0.008); } k.box(frame(), 0.06, 0.05, d, [0, 0, 0], 0.008);
    for (const [y, r, c] of [[0.27, 0.21, '#a8323a'], [0.66, 0.17, '#34507a'], [0.98, 0.12, '#d8b45a']] as const) for (const s of [-1, 1]) {
      k.put(steel(), new THREE.CylinderGeometry(0.018, 0.018, 0.22, 14), [s * 0.13, y, 0], [0, 0, Math.PI / 2]);
      for (let i = 0; i < 2 + (y < 0.5 ? 1 : 0); i++) { const x = s * (0.075 + i * 0.052); k.put(paint(i % 2 ? '#232426' : c, 0.7), new THREE.CylinderGeometry(r, r, 0.044, 28), [x, y, 0], [0, 0, Math.PI / 2]); k.put(steel(), new THREE.CylinderGeometry(0.036, 0.036, 0.047, 20), [x, y, 0], [0, 0, Math.PI / 2]); k.put(rubber(), new THREE.TorusGeometry(r * 0.72, 0.006, 4, 24), [x + s * 0.022, y, 0], [0, Math.PI / 2, 0]); }
    }
  },
  kettlebells(k, _o, w, h, d) {
    for (const x of [-1, 1]) { k.box(frame(), 0.05, h - 0.1, 0.05, [x * (w / 2 - 0.03), 0, -d / 2 + 0.06], 0.006); k.box(frame(), 0.05, 0.05, d, [x * (w / 2 - 0.03), 0, 0], 0.006); k.box(frame(), 0.05, 0.42, 0.05, [x * (w / 2 - 0.03), 0, d / 2 - 0.08], 0.006); }
    for (const [y, z] of [[0.12, 0.05], [0.42, -0.02]] as const) k.box(frame(), w - 0.06, 0.03, 0.27, [0, y, z], 0.006);
    const c = ['#d8b45a', '#4f7a5a', '#34507a', '#a8323a', '#c4703f'];
    for (let i = 0; i < 5; i++) { const x = -w / 2 + 0.18 + i * ((w - 0.36) / 4); kettlebell(k, c[i]!, x, 0.45, -0.02, 0.78 + i * 0.03); kettlebell(k, c[(i + 2) % 5]!, x, 0.15, 0.05, 0.95 + i * 0.03); }
  },
  bikes(k, _o, w, h, d) {
    for (const x of [-w / 2 + 0.35, w / 2 - 0.35]) {
      const m = frame(), red = paint('#a8323a', 0.35, 0.2);
      for (const z of [-1, 1]) { k.box(m, 0.52, 0.05, 0.08, [x, 0.01, z * (d / 2 - 0.08)], 0.02); } k.box(m, 0.07, 0.06, d - 0.16, [x, 0.03, 0], 0.012);
      bar(k, red, [x, 0.08, 0.02], [x, 0.62, -0.28], 0.032, 14); bar(k, steel(), [x, 0.6, -0.27], [x, 0.84, -0.34], 0.017, 14); bar(k, red, [x, 0.3, -0.1], [x, 0.74, 0.36], 0.03, 14); bar(k, red, [x, 0.06, 0.45], [x, 1.02, 0.31], 0.03, 14);
      k.put(m, new THREE.SphereGeometry(0.13, 24, 14).scale(0.72, 0.36, 1.05), [x, 0.88, -0.34]); // saddle
      k.put(paint('#4a4d50', 0.35, 0.6), new THREE.CylinderGeometry(0.235, 0.235, 0.05, 44), [x, 0.35, 0.4], [0, 0, Math.PI / 2]); k.put(red, new THREE.TorusGeometry(0.235, 0.014, 10, 44), [x, 0.35, 0.4], [0, Math.PI / 2, 0]);
      k.box(m, 0.05, 0.12, 0.5, [x + 0.045, 0.27, 0.2], 0.03);
      bar(k, m, [x - 0.23, 1.08, 0.3], [x + 0.23, 1.08, 0.3], 0.017, 12); for (const s of [-1, 1]) bar(k, rubber(), [x + s * 0.22, 1.08, 0.3], [x + s * 0.2, 1.14, 0.13], 0.018, 12);
      k.box(m, 0.2, 0.14, 0.03, [x, h - 0.13, 0.35], 0.012, [-0.35, 0, 0]); k.box(glow('#7fd0c0', 0.5), 0.15, 0.09, 0.006, [x, h - 0.105, 0.334], 0.002, [-0.35, 0, 0]);
      k.rod(paint('#4d7a86', 0.3), 0.034, 0.2, [x, 0.56, 0.17], 0.034, [-0.75, 0, 0], 16);
    }
  },
  rower(k, _o, w, h, d) {
    const m = frame(), z1 = d / 2;
    k.box(steel(), 0.09, 0.05, d - 0.62, [0, 0.2, -0.24], 0.01); k.box(m, 0.42, 0.05, 0.08, [0, 0, -z1 + 0.12], 0.012); k.box(m, 0.06, 0.2, 0.06, [0, 0.02, -z1 + 0.12], 0.008); k.box(m, w - 0.06, 0.05, 0.1, [0, 0, z1 - 0.5], 0.012); k.box(m, 0.08, 0.2, 0.08, [0, 0.02, z1 - 0.5], 0.008);
    k.put(m, new THREE.CylinderGeometry(0.25, 0.25, 0.13, 44), [0, 0.33, z1 - 0.3], [0, 0, Math.PI / 2]); k.put(paint('#d8763a', 0.4), new THREE.TorusGeometry(0.19, 0.012, 8, 40), [0.068, 0.33, z1 - 0.3], [0, Math.PI / 2, 0]); k.put(paint('#d8763a', 0.4), new THREE.TorusGeometry(0.19, 0.012, 8, 40), [-0.068, 0.33, z1 - 0.3], [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) k.box(rubber(), 0.11, 0.3, 0.025, [s * 0.15, 0.2, z1 - 0.6], 0.01, [-0.75, 0, 0]);
    bar(k, m, [0, 0.5, z1 - 0.3], [0, h - 0.1, z1 - 0.46], 0.018); k.box(m, 0.22, 0.15, 0.03, [0, h - 0.15, z1 - 0.48], 0.01, [-0.2, 0, 0]); k.box(glow('#7fd0c0', 0.5), 0.17, 0.1, 0.006, [0, h - 0.125, z1 - 0.497], 0.002, [-0.2, 0, 0]);
  },
  gym_balls(k, _o, w, h, d) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(M.iron, 0.014, h - 0.02, [x * (w / 2 - 0.02), 0, z * (d / 2 - 0.06)]);
    for (const y of [0.1, 0.72]) for (const z of [-1, 1]) bar(k, M.iron, [-w / 2 + 0.02, y, z * (d / 2 - 0.1)], [w / 2 - 0.02, y, z * (d / 2 - 0.1)], 0.012);
    for (const [x, c] of [[-0.33, '#4d7a86'], [0.33, '#c4455a']] as const) ball(k, paint(c, 0.4), 0.28, x, 0.34, 0, 26);
    for (const [x, r, c] of [[-0.46, 0.13, '#d8b45a'], [-0.15, 0.14, '#5e7a5a'], [0.17, 0.13, '#34507a'], [0.46, 0.12, '#d8763a']] as const) ball(k, paint(c, 0.6), r, x, 0.8 + r * 0.55, 0);
  },
  water_cooler(k, _o, w, h, d) {
    k.box(paint('#e9e8e2', 0.35), w, 0.82, d, [0, 0, 0], 0.03); k.box(paint('#3a3f43', 0.4), w - 0.08, 0.22, 0.02, [0, 0.52, d / 2 - 0.004], 0.01); for (const [x, c] of [[-0.06, '#34507a'], [0.06, '#a8323a']] as const) { k.box(paint(c, 0.4), 0.03, 0.03, 0.05, [x, 0.67, d / 2 + 0.01], 0.006); }
    k.box(paint('#8b8f91', 0.4), w - 0.1, 0.015, 0.09, [0, 0.52, d / 2 + 0.03], 0.004); k.rod(paint('#9fcbd8', 0.08), 0.13, h - 0.9, [0, 0.9, 0], 0.13, undefined, 30); k.rod(paint('#9fcbd8', 0.08), 0.05, 0.09, [0, 0.82, 0], 0.13, undefined, 30);
    for (let i = 0; i < 3; i++) k.put(paint('#86b8c8', 0.1), new THREE.TorusGeometry(0.131, 0.006, 6, 30), [0, 0.96 + i * 0.08, 0], [Math.PI / 2, 0, 0]);
  },
  lockers(k, o, w, h, d) {
    const c = paint(o.model.colour ?? '#4d6a73', 0.45), n = Math.round(w / 0.45), s = w / n; k.box(paint('#2c2825', 0.8), w - 0.02, 0.08, d - 0.05, [0, 0, 0], 0); k.box(c, w, h - 0.08, d - 0.02, [0, 0.08, -0.01], 0.006);
    for (let i = 0; i < n; i++) for (const r of [0, 1]) { const x = -w / 2 + s * (i + 0.5), y = 0.1 + r * ((h - 0.12) / 2); k.box(c, s - 0.012, (h - 0.16) / 2, 0.018, [x, y, d / 2 - 0.012], 0.004); for (let j = 0; j < 3; j++) k.box(paint('#26343a', 0.8), s * 0.5, 0.008, 0.006, [x, y + (h - 0.16) / 2 - 0.1 - j * 0.026, d / 2 - 0.003], 0.001); k.box(M.brass, 0.014, 0.08, 0.02, [x + s / 2 - 0.05, y + 0.36, d / 2 + 0.004], 0.003); }
    k.box(fabric('#efe8db'), 0.36, 0.06, 0.26, [-w / 2 + 0.3, h, 0], 0.025); k.box(fabric('#c4703f'), 0.36, 0.06, 0.26, [-w / 2 + 0.3, h + 0.058, 0], 0.025); k.box(fabric('#7d2f45'), 0.52, 0.24, 0.24, [w / 2 - 0.42, h, 0], 0.1);
  },
  poster(k, o, w, h, d) {
    const y = 1.6 - h / 2, z = d / 2 + 0.002, c = o.model.colour ?? '#c4455a', cream = paint('#f6efe0', 0.9), ink = paint('#22252a', 0.9), flat = (g: THREE.BufferGeometry, m: Mat, x: number, yy: number, zz = 0, turn = 0) => k.put(m, g, [x, y + yy, z + 0.001 + zz], [0, 0, turn]);
    k.box(M.iron, w, h, d, [0, y, 0], 0.006); flat(new THREE.PlaneGeometry(w - 0.05, h - 0.05), paint(c, 0.9), 0, h / 2);
    const u = Math.min(w, h * 1.5), mid = h * 0.52;
    for (let i = 0; i < 3; i++) flat(new THREE.PlaneGeometry(w * 0.9, 0.012), cream, 0, h * 0.12 + i * 0.03, 0.0004);
    flat(new THREE.CircleGeometry(u * 0.3, 44), cream, 0, mid, 0.0005);
    if (w > h) { // a barbell
      flat(new THREE.PlaneGeometry(u * 0.86, u * 0.026), ink, 0, mid, 0.001); for (const s of [-1, 1]) for (const [x, t] of [[0.25, 0.34], [0.31, 0.25], [0.36, 0.15]] as const) flat(new THREE.PlaneGeometry(u * 0.045, u * t), ink, s * u * x, mid, 0.0011);
    } else { // a kettlebell under a rising arc
      flat(new THREE.CircleGeometry(u * 0.17, 36), ink, 0, mid - u * 0.06, 0.001); flat(new THREE.RingGeometry(u * 0.075, u * 0.115, 30), ink, 0, mid + u * 0.13, 0.001); flat(new THREE.RingGeometry(u * 0.35, u * 0.375, 44, 1, 0.3, Math.PI - 0.6), cream, 0, mid, 0.0006);
    }
  },
  barre(k, o, w, h) {
    for (const x of [-1, 0, 1]) { k.box(M.iron, 0.05, 0.025, 0.3, [x * (w / 2 - 0.1), 0, 0], 0.008); k.rod(M.iron, 0.015, h - 0.03, [x * (w / 2 - 0.1), 0.02, 0]); }
    bar(k, wood(o), [-w / 2, h - 0.02, 0.02], [w / 2, h - 0.02, 0.02], 0.021, 16); bar(k, wood(o), [-w / 2, h - 0.3, 0.02], [w / 2, h - 0.3, 0.02], 0.018, 16);
  },
  garland(k, o, w, h) {
    const n = 11, y = (x: number) => h - 0.32 * (1 - (2 * x / w) ** 2), tones = [o.model.colour ?? '#e8b45a', '#d8603a'];
    for (let i = 0; i < 24; i++) { const a = -w / 2 + (i * w) / 24, b = a + w / 24; bar(k, M.iron, [a, y(a), 0], [b, y(b), 0], 0.004, 5); }
    for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n, r = 0.11 + (i % 3) * 0.022, top = y(x) - 0.05; k.put(glow(tones[i % 2]!, 0.55), new THREE.SphereGeometry(r, 16, 10).scale(1, 0.86, 1), [x, top - r * 0.86, 0]); k.rod(M.iron, 0.028, 0.012, [x, top - 0.012, 0]); bar(k, M.iron, [x, top, 0], [x, y(x), 0], 0.003, 5); }
  },
  gramophone(k, o, w, h, d) {
    k.box(wood(o), w, 0.15, d, [0, 0, 0], 0.012); k.box(M.brass, w + 0.01, 0.012, d + 0.01, [0, 0.03, 0], 0.003); k.rod(paint('#1d1d1f', 0.3), 0.14, 0.008, [-0.02, 0.153, 0.01], 0.14, undefined, 40); k.rod(paint('#c4703f', 0.6), 0.045, 0.002, [-0.02, 0.161, 0.01], 0.045, undefined, 26);
    const horn = [[0.012, 0], [0.018, 0.08], [0.03, 0.17], [0.06, 0.25], [0.13, 0.32], [0.17, 0.335], [0.166, 0.34], [0.125, 0.328], [0.054, 0.256], [0.024, 0.17], [0.008, 0.08]].map(([r, y]) => new THREE.Vector2(r, y)), brass = paint('#c99a4a', 0.25, 0.9); brass.side = THREE.DoubleSide;
    k.put(brass, new THREE.LatheGeometry(horn, 32), [0.1, 0.24, -0.1], [0.95, 0, -0.15]); bar(k, M.brass, [0.12, 0.15, -0.13], [0.1, 0.25, -0.1], 0.011); bar(k, M.brass, [0.1, 0.17, -0.1], [0.02, 0.172, 0.06], 0.005); k.put(M.brass, new THREE.TorusGeometry(0.03, 0.006, 8, 16), [w / 2 + 0.03, 0.08, 0], [0, Math.PI / 2, 0]); void h;
  },
  boxes(k, _o, w, h, d) {
    const card = paint('#b98f5f', 0.9), tape = paint('#d9c08f', 0.5), b = (x: number, y: number, z: number, bw: number, bh: number, bd: number, turn = 0) => { k.box(card, bw, bh, bd, [x, y, z], 0.006, [0, turn, 0]); k.box(tape, 0.055, bh + 0.003, bd + 0.003, [x, y, z], 0.001, [0, turn, 0]); k.box(paint('#f6efe0', 0.9), 0.13, 0.07, 0.003, [x + bw * 0.24, y + bh * 0.55, z + bd / 2 + 0.001], 0.001, [0, turn, 0]); };
    b(-w * 0.22, 0, 0, w * 0.52, h * 0.38, d * 0.94); b(w * 0.27, 0, 0.02, w * 0.42, h * 0.32, d * 0.8); b(-w * 0.2, h * 0.38, -0.02, w * 0.44, h * 0.34, d * 0.78, 0.09); b(w * 0.25, h * 0.32, 0, w * 0.4, h * 0.27, d * 0.66, -0.07); b(-w * 0.16, h * 0.72, 0, w * 0.34, h * 0.26, d * 0.56, -0.12);
  },
  crates(k, o, w, h, d) {
    const m = wood(o), r = dice(4); let n = 0;
    for (const y of [0, 0.32, 0.64]) for (const x of [-1, 1]) {
      const cx = x * w / 4, cw = w / 2 - 0.02; n++;
      for (const s of [0, 1]) for (const z of [-1, 1]) k.box(m, cw, 0.085, 0.012, [cx, y + 0.03 + s * 0.11, z * (d / 2 - 0.01)], 0.002); for (const s of [0, 1]) for (const q of [-1, 1]) k.box(m, 0.012, 0.085, d - 0.02, [cx + q * (cw / 2 - 0.006), y + 0.03 + s * 0.11, 0], 0.002); k.box(m, cw, 0.012, d - 0.02, [cx, y + 0.02, 0], 0.002); for (const q of [-1, 1]) for (const z of [-1, 1]) k.box(m, 0.03, 0.26, 0.03, [cx + q * (cw / 2 - 0.025), y + 0.01, z * (d / 2 - 0.03)], 0.002);
      const [c, big, tall] = ([['#c4312f', 0.045, 0.95], ['#c98a3a', 0.05, 0.8], ['#6f9c4a', 0.055, 0.9], ['#e2733a', 0.042, 1.1], ['#7a4a6a', 0.055, 1.3], ['#e2c25a', 0.048, 0.95]] as const)[n - 1]!;
      for (let i = 0; i < 12; i++) k.put(paint(c, 0.5), new THREE.SphereGeometry(big, 8, 6).scale(1, tall, 1), [cx + ((i % 4) - 1.5) * 0.11 + (r() - 0.5) * 0.02, y + 0.2 + r() * 0.03, (Math.floor(i / 4) - 1) * 0.12]);
    }
    void h;
  },
  ladder(k, o, w, h, d) {
    const m = wood(o); for (const x of [-1, 1]) { bar(k, m, [x * (w / 2 - 0.02), 0, d / 2 - 0.03], [x * (w / 2 - 0.07), h, 0], 0.018, 6); bar(k, m, [x * (w / 2 - 0.02), 0, -d / 2 + 0.03], [x * (w / 2 - 0.07), h - 0.05, 0], 0.014, 6); }
    for (let i = 1; i < 6; i++) { const t = i / 6; k.box(m, w - 0.06 - t * 0.08, 0.022, 0.09, [0, t * h, (d / 2 - 0.03) * (1 - t)], 0.004); } k.box(m, w - 0.1, 0.025, 0.16, [0, h - 0.02, 0], 0.005);
  },
  suitcases(k, _o, w, _h, d) {
    const c = (x: number, y: number, z: number, a: number, b: number, e: number, col: string) => { k.box(paint(col, 0.55), a, b, e, [x, y, z], 0.035); for (const s of [-1, 1]) k.box(paint('#5b3a24', 0.6), 0.03, b + 0.004, e + 0.004, [x + s * a * 0.28, y, z], 0.004); k.put(M.brass, new THREE.TorusGeometry(0.04, 0.007, 8, 18, Math.PI), [x, y + b, z]); };
    c(-w * 0.14, 0, 0, w * 0.68, 0.46, d * 0.5, '#8a4b2e'); c(w * 0.36, 0, 0.02, w * 0.26, 0.6, d * 0.7, '#4d6a73'); k.box(paint('#c9a26a', 0.6), w * 0.5, 0.2, d * 0.44, [-w * 0.14, 0.5, 0], 0.03); k.box(paint('#5b3a24', 0.6), 0.03, 0.205, d * 0.45, [-w * 0.14, 0.5, 0], 0.004);
  },
  bicycle(k, o, w, h, _d) {
    const c = paint(o.model.colour ?? '#4d7a86', 0.3, 0.2), r = 0.33, a = -w / 2 + r + 0.02, b = w / 2 - r - 0.02, tyre = rubber();
    for (const x of [a, b]) { k.put(tyre, new THREE.TorusGeometry(r - 0.018, 0.018, 8, 44), [x, r, 0]); k.put(steel(), new THREE.TorusGeometry(r - 0.04, 0.007, 6, 44), [x, r, 0]); for (let i = 0; i < 9; i++) k.put(steel(), new THREE.CylinderGeometry(0.0015, 0.0015, (r - 0.04) * 2, 4), [x, r, 0], [0, 0, (i * Math.PI) / 9]); k.put(steel(), new THREE.CylinderGeometry(0.025, 0.025, 0.09, 14), [x, r, 0], [Math.PI / 2, 0, 0]); }
    const seat: [number, number, number] = [a + 0.3, 0.8, 0], foot: [number, number, number] = [a + 0.42, 0.3, 0], head: [number, number, number] = [b - 0.14, 0.82, 0];
    bar(k, c, seat, foot, 0.016); bar(k, c, foot, [head[0] + 0.02, head[1] - 0.08, 0], 0.018); bar(k, c, [seat[0] + 0.02, 0.74, 0], head, 0.015); bar(k, c, [a, r, 0], foot, 0.01); bar(k, c, [a, r, 0], [seat[0] + 0.02, 0.73, 0], 0.009); bar(k, c, [b, r, 0], [head[0] - 0.02, head[1] + 0.06, 0], 0.013); bar(k, steel(), [head[0] - 0.02, head[1] + 0.05, 0], [head[0] - 0.05, h - 0.06, 0], 0.011);
    bar(k, steel(), [head[0] - 0.06, h - 0.05, -0.23], [head[0] - 0.06, h - 0.05, 0.23], 0.01); for (const z of [-1, 1]) bar(k, paint('#5b3a24', 0.7), [head[0] - 0.06, h - 0.05, z * 0.14], [head[0] - 0.12, h - 0.05, z * 0.24], 0.015); bar(k, steel(), seat, [seat[0] - 0.03, 0.9, 0], 0.011);
    k.put(paint('#5b3a24', 0.6), new THREE.SphereGeometry(0.12, 20, 12).scale(1.1, 0.34, 0.62), [seat[0] - 0.05, 0.92, 0]); k.put(steel(), new THREE.TorusGeometry(0.08, 0.008, 6, 26), [foot[0], foot[1], 0.05]); bar(k, steel(), [foot[0], foot[1], 0.06], [foot[0] + 0.12, foot[1] - 0.11, 0.06], 0.008); bar(k, steel(), [foot[0], foot[1], -0.06], [foot[0] - 0.12, foot[1] + 0.11, -0.06], 0.008); for (const s of [-1, 1]) k.box(tyre, 0.09, 0.02, 0.06, [foot[0] + s * 0.12, foot[1] - s * 0.11 - 0.01, s * 0.1], 0.006);
    k.box(M.oak, 0.3, 0.2, 0.26, [b + 0.02, 0.74, 0], 0.03); k.box(paint('#6b4630', 0.8), 0.26, 0.012, 0.22, [b + 0.02, 0.932, 0], 0.004); bar(k, M.iron, [foot[0] - 0.02, 0.27, 0.04], [foot[0] - 0.1, 0.0, 0.2], 0.008);
  },
  brooms(k, _o, w, h, d) {
    const wall = -d / 2 + 0.05; bar(k, M.oak, [-w * 0.34, 0.16, 0.02], [-w * 0.3, h, wall], 0.012); k.box(M.oak, 0.26, 0.05, 0.06, [-w * 0.34, 0.12, 0.02], 0.012); for (let i = 0; i < 12; i++) k.box(paint('#d9b45a', 0.9), 0.017, 0.13, 0.045, [-w * 0.34 - 0.115 + i * 0.021, 0, 0.02], 0.004);
    bar(k, paint('#4d7a86', 0.5), [-w * 0.02, 0.1, 0.04], [w * 0.03, h - 0.06, wall], 0.011); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; bar(k, fabric('#efe8db'), [-w * 0.02, 0.12, 0.04], [-w * 0.02 + Math.cos(a) * 0.1, 0.01, 0.04 + Math.sin(a) * 0.09], 0.014, 6); }
    const tin = paint('#a8323a', 0.4); tin.side = THREE.DoubleSide; k.turned(tin, [[0, 0.01], [0.11, 0.01], [0.14, 0.26], [0.146, 0.262], [0.136, 0.255], [0.106, 0.02], [0, 0.02]], [w * 0.32, 0, 0.02], 30); k.put(steel(), new THREE.TorusGeometry(0.142, 0.004, 6, 28, Math.PI), [w * 0.32, 0.25, 0.02], [0.5, 0, 0]); k.box(fabric('#d8b45a'), 0.16, 0.012, 0.2, [w * 0.32, 0.262, 0.1], 0.005);
    k.rod(paint('#6f9c4a', 0.3), 0.04, 0.2, [w * 0.12, 0, 0.1], 0.03); k.rod(paint('#f6efe0', 0.4), 0.016, 0.05, [w * 0.12, 0.2, 0.1]);
  },
  umbrellas(k, o, w, h) {
    const pot = paint(o.model.colour ?? '#c8714d', 0.5); pot.side = THREE.DoubleSide; k.turned(pot, [[0, 0], [w * 0.36, 0], [w * 0.45, 0.42], [w * 0.47, 0.44], [w * 0.42, 0.43], [w * 0.33, 0.03], [0, 0.03]], [0, 0, 0], 32);
    for (const [x, z, c, t] of [[-0.04, 0.02, '#34507a', 0.1], [0.05, 0.03, '#a8323a', -0.13], [0, -0.05, '#22252a', 0.03]] as const) { k.put(fabric(c), new THREE.ConeGeometry(0.036, h - 0.24, 12), [x, (h - 0.24) / 2 + 0.06, z], [Math.PI + t * 0.6, 0, t]); k.put(M.oak, new THREE.TorusGeometry(0.03, 0.009, 8, 18, Math.PI), [x - 0.03 - t * 0.4, h - 0.12, z + t * 0.2]); k.rod(M.oak, 0.009, 0.12, [x - t * 0.4, h - 0.23, z + t * 0.2]); }
  },
  wall_shelf(k, o, w, h, d) {
    const m = wood(o), r = dice(Math.round(o.at[0] * 7 + 3)); k.box(m, w, 0.028, d, [0, 0, 0], 0.005); for (const x of [-1, 1]) { k.box(M.brass, 0.014, 0.09, 0.014, [x * (w / 2 - 0.12), -0.09, -d / 2 + 0.01], 0.002); bar(k, M.brass, [x * (w / 2 - 0.12), -0.08, -d / 2 + 0.012], [x * (w / 2 - 0.12), 0, d / 2 - 0.05], 0.005, 8); }
    const col = ['#c4703f', '#5f7466', '#e2c88f', '#34507a', '#7d2f45', '#e9e0cf'];
    for (let x = -w / 2 + 0.08; x < w / 2 - 0.3;) { const c = paint(col[Math.floor(r() * 6)]!, 0.5), kind = r(); if (kind < 0.45) { const t = 0.026 + r() * 0.014; k.box(c, t, 0.17 + r() * 0.07, 0.14, [x + t / 2, 0.028, -0.01], 0.003); x += t + 0.003; } else if (kind < 0.8) { k.rod(c, 0.044, 0.12, [x + 0.05, 0.028, 0]); k.rod(m, 0.046, 0.018, [x + 0.05, 0.148, 0]); x += 0.115; } else { k.turned(c, [[0, 0], [0.034, 0], [0.05, 0.06], [0.02, 0.13], [0.026, 0.17], [0, 0.17]], [x + 0.055, 0.028, 0], 22); x += 0.13; } }
    const px = w / 2 - 0.14, leaf = paint('#4f7a45', 0.6); leaf.side = THREE.DoubleSide; k.turned(paint('#c8714d', 0.7), [[0, 0], [0.05, 0], [0.065, 0.1], [0.058, 0.1], [0, 0.085]], [px, 0.028, 0], 24);
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, f = 0.05 + r() * 0.07; k.put(leaf, new THREE.SphereGeometry(0.03, 8, 5).scale(1, 0.16, 0.62), [px + Math.cos(a) * f, 0.14 + r() * (h - 0.24), Math.sin(a) * f * 0.7], [r(), a, r() - 0.5]); }
  },
  stool(k, o, w, h, d) {
    const m = wood(o); k.put(fabric(o.model.colour ?? '#c4703f'), new THREE.CylinderGeometry(w / 2, w / 2 - 0.015, 0.06, 34), [0, h - 0.03, 0]); k.rod(m, w / 2 - 0.01, 0.025, [0, h - 0.085, 0], w / 2 - 0.01, undefined, 34);
    for (const x of [-1, 1]) for (const z of [-1, 1]) bar(k, m, [x * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)], [x * (w / 2 - 0.08), h - 0.08, z * (d / 2 - 0.08)], 0.014); k.put(M.brass, new THREE.TorusGeometry(w / 2 - 0.02, 0.008, 8, 36), [0, 0.22, 0], [Math.PI / 2, 0, 0]);
  },
  guitar(k, o, w, h) {
    const m = wood(o), x = -w / 2 + 0.235; k.put(fabric('#7d2f45'), new THREE.CylinderGeometry(0.17, 0.16, 0.05, 32), [x, 0.475, 0]); k.rod(m, 0.165, 0.022, [x, 0.43, 0], 0.165, undefined, 32); for (const a of [-1, 1]) for (const z of [-1, 1]) bar(k, m, [x + a * 0.16, 0, z * 0.16], [x + a * 0.11, 0.44, z * 0.11], 0.012);
    const gx = w / 2 - 0.24; for (const s of [-1, 1]) bar(k, M.iron, [gx + s * 0.16, 0, 0.12], [gx, 0.62, -0.1], 0.01); bar(k, M.iron, [gx, 0, -0.18], [gx, 0.62, -0.1], 0.01); bar(k, M.iron, [gx - 0.1, 0.14, 0.12], [gx + 0.1, 0.14, 0.12], 0.009); void h; // the guitar itself is in GymMoves.tsx
  },
} satisfies Partial<Record<ModelKind, Make>>;
