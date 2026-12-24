import { OBJECTS, toHouse, type HouseObject } from '@s2t/shared';
import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { Body } from '../avatar/Body';
import { live } from '../world';
import { fabric } from './materials';

const NX = 34, NZ = 36, TOP = 0.572, HANG = 0.24; // the hem hangs level, however high somebody's knees are
/** Bones a blanket lies on, with the thickness of the body there. */
const UNDER: readonly (readonly [from: string, to: string, r0: number, r1: number])[] = [
  ['Bip01 Spine2', 'Bip01 Pelvis', 0.125, 0.14],
  ...(['L', 'R'] as const).flatMap((s) => [[`Bip01 ${s} Thigh`, `Bip01 ${s} Calf`, 0.14, 0.13], [`Bip01 ${s} Calf`, `Bip01 ${s} Foot`, 0.13, 0.08], [`Bip01 ${s} Foot`, `Bip01 ${s} Toe0`, 0.08, 0.1]] as const),
];

/** One blanket. It settles over whoever lies beneath it, and lies flat on an empty bed. */
export class Blanket {
  readonly mesh: THREE.Mesh;
  private now: Float32Array;
  /** How far tall people's feet push the cloth out over the end of the bed. */
  private out: Float32Array;
  private foot: number;
  private grid: { x: number; z: number; drop: number }[] = [];
  private turn = 0;
  constructor(private bed: Pick<HouseObject, 'at' | 'yaw' | 'model'>) {
    const [w, , d] = bed.model.size, half = w / 2 + 0.012, hang = HANG, z0 = -0.34, z1 = d / 2 - 0.02;
    const g = new THREE.PlaneGeometry(1, 1, NX, NZ), across = (half + hang) * 2;
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const u = (i / NX - 0.5) * across, over = Math.max(0, Math.abs(u) - half), v = z0 + (z1 + hang - z0) * (j / NZ), end = Math.max(0, v - z1);
      this.grid.push({ x: Math.sign(u) * Math.min(Math.abs(u), half + over * 0.06), z: Math.min(v, z1) + end * 0.06, drop: Math.max(over, end) });
    }
    g.getAttribute('uv').needsUpdate = true;
    const uv = g.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * across, uv.getY(k) * (z1 - z0));
    this.now = new Float32Array(this.grid.length).fill(TOP); this.out = new Float32Array(this.grid.length); this.foot = z1;
    const mat = fabric(bed.model.colour ?? '#c7b9a4').clone();
    mat.side = THREE.DoubleSide;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.position.set(...toHouse(bed, [0, 0, 0]));
    this.mesh.rotation.y = bed.yaw;
    this.write();
  }
  private write() {
    const p = this.mesh.geometry.getAttribute('position');
    for (const [k, c] of this.grid.entries()) {
      const fold = 0.006 * Math.sin(c.x * 21 + c.z * 5) * Math.sin(c.z * 13 - c.x * 3), y = this.now[k]! + fold;
      p.setXYZ(k, c.x + (c.drop ? 0.012 * Math.sin(c.z * 24 + c.x * 24) * Math.sign(c.x) * Math.min(1, c.drop * 8) : 0), Math.max(0.1, y - c.drop * (1 + Math.max(0, y - TOP) / HANG)), c.z + this.out[k]!);
    }
    p.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }
  /** Follows the bodies. Skips frames, because cloth is slow anyway. */
  update(dt: number, bodies: readonly Body[]) {
    const c = Math.cos(this.mesh.rotation.y), s = Math.sin(this.mesh.rotation.y), o = this.mesh.position, points: [number, number, number, number][] = [];
    for (const b of bodies) {
      const hip = b.rig.at('Bip01 Pelvis'), [hx, hz] = [hip.x - o.x, hip.z - o.z];
      if (Math.abs(hx * c - hz * s) > 1 || Math.abs(hx * s + hz * c) > 1.1 || b.rig.at('Bip01 Head').y > 1.05) continue; // not lying here
      for (const [from, to, r0, r1] of UNDER) {
        const p = b.rig.at(from), q = b.rig.at(to);
        for (let k = 0; k < 4; k++) { const f = k / 3, x = p.x + (q.x - p.x) * f - o.x, z = p.z + (q.z - p.z) * f - o.z; points.push([x * c - z * s, p.y + (q.y - p.y) * f, x * s + z * c, r0 + (r1 - r0) * f]); }
      }
    }
    if (this.turn++ % 2) return;
    const k = 1 - Math.exp(-dt * 2 * 7);
    let moved = 0;
    for (const [i, g] of this.grid.entries()) {
      let y = TOP, out = 0;
      const end = THREE.MathUtils.smoothstep(g.z, this.foot - 0.3, this.foot);
      for (const [x, py, z, r] of points) {
        const d2 = ((x - g.x) ** 2 + (z - g.z) ** 2) / (r * r);
        if (end && z > this.foot - 0.12) out = Math.max(out, (z + 0.13 - this.foot) * Math.exp(-(((x - g.x) / 0.2) ** 4)) * end);
        if (d2 < 16) y = Math.max(y, TOP + (py + r + 0.05 - TOP) * (d2 < 1.6 ? 1 : Math.exp(-(d2 - 1.6) * 0.3)));
      }
      const step = (y - this.now[i]!) * k;
      const push = (out - this.out[i]!) * k;
      this.now[i]! += step; this.out[i]! += push; moved = Math.max(moved, Math.abs(step), Math.abs(push));
    }
    if (moved > 2e-5) this.write();
  }
}

export function Blankets() {
  const list = useMemo(() => OBJECTS.filter((o) => o.model.kind === 'bed').map((o) => ({ room: o.room, blanket: new Blanket(o) })), []);
  useFrame((_, dt) => {
    for (const { room, blanket } of list) { blanket.mesh.visible = live.visible.has(room); if (blanket.mesh.visible) blanket.update(Math.min(dt, 0.05), live.bodies); }
  }, -1);
  return <>{list.map(({ room, blanket }) => <primitive key={room} object={blanket.mesh} />)}</>;
}
