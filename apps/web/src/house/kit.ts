import type { HouseObject, Vec3 } from '@s2t/shared';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, foldsInto, paint, shared, stoneTop } from './materials';

export type Mat = THREE.MeshStandardMaterial;
export type Parts = Map<Mat, THREE.BufferGeometry[]>;
type Turn = readonly [number, number, number];

/** Collects shapes by material, so a whole room of furniture becomes a handful of meshes. */
export class Kit {
  readonly parts: Parts = new Map();
  constructor(private frame = new THREE.Matrix4()) {}
  at(o: Pick<HouseObject, 'at' | 'yaw'>) { this.frame = new THREE.Matrix4().makeRotationY(o.yaw).setPosition(o.at[0], o.at[1], o.at[2]); return this; }
  put(mat: Mat, g: THREE.BufferGeometry, p: Vec3, turn: Turn = [0, 0, 0]) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(p[0], p[1], p[2]);
    const geo = metres((g.index ? g.toNonIndexed() : g).applyMatrix4(m)).applyMatrix4(this.frame), list = this.parts.get(mat) ?? [];
    list.push(geo);
    this.parts.set(mat, list);
  }
  /** A box with softened edges. `p` is the centre of its base. */
  box(mat: Mat, w: number, h: number, d: number, p: Vec3, r = 0.008, turn?: Turn) {
    this.put(mat, new RoundedBoxGeometry(w, h, d, r > 0.05 ? 3 : r > 0.02 ? 2 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), [p[0], p[1] + h / 2, p[2]], turn);
  }
  rod(mat: Mat, r: number, h: number, p: Vec3, r2 = r, turn?: Turn, sides = 14) { this.put(mat, new THREE.CylinderGeometry(r2, r, h, sides), [p[0], p[1] + h / 2, p[2]], turn); }
  turned(mat: Mat, profile: readonly (readonly [number, number])[], p: Vec3, sides = 24) { this.put(mat, new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), sides), p); }
  /** `fold` is for things that never change colour: everything painted becomes one mesh, everything woven another. */
  build(fold = false): THREE.Mesh[] {
    let parts = this.parts;
    if (fold) {
      parts = new Map();
      for (const [mat, list] of this.parts) {
        const kind = foldsInto(mat), into = kind ? shared(kind) : mat;
        for (const g of kind ? list : []) {
          const n = g.getAttribute('position').count, c = new Float32Array(n * 3), s = new Uint8Array(n * 2);
          for (let i = 0; i < n; i++) { mat.color.toArray(c, i * 3); s[i * 2] = Math.round(mat.roughness * 255); s[i * 2 + 1] = Math.round(mat.metalness * 255); }
          g.setAttribute('color', new THREE.BufferAttribute(c, 3));
          if (kind === 'paint') g.setAttribute('surf', new THREE.BufferAttribute(s, 2, true));
        }
        parts.set(into, [...(parts.get(into) ?? []), ...list]);
      }
    }
    return [...parts].map(([mat, list]) => {
      const mesh = new THREE.Mesh(mergeGeometries(list)!, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  }
}
/** Texture coordinates in metres, taken from whichever way each face looks. */
function metres(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    uv[i * 2] = ax > ay && ax > az ? p.getY(i) : p.getX(i);
    uv[i * 2 + 1] = az > ay && az >= ax ? p.getY(i) : p.getZ(i);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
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
