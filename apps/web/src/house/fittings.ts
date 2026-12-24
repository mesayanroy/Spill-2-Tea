import type { HouseObject, ModelKind } from '@s2t/shared';
import * as THREE from 'three';
import { cabinet, wood, type Kit, type Make } from './kit';
import { M, fabric, lit, paint } from './materials';

const chrome = () => paint('#cdd2d3', 0.18, 0.95), dark = () => paint('#2a2b2e', 0.45, 0.3);
const tone = (o: HouseObject, or: string) => o.model.colour ?? or;
const dice = (s = 7) => () => (s = (s * 73 + 11) % 1009) / 1009;
/** Four turned legs under a top. */
const legs = (k: Kit, m: THREE.MeshStandardMaterial, w: number, d: number, h: number, r = 0.014) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.rod(m, r, h, [x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07)], r * 1.6); };
const tap = (k: Kit, x: number, y: number, z: number) => {
  k.rod(M.brass, 0.013, 0.17, [x, y, z]); k.put(M.brass, new THREE.TorusGeometry(0.05, 0.011, 10, 18, Math.PI), [x, y + 0.17, z + 0.05], [0, Math.PI / 2, 0]);
  for (const s of [-1, 1]) { k.rod(M.brass, 0.015, 0.04, [x + s * 0.09, y, z]); k.rod(M.brass, 0.006, 0.06, [x + s * 0.09, y + 0.025, z], 0.006, [0, 0, Math.PI / 2]); }
};
const potted = (k: Kit, colour: string, h: number, seed: number) => {
  const r = dice(seed), stem = paint('#5b6a3a', 0.8), greens = ['#4f7a45', '#5f8a4c', '#3f6a42'].map((c) => { const m = paint(c, 0.62); m.side = THREE.DoubleSide; return m; });
  k.turned(paint(colour, 0.7), [[0, 0], [0.13, 0], [0.18, 0.28], [0.195, 0.28], [0.195, 0.32], [0.17, 0.32], [0.165, 0.27], [0, 0.27]], [0, 0, 0], 32);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4, reach = 0.1 + r() * 0.16, y = 0.42 + (h - 0.55) * (i / 14), size = 0.09 + r() * 0.07, x = Math.sin(a) * reach, z = Math.cos(a) * reach;
    const bend = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.26, 0), new THREE.Vector3(x * 0.2, y * 0.85, z * 0.2), new THREE.Vector3(x, y, z));
    k.put(stem, new THREE.TubeGeometry(bend, 6, 0.005, 5), [0, 0, 0]);
    const leaf = new THREE.PlaneGeometry(size, size * 2.1, 4, 5), p = leaf.getAttribute('position');
    for (let j = 0; j < p.count; j++) { const v = p.getY(j) / (size * 2.1) + 0.5, wide = Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.1)); p.setXYZ(j, p.getX(j) * wide, p.getY(j) + size, Math.abs(p.getX(j)) * 0.35 - v * v * size * 0.7); }
    leaf.computeVertexNormals();
    k.put(greens[i % 3]!, leaf.rotateX(0.7 + r() * 0.5).rotateY(a), [x, y, z]);
  }
};

/** The rest of the house: bathrooms, laundry, closet, temple, studio, balconies and store rooms. */
export const FITTINGS = {
  tub(k, _o, w, h, d) {
    const S = 48, wall = (rx: number, rz: number, y: number, turn = 0) => Array.from({ length: S + 1 }, (_, i) => { const a = (i / S) * Math.PI * 2 + turn, c = Math.cos(a), s = Math.sin(a), q = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2); return [c * q * rx, y, s * q * rz] as const; });
    const rings = [wall(w / 2 - 0.12, d / 2 - 0.12, 0), wall(w / 2 - 0.05, d / 2 - 0.05, 0.18), wall(w / 2, d / 2, h - 0.03), wall(w / 2, d / 2, h), wall(w / 2 - 0.06, d / 2 - 0.06, h), wall(w / 2 - 0.08, d / 2 - 0.08, h - 0.04), wall(w / 2 - 0.17, d / 2 - 0.17, 0.1), wall(0.01, 0.01, 0.08)];
    const p: number[] = [], ix: number[] = [];
    for (const r of rings) for (const v of r) p.push(...v);
    for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const enamel = M.tile; enamel.side = THREE.DoubleSide;
    k.put(enamel, g, [0, 0, 0]);
    k.rod(M.brass, 0.018, 0.86, [0, 0, -d / 2 - 0.05]); k.put(M.brass, new THREE.TorusGeometry(0.09, 0.014, 10, 20, Math.PI), [0, 0.86, -d / 2 + 0.04], [0, Math.PI / 2, 0]);
    k.rod(M.brass, 0.012, 0.3, [0, 0.76, -d / 2 - 0.05], 0.012, [0, 0, Math.PI / 2]);
    k.box(M.oak, 0.2, 0.022, d + 0.04, [w / 2 - 0.16, h + 0.004, 0], 0.006); // a board with candles and a cloth
    for (const [z, t] of [[-0.24, 0.09], [-0.12, 0.06]] as const) k.rod(paint('#f4e8cf', 0.6), 0.028, t, [w / 2 - 0.16, h + 0.026, z]);
    k.box(fabric('#7d8f86'), 0.16, 0.05, 0.24, [w / 2 - 0.16, h + 0.026, 0.2], 0.02);
  },
  shower(k, _o, w, h, d) {
    k.box(M.tile, w, 0.05, d, [0, 0, 0], 0.012); k.rod(chrome(), 0.05, 0.004, [0, 0.05, 0]);
    const t = 0.012, top = h - 0.52; // frosted up to the shoulders
    k.box(M.frosted, t, top, d, [w / 2 - t, 0.05, 0], 0.002); k.box(M.frosted, t, top, d, [-w / 2 + t, 0.05, 0], 0.002); k.box(M.frosted, w, top, t, [0, 0.05, d / 2 - t], 0.002);
    for (const x of [-1, 1]) k.box(M.brass, 0.025, h, 0.025, [x * (w / 2 - 0.013), 0, d / 2 - 0.013], 0.004);
    k.box(M.brass, w, 0.025, 0.025, [0, h - 0.025, d / 2 - 0.013], 0.004); k.box(M.brass, 0.025, 0.3, 0.03, [0.3, 0.95, d / 2 + 0.01], 0.01);
    k.rod(M.brass, 0.012, 1.1, [0, 1.0, -d / 2 + 0.04]); k.rod(M.brass, 0.01, 0.34, [0, 1.92, -d / 2 + 0.2], 0.01, [Math.PI / 2, 0, 0]);
    k.rod(M.brass, 0.13, 0.02, [0, 2.05, -d / 2 + 0.38], 0.12, undefined, 32); k.rod(M.brass, 0.04, 0.05, [0, 1.1, -d / 2 + 0.06], 0.04, [Math.PI / 2, 0, 0]);
  },
  basin(k, o, w, h, d) {
    cabinet(k, o, w, h, d);
    const bowls = w > 1.4 ? [-0.42, 0.42] : [0];
    for (const x of bowls) { k.turned(M.tile, [[0, 0], [0.12, 0], [0.19, 0.09], [0.205, 0.12], [0.195, 0.12], [0.17, 0.085], [0.1, 0.02], [0, 0.015]], [x, h, 0.03], 40); tap(k, x, h, -d / 2 + 0.08); }
    k.box(M.brass, w - 0.06, 0.86, 0.02, [0, h + 0.3, -d / 2 + 0.012], 0.01); k.put(M.mirror, new THREE.PlaneGeometry(w - 0.1, 0.82), [0, h + 0.73, -d / 2 + 0.024]);
    const cup = bowls.length > 1 ? 0 : w / 2 - 0.1;
    k.turned(paint('#e9e0cf', 0.4), [[0, 0], [0.032, 0], [0.036, 0.095], [0.032, 0.095], [0.028, 0.01], [0, 0.01]], [cup, h, -0.1]);
    for (const [i, c] of ['#c4455a', '#34507a'].entries()) { k.rod(paint(c, 0.4), 0.004, 0.17, [cup + (i ? 0.012 : -0.012), h + 0.012, -0.1], 0.004, [0.1, 0, i ? -0.16 : 0.16]); }
    k.rod(paint('#d8b45a', 0.3), 0.026, 0.12, [cup + 0.09, h, -0.12]); k.rod(M.brass, 0.008, 0.04, [cup + 0.09, h + 0.12, -0.12]);
  },
  toilet(k, _o, w, h, d) {
    k.box(M.tile, w, 0.4, 0.18, [0, h - 0.4, -d / 2 + 0.09], 0.04); k.box(M.tile, w + 0.015, 0.03, 0.2, [0, h - 0.01, -d / 2 + 0.09], 0.014); k.rod(chrome(), 0.022, 0.012, [0, h + 0.018, -d / 2 + 0.09]);
    const bowl = new THREE.LatheGeometry([[0.1, 0], [0.12, 0.04], [0.1, 0.16], [0.17, 0.34], [0.19, 0.39], [0, 0.39]].map(([x, y]) => new THREE.Vector2(x, y)), 32).scale(1, 1, 1.18);
    k.put(M.tile, bowl, [0, 0, 0.09]); k.put(M.tile, new THREE.CylinderGeometry(0.195, 0.195, 0.025, 36).scale(1, 1, 1.2), [0, 0.405, 0.08]);
    k.box(M.tile, 0.2, 0.36, 0.2, [0, 0, -d / 2 + 0.14], 0.03);
  },
  washer(k, o, w, h, d) {
    const c = paint(tone(o, '#eee9df'), 0.3);
    k.box(c, w, h, d - 0.02, [0, 0, -0.01], 0.018); k.box(paint('#d2ccbf', 0.35), w - 0.03, 0.12, 0.012, [0, h - 0.145, d / 2 - 0.012], 0.004);
    k.put(chrome(), new THREE.TorusGeometry(0.195, 0.022, 14, 44), [0, 0.42, d / 2 - 0.012]); k.put(paint('#1a1c1f', 0.3), new THREE.CircleGeometry(0.19, 40), [0, 0.42, d / 2 - 0.008]);
    k.rod(M.brass, 0.032, 0.03, [0.2, h - 0.1, d / 2], 0.032, [Math.PI / 2, 0, 0]); k.box(lit(o.id, '#9fd8b0'), 0.1, 0.035, 0.006, [-0.04, h - 0.105, d / 2 - 0.004], 0.002); k.box(c, 0.16, 0.06, 0.008, [-0.2, h - 0.115, d / 2 - 0.004], 0.003);
  },
  fold_table(k, o, w, h, d) {
    cabinet(k, o, w, h, d);
    const cloth = ['#efe8db', '#c4703f', '#7d8f86', '#34507a', '#e2c88f'];
    for (let i = 0; i < 4; i++) k.box(fabric(cloth[i]!), 0.3, 0.035, 0.24, [-w / 2 + 0.22, h + i * 0.036, -0.12], 0.016, [0, (i % 2) * 0.06, 0]);
    for (let i = 0; i < 3; i++) k.box(fabric(cloth[4 - i]!), 0.26, 0.04, 0.22, [w / 2 - 0.2, h + i * 0.041, -0.13], 0.018);
  },
  ironing_board(k, o, w, h, d) {
    const top = new THREE.CapsuleGeometry(d / 2, w - d, 6, 20).rotateZ(Math.PI / 2).scale(1, 0.09, 1);
    k.put(fabric(tone(o, '#c9a27a')), top, [0, h - 0.02, 0]);
    for (const s of [-1, 1]) { k.rod(chrome(), 0.011, 1.14, [0, -0.13, s * 0.09], 0.011, [0, 0, s * 0.72]); k.rod(chrome(), 0.011, 0.34, [s * 0.37, -0.155, 0], 0.011, [Math.PI / 2, 0, 0]); }
k.box(fabric('#8fb0c4'), 0.5, 0.012, d - 0.04, [-0.12, h, 0], 0.005); // the iron itself is in somebody's hand
  },
  basket(k, _o, w, h) {
    const cane = paint('#b98f5f', 0.8);
    k.turned(cane, [[0, 0], [w * 0.38, 0], [w * 0.48, h], [w * 0.45, h], [w * 0.36, 0.02], [0, 0.02]], [0, 0, 0], 28);
    for (let y = 0.04; y < h; y += 0.045) k.put(cane, new THREE.TorusGeometry(w * (0.385 + 0.1 * (y / h)), 0.009, 6, 30), [0, y, 0], [Math.PI / 2, 0, 0]);
    for (const [i, c] of ['#efe8db', '#c4703f', '#34507a'].entries()) k.put(fabric(c), new THREE.SphereGeometry(w * 0.26, 14, 10).scale(1, 0.5, 0.9), [Math.sin(i * 2.1) * w * 0.14, h - 0.02, Math.cos(i * 2.1) * w * 0.14]);
  },
  wardrobe(k, o, w, h, d) {
    const m = wood(o), n = Math.max(2, Math.round(w / 0.55)), door = w / n;
    k.box(m, w, h, d - 0.03, [0, 0, -0.015], 0.008); k.box(m, w + 0.03, 0.035, d + 0.02, [0, h - 0.03, 0], 0.008);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + door * (i + 0.5);
      k.box(m, door - 0.01, h - 0.16, 0.022, [x, 0.09, d / 2 - 0.02], 0.004);
      k.box(paint('#d9c29a', 0.9), door - 0.14, h - 0.62, 0.006, [x, 0.44, d / 2 - 0.007], 0.002); // cane panels
      for (const e of [-1, 1]) k.box(m, 0.012, h - 0.62, 0.014, [x + e * (door / 2 - 0.07), 0.44, d / 2 - 0.007], 0.002);
      k.rod(M.brass, 0.007, 0.2, [x + (i % 2 ? -1 : 1) * (door / 2 - 0.035), 1.0, d / 2 + 0.018]);
    }
  },
  dresser(k, o, w, h, d) {
    const m = wood(o);
    legs(k, m, w, d, 0.16); k.box(m, w, h - 0.16, d - 0.02, [0, 0.16, -0.01], 0.01);
    for (let c = 0; c < 2; c++) for (let r = 0; r < 3; r++) { const y = 0.185 + r * ((h - 0.2) / 3), x = (c - 0.5) * (w / 2); k.box(m, w / 2 - 0.025, (h - 0.2) / 3 - 0.014, 0.016, [x, y, d / 2 - 0.014], 0.004); k.put(M.brass, new THREE.SphereGeometry(0.012, 12, 8), [x, y + 0.085, d / 2 + 0.006]); }
    k.put(M.brass, new THREE.TorusGeometry(0.245, 0.012, 10, 48), [0, h + 0.31, -d / 2 + 0.06]); k.put(M.mirror, new THREE.CircleGeometry(0.24, 48), [0, h + 0.31, -d / 2 + 0.064]); k.box(M.brass, 0.12, 0.06, 0.05, [0, h, -d / 2 + 0.06], 0.01);
    for (const [i, c] of ['#c4455a', '#e8c98a', '#7d8f86', '#34507a'].entries()) k.rod(paint(c, 0.25), 0.018 + (i % 2) * 0.008, 0.07 + (i % 3) * 0.025, [w / 2 - 0.12 - i * 0.065, h, -0.06 + (i % 2) * 0.05]);
  },
  mirror(k, o, w, h, d) {
    const m = wood(o), t = 0.045;
    if (w > 3) { k.box(M.brass, w, 0.03, d, [0, 0.12, 0], 0.004); k.box(M.brass, w, 0.03, d, [0, h - 0.03, 0], 0.004); for (let x = -w / 2; x <= w / 2 + 0.01; x += w / 4) k.box(M.brass, 0.012, h - 0.12, d, [x, 0.12, 0], 0.002); }
    else { k.box(m, w, t, d, [0, 0.05, 0], 0.01); k.box(m, w, t, d, [0, h - t, 0], 0.01); for (const x of [-1, 1]) k.box(m, t, h - 0.05, d, [x * (w / 2 - t / 2), 0.05, 0], 0.01); }
    k.box(paint('#6f6257', 0.9), w - 0.02, h - 0.14, 0.012, [0, 0.1, -d / 2 + 0.008], 0.002);
    k.put(M.mirror, new THREE.PlaneGeometry(w - t, h - 0.11), [0, 0.05 + (h - 0.05) / 2, -d / 2 + 0.018]);
  },
  armchair(k, o, w, h, d) {
    const c = fabric(tone(o, '#5e7a5a'));
    legs(k, M.walnut, w, d, 0.16, 0.013); k.box(c, w - 0.04, 0.16, d - 0.05, [0, 0.14, 0], 0.05);
    k.box(c, w - 0.28, 0.16, d - 0.22, [0, 0.28, 0.07], 0.065); k.box(c, w - 0.2, h - 0.28, 0.19, [0, 0.28, -d / 2 + 0.13], 0.09, [-0.16, 0, 0]);
    for (const x of [-1, 1]) k.box(c, 0.15, 0.44, d - 0.08, [x * (w / 2 - 0.08), 0.16, 0.01], 0.07);
    k.box(fabric('#e2c88f'), 0.34, 0.3, 0.1, [0, 0.45, -0.1], 0.05, [-0.3, 0, 0.06]);
  },
  bench(k, o, w, h, d) {
    const m = wood(o);
    legs(k, m, w, d, h - 0.1, 0.017); k.box(m, w, 0.045, d, [0, h - 0.13, 0], 0.01); k.box(fabric(tone(o, '#c4703f')), w - 0.03, 0.085, d - 0.03, [0, h - 0.085, 0], 0.036);
  },
  mandir(k, o, w, h, d) {
    const m = wood(o), base = 0.72;
    k.box(m, w, base, d, [0, 0, 0], 0.01); k.box(m, w + 0.06, 0.05, d + 0.05, [0, base - 0.02, 0], 0.012);
    for (const x of [-1, 1]) { k.box(m, w / 2 - 0.05, base - 0.16, 0.016, [x * w / 4, 0.08, d / 2], 0.004); for (let i = 0; i < 3; i++) k.put(M.brass, new THREE.TorusGeometry(0.05, 0.006, 8, 24), [x * w / 4, 0.24 + i * 0.13, d / 2 + 0.01]); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.turned(m, [[0, 0], [0.045, 0], [0.045, 0.05], [0.024, 0.09], [0.032, 0.28], [0.022, 0.46], [0.045, 0.52], [0.045, 0.58], [0, 0.58]], [x * (w / 2 - 0.09), base + 0.03, z * (d / 2 - 0.08)], 18);
    k.box(m, w - 0.08, 0.62, 0.02, [0, base + 0.02, -d / 2 + 0.05], 0.004); k.box(paint('#e8c98a', 0.35, 0.6), w - 0.3, 0.5, 0.008, [0, base + 0.07, -d / 2 + 0.066], 0.003);
    k.put(m, new THREE.TorusGeometry(w / 2 - 0.16, 0.022, 8, 36, Math.PI), [0, base + 0.42, d / 2 - 0.08], [0, 0, 0]);
    k.box(m, w + 0.02, 0.05, d + 0.02, [0, base + 0.6, 0], 0.012);
    for (const [i, s] of [1, 0.78, 0.55, 0.32].entries()) k.box(m, (w - 0.1) * s, 0.09, (d - 0.06) * s, [0, base + 0.65 + i * 0.09, 0], 0.03);
    k.turned(M.brass, [[0, 0], [0.05, 0], [0.06, 0.03], [0.025, 0.07], [0.032, 0.1], [0.006, 0.15], [0, 0.17]], [0, base + 1.0, 0]);
    k.box(M.oak, 0.3, 0.36, 0.016, [0, base + 0.1, -d / 2 + 0.09], 0.006, [-0.08, 0, 0]); k.box(paint('#f6ecd6', 0.9), 0.24, 0.3, 0.004, [0, base + 0.13, -d / 2 + 0.103], 0.001, [-0.08, 0, 0]); // the couple's own picture goes here
    k.turned(M.brass, [[0, 0], [0.13, 0], [0.15, 0.012], [0.146, 0.016], [0, 0.01]], [0, base + 0.03, 0.1], 36);
    k.turned(M.brass, [[0, 0], [0.026, 0], [0.012, 0.02], [0.045, 0.04], [0.052, 0.055], [0.044, 0.052], [0, 0.036]], [0, base + 0.042, 0.1]);
    k.put(lit(o.id, '#ffb347'), new THREE.SphereGeometry(0.012, 12, 14).scale(1, 2.2, 1), [0, base + 0.118, 0.1]);
    k.turned(M.brass, [[0, 0.09], [0.006, 0.075], [0.03, 0.05], [0.036, 0.018], [0.048, 0], [0, 0.005]], [0.28, base + 0.42, d / 2 - 0.08]); k.rod(M.brass, 0.003, 0.1, [0.28, base + 0.5, d / 2 - 0.08]);
    const r = dice(3); for (let i = 0; i < 26; i++) { const a = r() * 6.3, q = 0.09 + r() * 0.045; k.put(paint(['#e8903a', '#f2c14e', '#c4455a'][i % 3]!, 0.8), new THREE.SphereGeometry(0.014, 8, 6).scale(1, 0.6, 1), [Math.cos(a) * q, base + 0.052, 0.1 + Math.sin(a) * q]); }
    k.rod(M.brass, 0.02, 0.05, [-0.32, base + 0.03, 0.1]); for (const e of [-1, 0, 1]) k.rod(paint('#7a4a34', 0.9), 0.0018, 0.22, [-0.32 + e * 0.01, base + 0.07, 0.1], 0.0018, [0, 0, e * -0.12]);
  },
  whiteboard(k, _o, w, h, d) {
    const y = 0.8, b = h - y;
    k.box(chrome(), w, b, d * 0.5, [0, y, -d / 4], 0.006); k.box(paint('#fbfaf6', 0.22), w - 0.05, b - 0.05, 0.008, [0, y + 0.025, 0.004], 0.002); k.box(chrome(), w * 0.6, 0.015, 0.05, [0, y - 0.01, d / 2], 0.004);
    for (const [i, c] of ['#34507a', '#c4455a', '#4f7a45'].entries()) { k.rod(paint(c, 0.5), 0.008, 0.12, [-0.18 + i * 0.16, y - 0.046, d / 2 + 0.004], 0.008, [0, 0, Math.PI / 2]); for (let j = 0; j < 3; j++) k.box(paint(c, 0.8), 0.12 + ((i * 5 + j * 3) % 4) * 0.05, 0.008, 0.002, [-w / 3 + i * (w / 3.2), y + b - 0.2 - j * 0.1, 0.009], 0.0005); }
  },
  shoe_rack(k, o, w, h, d) {
    const m = wood(o), rows = Math.round(h / 0.27), step = (h - 0.05) / rows, r = dice(5), col = ['#2c2825', '#7d4f33', '#f0eadf', '#c4455a', '#34507a', '#c79a4b'];
    for (const x of [-1, 1]) k.box(m, 0.024, h, d, [x * (w / 2 - 0.012), 0, 0], 0.005);
    for (let i = 0; i <= rows; i++) k.box(m, w - 0.03, 0.02, d - 0.02, [0, 0.03 + i * step - (i === rows ? 0.0 : 0), 0], 0.004);
    for (let i = 0; i < rows; i++) for (let x = -w / 2 + 0.16; x < w / 2 - 0.1; x += 0.27) {
      if (r() < 0.18) continue;
      const c = paint(col[Math.floor(r() * 6)]!, 0.5), sole = paint('#e6ddcc', 0.8);
      for (const s of [-0.048, 0.048]) { k.box(sole, 0.078, 0.016, 0.25, [x + s, 0.05 + i * step, 0.01], 0.008); k.put(c, new THREE.SphereGeometry(0.04, 12, 8).scale(1, 0.85, 1.7), [x + s, 0.085 + i * step, 0.06]); k.box(c, 0.07, 0.075, 0.12, [x + s, 0.062 + i * step, -0.05], 0.03); }
    }
  },
  plant(k, o, _w, h) { potted(k, tone(o, '#c8714d'), h, Math.round(Math.abs(o.at[0] * 31 + o.at[2] * 17)) + 3); },
  planter(k, o, w, h, d) {
    const c = paint(tone(o, '#c8714d'), 0.75), r = dice(9), green = paint('#4f7a45', 0.7);
    k.box(c, w, 0.34, d, [0, 0.14, 0], 0.02); legs(k, M.walnut, w, d, 0.15); k.box(paint('#4a3426', 1), w - 0.06, 0.02, d - 0.06, [0, 0.465, 0], 0.002);
    for (let i = 0; i < 46; i++) {
      const x = (r() - 0.5) * (w - 0.16), z = (r() - 0.5) * (d - 0.14), y = 0.58 + r() * (h - 0.64);
      k.rod(green, 0.004, y - 0.47, [x, 0.47, z], 0.003, undefined, 5); k.put(green, new THREE.SphereGeometry(0.05, 7, 5).scale(1, 0.35, 0.6), [x + 0.03, 0.5 + (y - 0.5) * 0.5, z], [0, r() * 6, 0.4]);
      k.put(paint(['#c4455a', '#e8903a', '#f2e4b6', '#b57fb0'][i % 4]!, 0.7), new THREE.IcosahedronGeometry(0.028 + r() * 0.012, 1).scale(1, 0.7, 1), [x, y, z]);
    }
    k.turned(chrome(), [[0, 0], [0.07, 0], [0.08, 0.13], [0.05, 0.15], [0.05, 0.14], [0, 0.13]], [w / 2 - 0.12, 0, d / 2 + 0.02]);
  },
  piano(k, o, w, h, d) {
    const m = wood(o), body = 0.36, back = -d / 2 + body / 2, y = 0.68;
    k.box(m, w, h, body, [0, 0, back], 0.012); k.box(m, w + 0.04, 0.03, body + 0.05, [0, h - 0.02, back], 0.01);
    k.box(m, w, 0.05, 0.3, [0, y - 0.05, back + body / 2 + 0.13], 0.01); for (const x of [-1, 1]) { k.box(m, 0.06, 0.12, 0.3, [x * (w / 2 - 0.03), y - 0.03, back + body / 2 + 0.13], 0.012); k.rod(m, 0.025, y - 0.05, [x * (w / 2 - 0.07), 0, back + body / 2 + 0.22], 0.034); }
    const n = 45, kw = (w - 0.14) / n, z = back + body / 2 + 0.14; // 45 white keys, black ones in twos and threes
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.07 + kw * (i + 0.5); k.box(paint('#f7f2e6', 0.25), kw - 0.0015, 0.02, 0.15, [x, y, z + 0.02], 0.003); if ([0, 1, 3, 4, 5].includes(i % 7) && i < n - 1) k.box(paint('#1b1a1a', 0.3), kw * 0.55, 0.026, 0.095, [x + kw / 2, y + 0.008, z - 0.01], 0.003); }
    k.box(m, 0.5, 0.26, 0.012, [0, y + 0.13, back + body / 2 + 0.03], 0.004, [-0.2, 0, 0]); for (const x of [-0.1, 0.1]) k.box(paint('#fbf6ea', 0.9), 0.18, 0.23, 0.003, [x, y + 0.15, back + body / 2 + 0.045], 0.001, [-0.2, 0, 0]);
    k.box(fabric('#7d2f45'), 0.6, 0.06, 0.32, [0, 0.42, d / 2 - 0.2], 0.026); for (const x of [-1, 1]) for (const s of [-1, 1]) k.rod(m, 0.014, 0.42, [x * 0.25, 0, d / 2 - 0.2 + s * 0.11], 0.02);
    for (const x of [-0.05, 0.05]) k.box(M.brass, 0.03, 0.012, 0.09, [x, 0.05, back + body / 2 + 0.05], 0.005);
  },
  easel(k, o, w, h) {
    const m = wood(o);
    for (const x of [-1, 1]) k.box(m, 0.035, h, 0.02, [x * (w / 2 - 0.12), 0, -0.02], 0.004, [-0.12, 0, x * 0.1]);
    k.box(m, 0.03, h - 0.1, 0.02, [0, 0, -0.18], 0.004, [0.2, 0, 0]); k.box(m, w - 0.04, 0.03, 0.09, [0, 0.72, 0.06], 0.006); k.box(m, w - 0.3, 0.03, 0.03, [0, h - 0.18, -0.09], 0.004);
    k.box(paint('#fbf6ea', 0.95), w - 0.06, 0.72, 0.022, [0, 0.76, -0.01], 0.003, [-0.12, 0, 0]);
    const r = dice(21); for (let i = 0; i < 26; i++) k.put(paint(['#c4703f', '#34507a', '#e2c88f', '#7d2f45', '#5e7a5a'][i % 5]!, 0.8), new THREE.CircleGeometry(0.03 + r() * 0.055, 14).scale(1.6, 0.5, 1), [(r() - 0.5) * 0.42, 0.98 + r() * 0.32, 0.019 - r() * 0.0 - 0.0], [-0.12, 0, r() * 0.6 - 0.3]);
    for (const [i, c] of ['#c4703f', '#34507a', '#e2c88f'].entries()) k.rod(paint(c, 0.4), 0.02, 0.05, [-0.2 + i * 0.07, 0.75, 0.08]);
  },
  mats(k) { for (const [x, c] of [[-0.45, '#7d6a9a'], [0.45, '#5e8a80']] as const) { k.box(fabric(c), 0.64, 0.012, 1.78, [x, 0, 0], 0.005); k.box(paint('#f0e6d2', 0.9), 0.44, 0.0124, 0.01, [x, 0, 0.7], 0.001); } },
  pet_house(k, o, w, h, d) {
    const m = wood(o), roof = paint(tone(o, '#a5573c'), 0.7), wallH = h - 0.32;
    for (let i = 0; i < 5; i++) { const y = 0.03 + i * (wallH / 5), ph = wallH / 5 - 0.004; for (const x of [-1, 1]) k.box(m, 0.03, ph, d - 0.1, [x * (w / 2 - 0.06), y, 0], 0.006); k.box(m, w - 0.1, ph, 0.03, [0, y, -d / 2 + 0.06], 0.006); for (const x of [-1, 1]) k.box(m, (w - 0.1) / 2 - 0.2, ph, 0.03, [x * ((w - 0.1) / 4 + 0.1), y, d / 2 - 0.06], 0.006); }
    k.put(m, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2 + 0.05, 0), new THREE.Vector2(w / 2 - 0.05, 0), new THREE.Vector2(0, 0.28)]), { depth: 0.03, bevelEnabled: false }), [0, wallH, d / 2 - 0.075]); k.put(m, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2 + 0.05, 0), new THREE.Vector2(w / 2 - 0.05, 0), new THREE.Vector2(0, 0.28)]), { depth: 0.03, bevelEnabled: false }), [0, wallH, -d / 2 + 0.045]);
    for (const x of [-1, 1]) k.box(roof, 0.56, 0.03, d + 0.02, [x * w / 4, wallH + 0.125, 0], 0.008, [0, 0, x * -0.6]);
    k.box(m, w - 0.06, 0.03, d - 0.06, [0, 0, 0], 0.004); k.put(fabric('#e2c88f'), new THREE.TorusGeometry(0.22, 0.07, 10, 26).scale(1, 1, 0.8), [0, 0.08, 0], [Math.PI / 2, 0, 0]); k.rod(fabric('#efe0bd'), 0.22, 0.05, [0, 0.035, 0]);
  },
  bowls(k) { for (const [x, c, f] of [[-0.16, '#c4703f', '#7a4e30'], [0.16, '#34507a', '#9fc4cf']] as const) { k.turned(paint(c, 0.35), [[0, 0], [0.12, 0], [0.1, 0.055], [0.09, 0.055], [0.07, 0.015], [0, 0.015]], [x, 0, 0], 30); k.put(paint(f, f === '#9fc4cf' ? 0.05 : 0.95), new THREE.CircleGeometry(0.084, 28), [x, 0.042, 0], [-Math.PI / 2, 0, 0]); } },
  swing(k, o, w, h, d) {
    const m = wood(o), seat = 0.42;
    for (const x of [-1, 1]) { for (const z of [-1, 1]) k.rod(m, 0.028, h + 0.06, [x * (w / 2 - 0.03), -0.02, z * 0.2], 0.022, [z * -0.2, 0, 0]); k.box(m, 0.04, 0.05, d - 0.2, [x * (w / 2 - 0.03), 0.4, 0], 0.01); }
    k.rod(m, 0.032, w, [0, h - w / 2, 0], 0.032, [0, 0, Math.PI / 2]);
    k.box(m, w - 0.34, 0.04, 0.56, [0, seat - 0.02, 0.02], 0.012); k.box(fabric(tone(o, '#c4455a')), w - 0.38, 0.09, 0.52, [0, seat + 0.01, 0.02], 0.04);
    k.box(m, w - 0.34, 0.05, 0.03, [0, 0.92, -0.27], 0.01); for (let i = 0; i < 9; i++) k.rod(m, 0.009, 0.5, [-(w - 0.44) / 2 + i * ((w - 0.44) / 8), seat + 0.02, -0.255], 0.009, [-0.03, 0, 0]);
    for (const x of [-1, 1]) { k.box(m, 0.05, 0.035, 0.5, [x * (w / 2 - 0.2), 0.66, 0], 0.012); for (const z of [-0.22, 0.24]) k.rod(M.brass, 0.007, h - seat - 0.02, [x * (w / 2 - 0.2), seat, z], 0.007, [z > 0 ? -0.13 : 0.12, 0, 0]); }
    for (const [x, c] of [[-0.42, '#e2c88f'], [0.42, '#e8903a']] as const) k.box(fabric(c), 0.34, 0.32, 0.12, [x, 0.52, -0.16], 0.055, [-0.2, 0, 0]);
  },
  telescope(k, _o, _w, h) {
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5; k.put(M.walnut, new THREE.CylinderGeometry(0.016, 0.012, h - 0.24, 10), [Math.sin(a) * 0.15, (h - 0.3) / 2, Math.cos(a) * 0.15], [Math.cos(a) * -0.26, 0, Math.sin(a) * 0.26]); }
    k.rod(M.brass, 0.035, 0.1, [0, h - 0.34, 0]); const tilt: [number, number, number] = [Math.PI / 2 - 0.35, 0, 0];
    k.put(paint('#f0eadf', 0.3), new THREE.CylinderGeometry(0.055, 0.055, 0.72, 28), [0, h - 0.18, 0.08], tilt); k.put(M.brass, new THREE.CylinderGeometry(0.064, 0.064, 0.07, 28), [0, h - 0.063, 0.4], tilt); k.put(M.brass, new THREE.CylinderGeometry(0.03, 0.026, 0.18, 20), [0, h - 0.33, -0.33], tilt);
  },
  toaster(k, o, w, h, d) {
    cabinet(k, o, w, h, d);
    k.box(paint('#7d8f86', 0.25, 0.2), 0.3, 0.19, 0.18, [0.22, h, -0.12], 0.05); for (const z of [-0.04, 0.04]) { k.box(dark(), 0.22, 0.004, 0.028, [0.22, h + 0.188, -0.12 + z], 0.001); k.box(paint('#d9a35c', 0.9), 0.12, 0.07, 0.014, [0.22, h + 0.14, -0.12 + z], 0.006); } k.box(dark(), 0.014, 0.03, 0.05, [0.375, h + 0.11, -0.12], 0.005);
    k.rod(M.oak, 0.13, 0.018, [-0.22, h, -0.06], 0.13, undefined, 32); k.box(paint('#c98f4f', 0.85), 0.2, 0.09, 0.1, [-0.22, h + 0.018, -0.06], 0.04, [0, 0.4, 0]);
    k.rod(paint('#c4455a', 0.15), 0.032, 0.08, [-0.02, h, -0.18]); k.rod(M.brass, 0.034, 0.014, [-0.02, h + 0.08, -0.18]);
  },
  rack(k, _o, w, h, d) {
    const r = dice(Math.round(w * 10)), col = ['#b98f5f', '#7d8f86', '#c4703f', '#e2d6c2', '#34507a'];
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(M.iron, 0.03, h, 0.03, [x * (w / 2 - 0.02), 0, z * (d / 2 - 0.02)], 0.003);
    for (let i = 0; i < 4; i++) {
      const y = 0.12 + i * ((h - 0.2) / 3); k.box(M.oak, w - 0.02, 0.025, d, [0, y, 0], 0.004);
      if (i === 3) continue;
      for (let x = -w / 2 + 0.1; x < w / 2 - 0.32;) { const bw = 0.18 + r() * 0.2, bh = 0.16 + r() * 0.22, c = col[Math.floor(r() * 5)]!; if (r() < 0.3) { for (let j = 0; j < 2; j++) { k.rod(paint(c, 0.3), 0.055, 0.17, [x + 0.07 + j * 0.13, y + 0.025, 0.02]); k.rod(M.brass, 0.057, 0.02, [x + 0.07 + j * 0.13, y + 0.195, 0.02]); } x += 0.3; } else { k.box(paint(c, 0.85), bw, bh, d - 0.12, [x + bw / 2, y + 0.025, 0], 0.012); k.box(paint('#f6ecd6', 0.9), 0.09, 0.05, 0.004, [x + bw / 2, y + bh * 0.5, d / 2 - 0.058], 0.001); x += bw + 0.04; } }
    }
  },
  switch(k, _o, w, h, d) { k.box(paint('#f7f1e4', 0.4), w, 0.13, d * 0.5, [0, h - 0.14, 0], 0.006); k.box(paint('#fffaf0', 0.3), w * 0.45, 0.05, d * 0.6, [0, h - 0.1, 0.006], 0.004, [0.12, 0, 0]); },
  curtain() { /* cloth that moves, see Windows.tsx */ },
  picture(k, o, w, h, d) {
    const y = 1.55 - h / 2, z = 0, r = dice(Math.round(o.at[0] * 13 + 7)), base = tone(o, '#c4703f'), ink = ['#e2c88f', '#34507a', '#f2e4d0', '#7d2f45', '#5e7a5a', base];
    k.box(M.walnut, w, h, d, [0, y, z], 0.008); k.box(paint('#f6efe0', 0.95), w - 0.07, h - 0.07, 0.006, [0, y + 0.035, d / 2], 0.001);
    const iw = w - 0.2, ih = h - 0.2, y0 = y + 0.1, zz = d / 2 + 0.0045; // hills under a sun, in the couple's colours
    k.put(paint(base, 0.9), new THREE.PlaneGeometry(iw, ih), [0, y0 + ih / 2, zz]);
    k.put(paint(ink[0]!, 0.9), new THREE.CircleGeometry(Math.min(iw, ih) * 0.17, 32), [(r() - 0.5) * iw * 0.5, y0 + ih * 0.7, zz + 0.0006]);
    for (let i = 0; i < 3; i++) { const s = new THREE.Shape(), a = r() * 6, t = ih * (0.5 - i * 0.15); s.moveTo(-iw / 2, 0); for (let j = 0; j <= 16; j++) s.lineTo(-iw / 2 + (iw * j) / 16, t + Math.sin(a + j * 0.42) * ih * 0.07); s.lineTo(iw / 2, 0); k.put(paint(ink[1 + ((i + Math.floor(o.at[0])) % 4)]!, 0.9), new THREE.ShapeGeometry(s), [0, y0, zz + 0.0012 + i * 0.0006]); }
  },
} satisfies Partial<Record<ModelKind, Make>>;
