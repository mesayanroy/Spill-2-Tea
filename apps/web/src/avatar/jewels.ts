import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fabric, paint } from '../house/materials';
import type { Rig } from './rig';

type V3 = THREE.Vector3;
const v = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = v(0, 1, 0), AHEAD = v(0, 0, 1);
const silver = () => paint('#c8ccd0', 0.25, 1), gold = () => paint('#d8ac4a', 0.28, 1);
const CLEAR = new THREE.MeshStandardMaterial({ name: 'clear lens', color: '#ffffff', roughness: 0.05, transparent: true, opacity: 0.05, depthWrite: false });
/** Triangles of the body as it stands in the rest pose, with the bone that moves each most. */
type Skin = { pos: Float32Array; bone: string[]; uv: Float32Array; head: Uint8Array };

/**
 * Things worn on the body. Nothing is placed by hand for one avatar: every piece feels for the surface with rays
 * in the rest pose, so it fits whoever wears it, and is then fastened to the nearest bone.
 */
export class Jewels {
  private skin: Skin;
  private on = new Map<string, THREE.Object3D>();

  constructor(private rig: Rig, meshes: readonly THREE.SkinnedMesh[], private headLayer: number) {
    const pos: number[] = [], bone: string[] = [], uvs: number[] = [], head: number[] = [], p = v();
    for (const m of meshes) {
      const g = m.geometry, n = g.attributes.position!.count, at = new Float32Array(n * 3), main: string[] = [], j = g.attributes.skinIndex!, w = g.attributes.skinWeight!, uv = g.attributes.uv!, isHead = /_head/i.test((m.material as THREE.Material).name) ? 1 : 0;
      for (let i = 0; i < n; i++) {
        m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld).toArray(at, i * 3);
        let k = 0; for (let q = 1; q < 4; q++) if (w.getComponent(i, q) > w.getComponent(i, k)) k = q;
        main.push(m.skeleton.bones[j.getComponent(i, k)]!.name.replaceAll('_', ' '));
      }
      const idx = g.index!;
      for (let t = 0; t < idx.count; t += 3) {
        for (let c = 0; c < 3; c++) { const i = idx.getX(t + c); pos.push(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!); uvs.push(uv.getX(i), uv.getY(i)); }
        bone.push(main[idx.getX(t)]!); head.push(isHead);
      }
    }
    this.skin = { pos: new Float32Array(pos), bone, uv: new Float32Array(uvs), head: new Uint8Array(head) };
  }

  /** How far out the body reaches from a point inside it, or `or` when there is nothing that way. */
  private out(from: V3, dir: V3, of: RegExp, or: number, most = 0.6): number {
    const { pos, bone } = this.skin, a = v(), b = v(), c = v(), ray = new THREE.Ray(from, dir.clone().normalize()), hit = v();
    let far = -1;
    for (let t = 0; t < bone.length; t++) {
      if (!of.test(bone[t]!)) continue;
      a.fromArray(pos, t * 9); b.fromArray(pos, t * 9 + 3); c.fromArray(pos, t * 9 + 6);
      if (ray.intersectTriangle(a, b, c, false, hit)) { const d = hit.distanceTo(from); if (d > far && d < most) far = d; }
    }
    return far < 0 ? or : far;
  }
  /** The place on the head that shows this point of its texture. All heads share one layout. */
  private spot(x: number, y: number): V3 {
    const { uv, pos, head } = this.skin;
    let best = Infinity, at = 0;
    for (let i = 0; i < uv.length / 2; i++) if (head[Math.floor(i / 3)]) { const d = (uv[i * 2]! - x) ** 2 + (uv[i * 2 + 1]! - y) ** 2; if (d < best) { best = d; at = i; } }
    return v().fromArray(pos, at * 3);
  }
  /** Points around an axis, resting on the surface. */
  private ring(at: V3, axis: V3, from: V3, n: number, of: RegExp, gap: number, or: number, lift: (a: number) => number = () => 0, most = 0.3): V3[] {
    const y = axis.clone().normalize(), z = from.clone().addScaledVector(y, -from.dot(y)).normalize(), x = v().crossVectors(y, z);
    return Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2, dir = z.clone().multiplyScalar(Math.cos(a)).addScaledVector(x, Math.sin(a)), o = at.clone().addScaledVector(y, lift(a));
      return o.addScaledVector(dir, this.out(o, dir, of, or, most) + gap);
    });
  }
  private tube(p: V3[], r: number, mat: THREE.Material, closed = true) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p, closed), p.length * 4, r, 8, closed);
    return new THREE.Mesh(g, mat);
  }
  /** A soft band along a line: `wide` metres across, `thick` metres deep, lying on whatever is under it. */
  private band(p: V3[], centre: V3, wide: number, thick: number, mat: THREE.Material, closed = true, folds = 0) {
    const curve = new THREE.CatmullRomCurve3(p, closed), N = p.length * 4, K = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
      const at = curve.getPointAt(i / N), t = curve.getTangentAt(i / N), out = at.clone().sub(centre), long = i / N; out.addScaledVector(t, -out.dot(t)).normalize();
      const side = v().crossVectors(t, out), swell = 1 + folds * 0.35 * Math.sin(long * 31) + folds * 0.2 * Math.sin(long * 67 + 1);
      for (let k = 0; k <= K; k++) { const a = (k / K) * Math.PI * 2, crease = 1 + folds * 0.3 * Math.sin(a * 5 + long * 14); const q = at.clone().addScaledVector(side, Math.cos(a) * wide * 0.5 * (0.7 + 0.3 * swell)).addScaledVector(out, Math.sin(a) * thick * 0.5 * swell * crease); pos.push(q.x, q.y, q.z); uv.push((k / K) * wide * 6, long * curve.getLength() * 3); }
      if (i < N) for (let k = 0; k < K; k++) { const o = i * (K + 1) + k; idx.push(o, o + K + 1, o + 1, o + 1, o + K + 1, o + K + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  private beads(p: V3[], r: number, mat: THREE.Material) { return new THREE.Mesh(mergeGeometries(p.map((q) => new THREE.SphereGeometry(r, 10, 8).translate(q.x, q.y, q.z)))!, mat); }

  wear(items: readonly string[]): void {
    for (const [id, o] of this.on) if (!items.includes(id)) { o.removeFromParent(); o.traverse((m) => { (m as THREE.Mesh).geometry?.dispose(); }); this.on.delete(id); }
    for (const id of items) {
      if (this.on.has(id)) continue;
      const made = this.make(id);
      if (!made) continue;
      const [bone, group, mine] = made;
      if (!mine) group.traverse((o) => { if (this.headLayer) o.layers.set(this.headLayer); }); // near my own eyes only mirrors show it
      this.rig.attach(bone, group);
      this.on.set(id, group);
    }
  }

  private make(id: string): [bone: string, thing: THREE.Group, seenByMe: boolean] | null {
    const g = new THREE.Group(), home = this.rig.home, add = (...o: THREE.Object3D[]) => { g.add(...o); };
    const HEAD = /Head|Hair|Pony|Brow|Cheek|Eye|Lip|Jaw|Nose|Mouth|Tongue|Masseter/i, TRUNK = /Neck|Spine|Clavicle|Pelvis/i;
    const eye = home('Bip01 LEye').add(home('Bip01 REye')).multiplyScalar(0.5);
    switch (id) {
      case 'silver_earrings':
        for (const s of [0.243, 0.757]) {
          const lobe = this.spot(s, 0.398), side = Math.sign(lobe.x), top = lobe.clone().add(v(side * 0.003, -0.004, 0));
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.0009, 6, 18).rotateY(Math.PI / 2), silver()), bell = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.003, -0.001], [0.0045, -0.006], [0.007, -0.0105], [0.0062, -0.0105]].map(([x, y]) => new THREE.Vector2(x, y)), 14), silver());
          hoop.position.copy(top).y -= 0.005; bell.position.copy(top).y -= 0.011; add(hoop, bell);
        }
        return ['Bip01 Head', g, false];
      case 'necklace': {
        const n = home('Bip01 Neck');
        add(this.beads(this.ring(n, UP, AHEAD, 56, TRUNK, 0.003, 0.06, (a) => 0.012 - 0.05 * ((1 + Math.cos(a)) / 2) ** 2, 0.2), 0.0043, paint('#efe6da', 0.22)));
        return ['Bip01 Spine2', g, false];
      }
      case 'indigo_scarf': {
        const n = home('Bip01 Neck'), cloth = fabric('#34507a'), front = n.clone();
        const coil = (up: number, dip: number, gap: number, most: number) => this.ring(n, UP, AHEAD, 14, TRUNK, gap, 0.065, (a) => up - dip * ((1 + Math.cos(a)) / 2), most);
        add(this.band(coil(0.04, 0.025, 0.004, 0.09), n, 0.05, 0.03, cloth, true, 1), this.band(coil(0.014, 0.04, 0.008, 0.115), n, 0.055, 0.032, cloth, true, 1));
        for (const [x, long] of [[0.035, 0.34], [-0.028, 0.27]] as const) {
          const p = Array.from({ length: 7 }, (_, i) => { const o = front.clone().add(v(x * (1 + i * 0.06), -0.04 - (long * i) / 6, 0)); return o.addScaledVector(AHEAD, this.out(o, AHEAD, TRUNK, 0.12, 0.3) + 0.01); });
          add(this.band(p, front.clone().add(v(x, -0.2, -0.3)), 0.075, 0.016, cloth, false, 0.6));
        }
        return ['Bip01 Spine2', g, false];
      }
      case 'thin_ring': {
        const a = home('Bip01 L Finger3'), axis = home('Bip01 L Finger31').sub(a), at = a.clone().addScaledVector(axis, 0.5);
        add(this.tube(this.ring(at, axis, UP, 14, /L Finger3/, 0.0004, 0.009, undefined, 0.016), 0.0011, gold()));
        return ['Bip01 L Finger3', g, true];
      }
      case 'field_watch': case 'dress_watch': case 'two_zone_watch': case 'bracelet': {
        const s = id === 'bracelet' ? 'R' : 'L', hand = home(`Bip01 ${s} Hand`), axis = home(`Bip01 ${s} Forearm`).sub(hand).normalize(), arm = new RegExp(`${s} (Hand|Fore)`), at = hand.clone().addScaledVector(axis, 0.022);
        if (id === 'bracelet') { for (const k of [0, 1]) { const base = this.ring(at, axis, UP, 40, arm, 0.0025, 0.03, (a) => 0.0025 * Math.sin(a * 13 + k * Math.PI), 0.06); add(this.tube(base, 0.0024, k ? fabric('#6d4a2c') : fabric('#b08d57'))); } return [`Bip01 ${s} Forearm`, g, true]; }
        const thin = id === 'dress_watch', strap = paint(id === 'field_watch' ? '#59604a' : thin ? '#5a3422' : '#2b2d31', 0.8), rim = thin ? gold() : silver();
        add(this.band(this.ring(at, axis, UP, 20, arm, 0.001, 0.03, undefined, 0.06), at, 0.017, 0.004, strap));
        const out = UP.clone().addScaledVector(axis, -UP.dot(axis)).normalize(), face = new THREE.Group(), r = thin ? 0.0155 : 0.0185, deep = thin ? 0.004 : 0.008;
        const dial = paint(id === 'two_zone_watch' ? '#22304f' : '#f4efe2', 0.4), hands = paint(id === 'two_zone_watch' ? '#f4efe2' : '#1b1b1e', 0.5);
        face.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, deep, 28), rim), new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.0006, 28).translate(0, deep / 2 + 0.0003, 0), dial));
        for (const [turn, long] of [[0.6, 0.5], [2.4, 0.75], ...(id === 'two_zone_watch' ? [[4.3, 0.55]] : [])] as [number, number][]) face.add(new THREE.Mesh(new THREE.BoxGeometry(0.0011, 0.0005, r * long).translate(0, deep / 2 + 0.0009, (r * long) / 2).rotateY(turn), hands));
        face.quaternion.setFromUnitVectors(UP, out); face.position.copy(at).addScaledVector(out, this.out(at, out, arm, 0.03, 0.06) + deep / 2);
        add(face);
        return [`Bip01 ${s} Forearm`, g, true];
      }
      case 'anklet': {
        const foot = home('Bip01 R Foot'), at = foot.clone().add(v(0, 0.035, 0)); // under a long trouser leg it stays a secret
        const p = this.ring(at, UP, AHEAD, 30, /nothing/, 0.041, 0); add(this.tube(p, 0.0013, silver()), this.beads(p.filter((_, i) => i % 5 === 0).map((q) => q.clone().add(v(0, -0.005, 0))), 0.003, silver()));
        return ['Bip01 R Calf', g, true];
      }
      case 'hair_pin': {
        const c = home('Bip01 Head').add(v(0, 0.09, 0.02)), dir = v(0.82, 0.42, 0.42).normalize(), at = c.clone().addScaledVector(dir, this.out(c, dir, HEAD, 0.1, 0.2) + 0.003), leaf = paint('#4d7a86', 0.35, 0.3), pin = new THREE.Group();
        for (const [x, y, turn, s] of [[0, 0, 0, 1], [-0.012, 0.008, 0.7, 0.7], [0.012, 0.008, -0.7, 0.7]] as const) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.02 * s, 14, 8).scale(0.45, 1, 0.14), leaf); m.position.set(x, y, 0); m.rotation.z = turn; pin.add(m); }
        pin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.055, 6), gold()));
        pin.quaternion.setFromUnitVectors(AHEAD, dir); pin.position.copy(at); add(pin);
        return ['Bip01 Head', g, false];
      }
      case 'sun_hat': {
        const c = v(eye.x, eye.y + 0.062, home('Bip01 Head').z + 0.01), p = this.ring(c, UP, AHEAD, 32, HEAD, 0, 0.1, undefined, 0.2), xs = p.map((q) => q.x), zs = p.map((q) => q.z);
        const a = (Math.max(...xs) - Math.min(...xs)) / 2 + 0.004, b = (Math.max(...zs) - Math.min(...zs)) / 2 + 0.004, mid = v((Math.max(...xs) + Math.min(...xs)) / 2, c.y, (Math.max(...zs) + Math.min(...zs)) / 2), top = this.out(c, UP, HEAD, 0.12, 0.3) + 0.012;
        const straw = paint('#d6ba82', 0.9), shape = (q: [number, number][]) => { const m = new THREE.Mesh(new THREE.LatheGeometry(q.map(([x, y]) => new THREE.Vector2(x, y)), 48), straw); m.scale.set(a, 1, b); m.position.copy(mid); return m; };
        straw.side = THREE.DoubleSide;
        const brim = shape([[2.02, -0.022], [1.7, -0.012], [1.3, -0.002], [1, 0], [1, 0.03], [0.985, top * 0.55], [0.86, top * 0.88], [0.6, top], [0, top + 0.004]]), band = new THREE.Mesh(new THREE.CylinderGeometry(1.012, 1.018, 0.026, 48, 1, true), fabric('#34507a'));
        band.scale.set(a, 1, b); band.position.copy(mid).y += 0.015; add(brim, band);
        return ['Bip01 Head', g, false];
      }
      case 'round_glasses': case 'sun_glasses': {
        const dark = id === 'sun_glasses', frame = dark ? paint('#1b1b1e', 0.3) : gold(), z = Math.max(...[-0.3, 0, 0.3].map((x) => { const o = eye.clone().add(v(x * 0.01, 0.004, 0)); return o.z + this.out(o, AHEAD, HEAD, 0.02, 0.06); })) + 0.003, r = dark ? 0.0245 : 0.0225;
        for (const s of ['L', 'R'] as const) {
          const e = home(`Bip01 ${s}Eye`), side = Math.sign(e.x - eye.x), c = v(e.x + side * 0.001, e.y - 0.003, z);
          const rim = new THREE.Mesh(new THREE.TorusGeometry(r, dark ? 0.0021 : 0.0011, 8, 40).scale(1.06, 1, 1), frame), lens = new THREE.Mesh(new THREE.CircleGeometry(r, 32).scale(1.06, 1, 1), dark ? paint('#17191d', 0.08) : CLEAR);
          rim.position.copy(c); lens.position.copy(c); add(rim, lens);
          const ear = [this.spot(0.757, 0.325), this.spot(0.243, 0.325)].find((q) => Math.sign(q.x) === side) ?? v(side * 0.074, eye.y, home('Bip01 Head').z), hinge = c.clone().add(v(side * r * 1.06, 0.006, -0.001)), wide = v(Math.sign(ear.x) * Math.max(Math.abs(ear.x), Math.abs(hinge.x)) + side * 0.002, ear.y + 0.006, ear.z);
          add(this.tube([hinge, hinge.clone().lerp(wide, 0.5).add(v(side * 0.003, 0, 0)), wide], dark ? 0.0017 : 0.0011, frame, false));
        }
        const l = home('Bip01 LEye').x - Math.sign(home('Bip01 LEye').x) * r * 1.06, q = home('Bip01 REye').x - Math.sign(home('Bip01 REye').x) * r * 1.06;
        add(this.tube([v(l, eye.y, z), v((l + q) / 2, eye.y + 0.004, z + 0.002), v(q, eye.y, z)], 0.0012, frame, false));
        return ['Bip01 Head', g, false];
      }
      case 'canvas_bag': {
        const hip = home('Bip01 Pelvis').add(v(0.12, -0.02, -0.02)), shoulder = home('Bip01 Neck').add(v(-0.085, 0, -0.01)), c = hip.clone().add(shoulder).multiplyScalar(0.5), along = shoulder.clone().sub(hip).normalize(), cloth = fabric('#34507a');
        const p = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, dir = along.clone().multiplyScalar(Math.cos(a)).addScaledVector(AHEAD, Math.sin(a)); return c.clone().addScaledVector(dir, this.out(c, dir, /Neck|Spine|Clavicle|Pelvis|Thigh/, 0.2, 0.45) + 0.006); });
        add(this.band(p, c, 0.034, 0.006, cloth));
        const side = this.out(hip, v(1, 0, 0), /Pelvis|Thigh|Spine/, 0.15, 0.35), bag = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.25, 0.28, 3, 6, 6), cloth), q = bag.geometry.attributes.position!;
        for (let i = 0; i < q.count; i++) { const y = q.getY(i) / 0.125, x = q.getX(i); q.setX(i, x * (1 - 0.45 * Math.max(0, y)) + 0.012 * Math.sin(q.getZ(i) * 25) * (y > 0.9 ? 1 : 0)); }
        bag.geometry.computeVertexNormals(); bag.position.copy(hip).add(v(side + 0.045, -0.1, -0.03)); add(bag);
        return ['Bip01 Spine', g, true];
      }
    }
    return null;
  }
}
