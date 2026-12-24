import { GOAL, RIM, SPOT, type ModelKind } from '@s2t/shared';
import * as THREE from 'three';
import type { Kit, Make } from './kit';
import { M, fabric, lit, net, paint } from './materials';

const line = () => paint('#f4f1e6', 0.85), steel = () => paint('#e9ecec', 0.3, 0.2);
/** A painted line on the floor, `w` by `d`. */
const stripe = (k: Kit, x: number, z: number, w: number, d: number, m = line()) => { k.box(m, w, 0.0012, d, [x, 0.006, z], 0); };
const bow = (k: Kit, x: number, z: number, r: number, from: number, to: number) => { k.put(line(), new THREE.RingGeometry(r - 0.025, r + 0.025, 64, 1, from, to - from).rotateX(-Math.PI / 2), [x, 0.0075, z]); };

/** Both floors lie with their front towards east: local z runs along the room, local x across it. */
export const PLAY = {
  turf(k, o, w, h, d) {
    const z = (x: number) => x - o.at[0]; // from a place in the house to one on the pitch
    for (let i = 0; i < 6; i++) k.box(fabric(i % 2 ? '#4f8a4a' : '#5a9853'), w, h, d / 6, [0, 0, -d / 2 + (d / 6) * (i + 0.5)], 0);
    for (const s of [-1, 1]) stripe(k, s * (w / 2 - 0.12), 0, 0.05, d - 0.2);
    stripe(k, 0, z(GOAL.x), w - 0.2, 0.05); stripe(k, 0, d / 2 - 0.12, w - 0.2, 0.05); stripe(k, 0, z(23.4), w - 0.2, 0.05);
    k.rod(line(), 0.07, 0.0015, [0, 0.006, z(SPOT.x)], 0.07, undefined, 28); bow(k, 0, z(23.4), 0.8, Math.PI, Math.PI * 2);
  },
  court(k, o, w, h, d) {
    const z = (x: number) => x - o.at[0], floor = paint('#c98a54', 0.45), key = paint('#a5432f', 0.5);
    k.box(floor, w, h, d, [0, 0, 0], 0); k.box(key, 1.9, 0.0012, 36.6 - 32, [0, h, z(34.3)], 0);
    for (const s of [-1, 1]) { stripe(k, s * (w / 2 - 0.12), 0, 0.05, d - 0.2); stripe(k, s * 0.95, z(34.3), 0.05, 4.6); }
    stripe(k, 0, z(32), 1.95, 0.05); stripe(k, 0, d / 2 - 0.12, w - 0.2, 0.05); stripe(k, 0, -d / 2 + 0.12, w - 0.2, 0.05); bow(k, 0, z(32), 0.92, 0, Math.PI);
    const a = Math.asin((w / 2 - 0.12) / 5.2); bow(k, 0, z(RIM.x), 5.2, Math.PI / 2 - a, Math.PI / 2 + a);
  },
  goal(k, _o, w, h, d) {
    const r = 0.045, x = w / 2 - r, front = d / 2 - r, back = -d / 2 + 0.03, m = steel(), top = 0.32, slope = Math.hypot(h, d - top);
    for (const s of [-1, 1]) {
      k.rod(m, r, h - r, [s * x, 0, front], r, undefined, 20); k.put(m, new THREE.SphereGeometry(r, 18, 12), [s * x, h - r, front]);
      k.put(m, new THREE.CylinderGeometry(0.018, 0.018, d - 0.05, 10), [s * x, 0.02, 0], [Math.PI / 2, 0, 0]);
      const side = new THREE.Shape([new THREE.Vector2(front, 0), new THREE.Vector2(front, h - r), new THREE.Vector2(front - top, h - r), new THREE.Vector2(back, 0)]);
      k.put(net(), new THREE.ShapeGeometry(side), [s * x, 0, 0], [0, -Math.PI / 2, 0]);
    }
    k.put(m, new THREE.CylinderGeometry(r, r, w - 2 * r, 20), [0, h - r, front], [0, 0, Math.PI / 2]); k.put(m, new THREE.CylinderGeometry(0.018, 0.018, w - 0.08, 10), [0, 0.02, back], [0, 0, Math.PI / 2]);
    k.put(net(), new THREE.PlaneGeometry(w - 0.09, top), [0, h - r, front - top / 2], [Math.PI / 2, 0, 0]);
    k.put(net(), new THREE.PlaneGeometry(w - 0.09, slope * 0.985), [0, (h - r) / 2, (front - top + back) / 2], [Math.atan2(front - top - back, h - r), 0, 0]);
  },
  hoop(k, o, w, h) {
    const y = RIM.y - o.at[1], face = RIM.board - o.at[0], z = -face, ring = z + (RIM.board - RIM.x); // the board is behind, the ring in front
    k.box(paint('#f3f1ea', 0.25), w, h, 0.03, [0, 0, z - 0.02], 0.01);
    for (const [bw, bh, x, by] of [[w, 0.03, 0, 0], [w, 0.03, 0, h - 0.03], [0.03, h, -w / 2 + 0.015, 0], [0.03, h, w / 2 - 0.015, 0], [0.5, 0.025, 0, 0.18], [0.5, 0.025, 0, 0.5], [0.025, 0.34, -0.24, 0.18], [0.025, 0.34, 0.24, 0.18]] as const) k.box(paint('#a5432f', 0.5), bw, bh, 0.006, [x, by, z - 0.003], 0.001);
    k.put(paint('#d9572b', 0.35, 0.3), new THREE.TorusGeometry(RIM.r, 0.011, 10, 48).rotateX(Math.PI / 2), [0, y, ring]);
    k.box(paint('#d9572b', 0.35, 0.3), 0.14, 0.012, RIM.board - RIM.x - RIM.r, [0, y - 0.006, z + (RIM.board - RIM.x - RIM.r) / 2], 0.002);
    for (const s of [-1, 1]) k.box(M.iron, 0.04, 0.04, 0.12, [s * 0.3, 0.3, z - 0.09], 0.004);
  },
  film_screen(k, _o, w, h, d) { k.box(paint('#f1ece0', 0.5), w + 0.12, 0.1, d, [0, h, 0], 0.03); k.rod(M.brass, 0.0025, 0.34, [w / 2 + 0.03, h - 0.34, 0.03]); k.put(M.brass, new THREE.SphereGeometry(0.012, 12, 8), [w / 2 + 0.03, h - 0.35, 0.03]); },
  projector(k, o, w, h, d) { k.rod(M.iron, 0.012, h - 0.11, [0, 0.11, 0]); k.box(paint('#ece6da', 0.4), w, 0.11, d, [0, 0, 0], 0.025); k.put(M.iron, new THREE.CylinderGeometry(0.036, 0.036, 0.03, 28), [-0.07, 0.055, d / 2 + 0.01], [Math.PI / 2, 0, 0]); k.put(lit(o.id, '#26323a'), new THREE.CircleGeometry(0.028, 28), [-0.07, 0.055, d / 2 + 0.0265]); for (let i = 0; i < 5; i++) k.box(paint('#3b3b40'), 0.09, 0.006, 0.004, [0.07, 0.025 + i * 0.013, d / 2], 0.001); },
  scoreboard(k, _o, w, h, d) { k.box(M.walnut, w, h, d - 0.01, [0, 0, -0.005], 0.012); k.box(paint('#14161a', 0.35), w - 0.07, h - 0.07, 0.006, [0, 0.035, d / 2 - 0.008], 0.002); },
} satisfies Partial<Record<ModelKind, Make>>;
