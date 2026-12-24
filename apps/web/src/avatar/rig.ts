import type { Vec3 } from '@s2t/shared';
import * as THREE from 'three';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const RAD = Math.PI / 180;
export const vec = (v: Vec3) => new THREE.Vector3(v[0], v[1], v[2]);
export type HandSide = 'L' | 'R';

/**
 * Bones by name, their rest directions, and the few ways we move them on top of a clip.
 * Body space: x to the person's own left, y up, z forward.
 */
export class Rig {
  private bones = new Map<string, THREE.Object3D>();
  private rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private restAt = new Map<string, THREE.Matrix4>();
  private clip = new Map<THREE.Object3D, THREE.Quaternion>();
  private hands: Record<HandSide, { fingers: THREE.Vector3; palm: THREE.Vector3 }>;
  /** Height of this body's shoulders, for fitting poses to people of other sizes. */
  readonly shoulder: number;
  readonly ankle: number;

  /** Call while the avatar still stands in its rest pose, at the origin, facing +z. */
  constructor(readonly root: THREE.Object3D) {
    root.updateMatrixWorld(true);
    root.traverse((o) => { if (o.name.startsWith('Bip01')) { this.bones.set(o.name.replaceAll('_', ' '), o); this.rest.set(o, o.getWorldQuaternion(Q())); this.restAt.set(o.name.replaceAll('_', ' '), o.matrixWorld.clone()); } });
    this.shoulder = this.at('Bip01 L UpperArm').y;
    this.ankle = this.at('Bip01 L Foot').y;
    const hand = (s: HandSide) => {
      const h = this.at(`Bip01 ${s} Hand`), f = this.at(`Bip01 ${s} Finger2`).sub(h).normalize(), across = this.at(`Bip01 ${s} Finger1`).sub(this.at(`Bip01 ${s} Finger4`)).normalize();
      const palm = V().crossVectors(f, across).normalize().multiplyScalar(s === 'L' ? 1 : -1), back = this.bone(`Bip01 ${s} Hand`).getWorldQuaternion(Q()).invert();
      return { fingers: f.applyQuaternion(back), palm: palm.applyQuaternion(back) };
    };
    this.hands = { L: hand('L'), R: hand('R') };
  }

  /** Where a bone was in the rest pose. */
  home = (name: string): THREE.Vector3 => V().setFromMatrixPosition(this.restAt.get(name)!);
  /** Fastens something, placed as it should sit in the rest pose, to a bone. */
  attach(name: string, thing: THREE.Object3D) {
    thing.updateMatrix();
    thing.applyMatrix4(this.restAt.get(name)!.clone().invert());
    this.bone(name).add(thing);
  }

  bone(name: string): THREE.Object3D {
    const b = this.bones.get(name);
    if (!b) throw new Error(`no bone ${name}`);
    return b;
  }
  at = (name: string): THREE.Vector3 => this.bone(name).getWorldPosition(V());
  /** How a bone is turned away from its rest pose: body space at rest, carried along by the bone. */
  frame(name: string): THREE.Quaternion {
    const b = this.bone(name);
    return b.getWorldQuaternion(Q()).multiply(this.rest.get(b)!.clone().invert());
  }
  point = (name: string, offset: Vec3, scale = 1): THREE.Vector3 => vec(offset).multiplyScalar(scale).applyQuaternion(this.frame(name)).add(this.at(name));

  /** Undo last frame's changes, because the mixer skips bones whose clip value stayed the same. */
  begin() { for (const [b, q] of this.clip) b.quaternion.copy(q); this.clip.clear(); }

  /** Turns a bone by a rotation given in the world. */
  spin(b: THREE.Object3D, q: THREE.Quaternion) {
    if (!this.clip.has(b)) this.clip.set(b, b.quaternion.clone());
    const parent = b.parent!.getWorldQuaternion(Q());
    b.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
    b.updateWorldMatrix(false, true);
  }
  /** Lean forward, lean to the left, turn to the left, in degrees, along the axes of `space`. */
  bend(name: string, d: Vec3, space: THREE.Quaternion, w = 1) {
    if (!d[0] && !d[1] && !d[2]) return;
    const e = Q().setFromEuler(new THREE.Euler(d[0] * RAD * w, d[2] * RAD * w, -d[1] * RAD * w, 'YXZ'));
    this.spin(this.bone(name), space.clone().multiply(e).multiply(space.clone().invert()));
  }

  /** Moves a two-bone limb so that its end reaches `target`, with the joint pointing towards `pole` (a world direction). */
  reach(upper: string, lower: string, end: string, target: THREE.Vector3, pole: THREE.Vector3, hinge = false) {
    const a = this.at(upper), b = this.at(lower), c = this.at(end), l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    const to = target.clone().sub(a), far = Math.min(Math.max(to.length(), Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.995), dir = to.normalize();
    const cos = THREE.MathUtils.clamp((l1 * l1 + far * far - l2 * l2) / (2 * l1 * far), -1, 1);
    const out = pole.clone().addScaledVector(dir, -pole.dot(dir));
    if (out.lengthSq() < 1e-6) out.set(0, -1, 0).addScaledVector(dir, dir.y);
    const joint = a.clone().addScaledVector(dir, cos * l1).addScaledVector(out.normalize(), Math.sqrt(1 - cos * cos) * l1);
    if (hinge) { // a knee: its axis runs across the body and must stay square to the bend, or the shin twists
      const goal = a.clone().addScaledVector(dir, far), thigh = joint.clone().sub(a).normalize(), shin = goal.clone().sub(joint).normalize(), across = V().crossVectors(thigh, shin).normalize();
      const basis = (y: THREE.Vector3, x: THREE.Vector3) => { const z = V().crossVectors(x, y).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z)); };
      for (const [name, from, to, want] of [[upper, upper, lower, thigh], [lower, lower, end, shin]] as const) {
        const now = this.at(to).sub(this.at(from)).normalize(), axis = V().set(1, 0, 0).applyQuaternion(this.frame(name));
        this.spin(this.bone(name), basis(want, across).multiply(basis(now, axis).invert()));
      }
      return;
    }
    this.spin(this.bone(upper), Q().setFromUnitVectors(b.sub(a).normalize(), joint.clone().sub(a).normalize()));
    const [b2, c2] = [this.at(lower), this.at(end)], goal = a.addScaledVector(dir, far);
    this.spin(this.bone(lower), Q().setFromUnitVectors(c2.sub(b2).normalize(), goal.sub(b2).normalize()));
  }
  /** Turns a hand so that the fingers point one way and the palm faces another (world directions). */
  aimHand(s: HandSide, fingers: THREE.Vector3, palm: THREE.Vector3, w: number) {
    const hand = this.bone(`Bip01 ${s} Hand`), now = hand.getWorldQuaternion(Q()), rig = this.hands[s];
    const basis = (f: THREE.Vector3, p: THREE.Vector3) => { const x = f.clone().normalize(), y = p.clone().addScaledVector(x, -p.dot(x)).normalize(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); };
    const want = basis(fingers, palm).multiply(basis(rig.fingers, rig.palm).invert());
    // Part of the twist belongs in the forearm, or the wrist wrings like a cloth.
    const full = want.multiply(now.clone().invert()), arm = this.bone(`Bip01 ${s} Forearm`), axis = this.at(`Bip01 ${s} Hand`).sub(this.at(`Bip01 ${s} Forearm`)).normalize();
    if (full.w < 0) full.set(-full.x, -full.y, -full.z, -full.w);
    const twist = 2 * Math.atan2(full.x * axis.x + full.y * axis.y + full.z * axis.z, full.w), wish = full.clone().multiply(now);
    this.spin(arm, Q().setFromAxisAngle(axis, Math.atan2(Math.sin(twist), Math.cos(twist)) * 0.5 * w));
    const mid = hand.getWorldQuaternion(Q());
    this.spin(hand, mid.clone().slerp(wish, w).multiply(mid.invert()));
  }
  curl(s: HandSide, amount: number) {
    const q = this.bone(`Bip01 ${s} Hand`).getWorldQuaternion(Q()), rig = this.hands[s], axis = V().crossVectors(rig.fingers, rig.palm).applyQuaternion(q).normalize();
    for (const f of [1, 2, 3, 4]) for (const j of ['', '1', '2']) this.spin(this.bone(`Bip01 ${s} Finger${f}${j}`), Q().setFromAxisAngle(axis, amount * (j ? 1.25 : 0.95)));
  }
  /** Bends a chain a little at a time until a point on its last bone arrives at the target. */
  lean(chain: readonly [name: string, share: number][], effector: () => THREE.Vector3, target: THREE.Vector3, w: number, limit = 0.5) {
    const goal = effector().lerp(target, w), used = new Map<string, number>();
    for (let k = 0; k < 6; k++) for (const [name, share] of chain) {
      const from = this.at(name), a = effector().sub(from).normalize(), b = goal.clone().sub(from).normalize(), q = Q().setFromUnitVectors(a, b), angle = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
      const left = limit * share - (used.get(name) ?? 0), step = Math.min(angle * share, Math.max(0, left));
      if (angle < 1e-4 || step < 1e-4) continue;
      used.set(name, (used.get(name) ?? 0) + step);
      this.spin(this.bone(name), Q().slerp(q, step / angle));
    }
  }
}
