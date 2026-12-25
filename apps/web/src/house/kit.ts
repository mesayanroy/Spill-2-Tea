import type { HouseObject, Vec3 } from '@s2t/shared';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, foldsInto, paint, shared, stoneTop } from './materials';

export type Mat = THREE.MeshStandardMaterial;
type Turn = readonly [number, number, number];
/** One finished shape: corners, which way they look, and where they lie on the material. Three corners to a triangle. */
type Shape = { p: Float32Array; n: Float32Array; uv: Float32Array };

const TURN = new THREE.Matrix4(), EULER = new THREE.Euler();
/**
 * Puts a shape in its place: first turned and moved within the object, then with the object into the house. Texture
 * coordinates are metres on the object, taken from whichever way each face looks. A house is half a million corners, all
 * made while somebody waits at the door, so this is one loop over plain numbers.
 */
function place(count: number, corner: (i: number) => number, pos: ArrayLike<number>, nor: ArrayLike<number>, at: Vec3, turn: Turn | undefined, frame: THREE.Matrix4, half?: Vec3, r = 0): Shape {
  const p = new Float32Array(count * 3), n = new Float32Array(count * 3), uv = new Float32Array(count * 2), t = turn ? TURN.makeRotationFromEuler(EULER.set(turn[0], turn[1], turn[2])).elements : null, f = frame.elements;
  for (let i = 0; i < count; i++) {
    const c = corner(i) * 3; let nx = nor[c]!, ny = nor[c + 1]!, nz = nor[c + 2]!, x = pos[c]!, y = pos[c + 1]!, z = pos[c + 2]!;
    if (half) { x = x * half[0] + nx * r; y = y * half[1] + ny * r; z = z * half[2] + nz * r; } // a rounded corner: out to the edge, then around it
    if (t) {
      [x, y, z] = [t[0]! * x + t[4]! * y + t[8]! * z, t[1]! * x + t[5]! * y + t[9]! * z, t[2]! * x + t[6]! * y + t[10]! * z];
      [nx, ny, nz] = [t[0]! * nx + t[4]! * ny + t[8]! * nz, t[1]! * nx + t[5]! * ny + t[9]! * nz, t[2]! * nx + t[6]! * ny + t[10]! * nz];
    }
    x += at[0]; y += at[1]; z += at[2];
    const ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), k = i * 3;
    uv[i * 2] = ax > ay && ax > az ? y : x; uv[i * 2 + 1] = az > ay && az >= ax ? y : z;
    p[k] = f[0]! * x + f[4]! * y + f[8]! * z + f[12]!; p[k + 1] = f[1]! * x + f[5]! * y + f[9]! * z + f[13]!; p[k + 2] = f[2]! * x + f[6]! * y + f[10]! * z + f[14]!;
    n[k] = f[0]! * nx + f[4]! * ny + f[8]! * nz; n[k + 1] = f[1]! * nx + f[5]! * ny + f[9]! * nz; n[k + 2] = f[2]! * nx + f[6]! * ny + f[10]! * nz;
  }
  return { p, n, uv };
}
/** Every softened box has the same corners looking the same way. Only how far out they are differs. */
const softened = [1, 2, 3].map((segments) => {
  let made: { sign: Float32Array; nor: Float32Array; count: number } | null = null;
  return () => {
    if (made) return made;
    const g = new RoundedBoxGeometry(4, 4, 4, segments, 1), sign = Float32Array.from(g.getAttribute('position').array, Math.sign);
    return (made = { sign, nor: g.getAttribute('normal').array as Float32Array, count: sign.length / 3 });
  };
});
const itself = (i: number) => i;

/** Collects shapes by material, so a whole room of furniture becomes a handful of meshes. */
export class Kit {
  private readonly parts = new Map<Mat, Shape[]>();
  constructor(private frame = new THREE.Matrix4()) {}
  at(o: Pick<HouseObject, 'at' | 'yaw'>) { this.frame = new THREE.Matrix4().makeRotationY(o.yaw).setPosition(o.at[0], o.at[1], o.at[2]); return this; }
  private add(mat: Mat, s: Shape) { const list = this.parts.get(mat); if (list) list.push(s); else this.parts.set(mat, [s]); }
  put(mat: Mat, g: THREE.BufferGeometry, p: Vec3, turn?: Turn) {
    const index = g.index?.array, pos = g.getAttribute('position');
    this.add(mat, place(index?.length ?? pos.count, index ? (i) => index[i]! : itself, pos.array, g.getAttribute('normal').array, p, turn, this.frame));
  }
  /** A box with softened edges. `p` is the centre of its base. */
  box(mat: Mat, w: number, h: number, d: number, p: Vec3, r = 0.008, turn?: Turn) {
    const { sign, nor, count } = softened[r > 0.05 ? 2 : r > 0.02 ? 1 : 0]!(), soft = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    this.add(mat, place(count, itself, sign, nor, [p[0], p[1] + h / 2, p[2]], turn, this.frame, [w / 2 - soft, h / 2 - soft, d / 2 - soft], soft));
  }
  rod(mat: Mat, r: number, h: number, p: Vec3, r2 = r, turn?: Turn, sides = 14) { this.put(mat, new THREE.CylinderGeometry(r2, r, h, sides), [p[0], p[1] + h / 2, p[2]], turn); }
  turned(mat: Mat, profile: readonly (readonly [number, number])[], p: Vec3, sides = 24) { this.put(mat, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), p); }
  /** `fold` is for things that never change colour: everything painted becomes one mesh, everything woven another. */
  build(fold = false): THREE.Mesh[] {
    const into = new Map<Mat, { kind: 'paint' | 'fabric' | null; from: { mat: Mat; s: Shape }[]; count: number }>();
    for (const [mat, list] of this.parts) {
      const kind = fold ? foldsInto(mat) : null, key = kind ? shared(kind) : mat, one = into.get(key) ?? { kind, from: [], count: 0 };
      for (const s of list) { one.from.push({ mat, s }); one.count += s.p.length / 3; }
      into.set(key, one);
    }
    return [...into].map(([mat, { kind, from, count }]) => {
      const p = new Float32Array(count * 3), n = new Float32Array(count * 3), uv = new Float32Array(count * 2), colour = kind ? new Float32Array(count * 3) : null, surf = kind === 'paint' ? new Uint8Array(count * 2) : null;
      let at = 0;
      for (const { mat: m, s } of from) {
        const size = s.p.length / 3;
        p.set(s.p, at * 3); n.set(s.n, at * 3); uv.set(s.uv, at * 2);
        if (colour) { const { r, g, b } = m.color; for (let i = at * 3; i < (at + size) * 3; i += 3) { colour[i] = r; colour[i + 1] = g; colour[i + 2] = b; } }
        if (surf) { const rough = Math.round(m.roughness * 255), metal = Math.round(m.metalness * 255); for (let i = at * 2; i < (at + size) * 2; i += 2) { surf[i] = rough; surf[i + 1] = metal; } }
        at += size;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(n, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      if (colour) geo.setAttribute('color', new THREE.BufferAttribute(colour, 3));
      if (surf) geo.setAttribute('surf', new THREE.BufferAttribute(surf, 2, true));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }
}

export const wood = (o: HouseObject): Mat => (o.model.wood === 'oak' ? M.oak : M.walnut);
export type Make = (k: Kit, o: HouseObject, w: number, h: number, d: number) => void;

export const cabinet = (k: Kit, o: HouseObject, w: number, h: number, d: number, top = true) => {
  const c = paint(o.model.colour ?? '#5f7466', 0.55), n = Math.max(1, Math.round(w / 0.55)), door = w / n;
  k.box(paint('#2c2825', 0.8), w - 0.02, 0.09, d - 0.08, [0, 0, -0.03], 0);
  k.box(c, w - 0.004, h - 0.13, d - 0.03, [0, 0.09, -0.015], 0.003);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + door * (i + 0.5);
    k.box(c, door - 0.008, h - 0.15, 0.02, [x, 0.1, d / 2 - 0.018], 0.004);
    k.box(c, door - 0.1, h - 0.26, 0.012, [x, 0.155, d / 2 - 0.01], 0.005);
    k.rod(M.brass, 0.005, 0.12, [x + (i % 2 ? -1 : 1) * (door / 2 - 0.045), h - 0.25, d / 2 + 0.014]);
  }
  if (top) k.box(stoneTop(), w, 0.036, d + 0.015, [0, h - 0.036, 0.007], 0.006);
};
