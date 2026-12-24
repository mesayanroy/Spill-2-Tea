import { coatOf, type PetKind } from '@s2t/shared';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { furMaterial, pelt, rounder, weld } from './shape';

type Clip = 'Idle' | 'Idle_2' | 'Walk' | 'Gallop' | 'Eating' | 'Attack' | 'Death';
/** Where the trunk and the paws go in a pose the clips do not have. In the model's units: it stands 1.8 tall at the back. */
type Pose = { trunk: [y: number, z: number, pitch: number]; front: [y: number, z: number, x?: number]; hind: [y: number, z: number, x?: number]; neck: number; roll?: number };
const POSES: Record<string, Pose> = {
  sit: { trunk: [-0.62, 0.12, -0.62], front: [0.2, 0.86], hind: [0.18, 0.02, 1.25], neck: 0.68 },
  lie: { trunk: [-1.12, 0, 0.02], front: [0.16, 1.75], hind: [0.16, -0.15, 1.45], neck: 0.25 },
  beg: { trunk: [-0.1, -0.35, -1.12], front: [1.95, 0.95, 0.75], hind: [0.18, -0.25, 1.2], neck: 1.15 },
  bow: { trunk: [-0.42, -0.1, 0.5], front: [0.18, 1.85], hind: [0.2, -1.05], neck: -0.5 },
};
const SIZE: Record<PetKind, number> = { dog: 0.2, cat: 0.128 };
const BODY_Y = 1.75, BODY_Z = -0.1;

/** The pet's body: walks by clips, sits and lies by moving its trunk and letting the legs find the floor. */
export class Animal {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private play = new Map<Clip, THREE.AnimationAction>();
  private bones = new Map<string, THREE.Bone>();
  private weight = new Map<string, number>(Object.keys(POSES).map((k) => [k, 0]));
  private clean = new Map<THREE.Bone, { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>();
  private lids: THREE.Mesh[] = [];
  private look = { yaw: 0, pitch: 0 };
  private shut = 0;
  private t = Math.random() * 50;
  readonly mouth = new THREE.Object3D();

  static async load(kind: PetKind, coat: string, shells: number): Promise<Animal> {
    const g = await new GLTFLoader().loadAsync('/pets/shiba.glb');
    return new Animal(g.scene, g.animations, kind, coat, shells);
  }
  private constructor(scene: THREE.Group, clips: THREE.AnimationClip[], readonly kind: PetKind, coat: string, shells: number) {
    scene.updateMatrixWorld(true);
    const all: THREE.Bone[] = [], parts: THREE.SkinnedMesh[] = [];
    scene.traverse((o) => { if ((o as THREE.Bone).isBone) { all.push(o as THREE.Bone); this.bones.set(o.name, o as THREE.Bone); } if ((o as THREE.SkinnedMesh).isSkinnedMesh) parts.push(o as THREE.SkinnedMesh); });
    const name = (m: THREE.SkinnedMesh) => (m.material as THREE.Material).name, colours = coatOf(kind, coat);
    const body = rounder(weld(parts.filter((m) => !name(m).startsWith('Eyes')), all)), eyes = weld(parts.filter((m) => name(m) === 'Eyes_White'), all);
    const inverse = all.map((b) => b.matrixWorld.clone().invert()), skeleton = new THREE.Skeleton(all, inverse);
    const skin = new THREE.SkinnedMesh(pelt(body, kind, all, shells), furMaterial(colours, kind, coat));
    skin.frustumCulled = false; skin.receiveShadow = true;
    const under = new THREE.SkinnedMesh(pelt(body, kind, all, 0), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    under.frustumCulled = false; under.castShadow = true;
    for (const p of parts) p.removeFromParent();
    scene.add(skin, under);
    skin.bind(skeleton, new THREE.Matrix4()); under.bind(skeleton, new THREE.Matrix4());
    this.root.add(scene); this.root.scale.setScalar(SIZE[kind]);

    // Round wet eyes, and lids that close over them.
    const head = this.bone('Head'), wet = new THREE.MeshPhysicalMaterial({ color: kind === 'cat' ? '#59632b' : '#2a170d', roughness: 0.06, clearcoat: 1 }), black = new THREE.MeshPhysicalMaterial({ color: '#050404', roughness: 0.05, clearcoat: 1 }), lid = new THREE.MeshStandardMaterial({ color: new THREE.Color(colours[0]).multiplyScalar(0.6), roughness: 0.9 });
    for (const side of [1, -1]) {
      const c = new THREE.Vector3(), mine = eyes.v.filter((v) => v.p.x * side > 0);
      for (const v of mine) c.addScaledVector(v.p, 1 / mine.length);
      if (kind === 'cat') { c.z -= 0.13; c.x *= 1.12; }
      const r = kind === 'cat' ? 0.098 : 0.1, ball = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), wet), out = new THREE.Vector3(side * 0.55, 0.12, 1).normalize();
      ball.position.copy(c).addScaledVector(out, -r * 0.1); ball.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), out); ball.scale.z = 0.62; // set into the face, not stuck on it
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(r * 0.72, 16, 12), black); pupil.position.z = r * 0.36; if (kind === 'cat') pupil.scale.x = 0.5;
      const cover = new THREE.Mesh(new THREE.SphereGeometry(r * 1.1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lid);
      ball.add(pupil, cover); this.lids.push(cover);
      scene.add(ball); head.attach(ball);
    }
    this.mouth.position.set(0, 2.36, kind === 'cat' ? 2.25 : 2.42); scene.add(this.mouth); head.attach(this.mouth);

    for (const b of all) this.clean.set(b, { p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() });
    this.mixer = new THREE.AnimationMixer(scene);
    for (const c of clips) { const a = this.mixer.clipAction(c); a.play(); a.setEffectiveWeight(c.name === 'Idle' ? 1 : 0); this.play.set(c.name as Clip, a); }
  }
  private bone(n: string): THREE.Bone { const b = this.bones.get(n); if (!b) throw new Error(`the pet has no ${n}`); return b; }

  update(dt: number, s: { act: string; speed: number; gaze: THREE.Vector3 | null }) {
    this.t += dt;
    const { act } = s, t = this.t, k = (r: number) => 1 - Math.exp(-r * dt), run = THREE.MathUtils.smoothstep(s.speed, 1.5, 2.2) * (this.kind === 'cat' ? 0.9 : 1), walk = Math.min(1, s.speed / 0.35) * (1 - run);
    // Clips
    const want: Partial<Record<Clip, number>> = { Walk: walk, Gallop: run, Eating: act === 'eat' ? 1 - walk - run : 0 };
    want.Idle = Math.max(0, 1 - Object.values(want).reduce((a, b) => a + b, 0));
    for (const [name, a] of this.play) { const w = a.getEffectiveWeight(); a.setEffectiveWeight(w + ((want[name] ?? 0) - w) * k(8)); }
    const pace = (this.kind === 'cat' ? 1.45 : 1) * Math.max(0.25, s.speed);
    this.play.get('Walk')!.setEffectiveTimeScale(pace * 1.25); this.play.get('Gallop')!.setEffectiveTimeScale(Math.max(0.6, pace / 2.9));
    // The mixer only writes what its clips change, so what was bent by hand last time is first put back.
    for (const [b, was] of this.clean) { b.position.copy(was.p); b.quaternion.copy(was.q); b.scale.copy(was.s); }
    this.mixer.update(dt);
    for (const [b, was] of this.clean) { was.p.copy(b.position); was.q.copy(b.quaternion); was.s.copy(b.scale); }

    // Poses
    const pose = { sit: 'sit', stay: 'sit', speak: 'sit', confused: 'sit', sleep: 'lie', beg: 'beg', dance: Math.floor(t / 1.6) % 2 ? 'beg' : 'bow', play: 'bow', greet: this.kind === 'cat' ? 'sit' : '' }[act] ?? '';
    for (const [n, w] of this.weight) this.weight.set(n, THREE.MathUtils.clamp(w + (n === pose ? 1 : -1) * dt * (act === 'dance' ? 3 : 1.6), 0, 1));
    const on = [...this.weight].filter(([, w]) => w > 0).map(([n, w]) => [POSES[n]!, w * w * (3 - 2 * w)] as const), sum = Math.max(1, on.reduce((a, [, w]) => a + w, 0));
    this.root.updateWorldMatrix(true, false);
    const body = this.bone('Body'), feet = LEGS.map((l) => this.toModel(this.bone(l.foot).getWorldPosition(new THREE.Vector3())));
    let y = 0, z = 0, pitch = 0, neck = 0;
    for (const [p, w] of on) { y += (p.trunk[0] * w) / sum; z += (p.trunk[1] * w) / sum; pitch += (p.trunk[2] * w) / sum; neck += (p.neck * w) / sum; }
    if (act === 'dance') { y += 0.07 * Math.abs(Math.sin(t * 7)); }
    if (on.length) {
      // The trunk turns about its own middle, not about the root bone at the floor.
      const c = new THREE.Vector3(0, BODY_Y, BODY_Z), turn = new THREE.Quaternion().setFromAxisAngle(X, pitch), m = new THREE.Matrix4().makeTranslation(0, y, z).multiply(new THREE.Matrix4().makeTranslation(c)).multiply(new THREE.Matrix4().makeRotationFromQuaternion(turn)).multiply(new THREE.Matrix4().makeTranslation(c.clone().negate()));
      this.apply(this.bone('Back'), m);
      body.updateWorldMatrix(true, true);
      LEGS.forEach((l, i) => {
        const goal = feet[i]!.clone();
        for (const [p, w] of on) { const f = l.front ? p.front : p.hind, side = l.side * (l.front ? 0.3 : 0.37) * (f[2] ?? 1); goal.lerp(new THREE.Vector3(side + (p === POSES.beg && l.front ? l.side * 0.02 * Math.sin(t * 9) : 0), f[0] + (p === POSES.beg && l.front ? 0.09 * Math.sin(t * 9 + l.side) : 0), f[1]), w / sum); }
        this.leg(l, goal);
      });
    }

    // Head: towards whoever it looks at, tilted when puzzled.
    const h = this.bone('Head'), n1 = this.bone('Neck1');
    let yaw = 0, up = 0;
    if (s.gaze && act !== 'sleep' && act !== 'eat') {
      const d = this.toModel(s.gaze.clone()).sub(HEAD_AT(y, z)), far = Math.hypot(d.x, d.z);
      yaw = Math.atan2(d.x, d.z); up = Math.atan2(d.y, far);
      if (Math.abs(yaw) > 1.9) { yaw = 0; up = 0; }
      yaw = THREE.MathUtils.clamp(yaw, -1.15, 1.15); up = THREE.MathUtils.clamp(up, -0.5, 0.75);
    }
    this.look.yaw += (yaw - this.look.yaw) * k(5); this.look.pitch += (up - this.look.pitch) * k(5);
    const tilt = act === 'confused' ? 0.42 * Math.min(1, 1) : act === 'greet' ? 0.12 * Math.sin(t * 2.1) : 0, asleep = (this.weight.get('lie') ?? 0), bark = act === 'speak' ? Math.max(0, Math.sin(t * 6)) ** 6 : 0;
    this.turn(n1, new THREE.Quaternion().setFromEuler(new THREE.Euler(neck * 0.6 + asleep * 0.85 - this.look.pitch * 0.35 - bark * 0.12, this.look.yaw * 0.45, 0, 'YXZ')));
    this.turn(h, new THREE.Quaternion().setFromEuler(new THREE.Euler(neck * 0.4 + asleep * 0.1 - this.look.pitch * 0.55 - bark * 0.2, this.look.yaw * 0.5, tilt, 'YXZ')));

    // Tail: wags when glad, sways otherwise. A cat's is long and has a mind of its own.
    const glad = act === 'sleep' ? 0 : ['greet', 'play', 'dance', 'beg'].includes(act) ? 1 : act === 'sit' || act === 'speak' ? 0.45 : 0.25;
    if (this.kind === 'dog') ['Tail1', 'Tail2', 'Tail3'].forEach((n, i) => { this.turn(this.bone(n), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * i * (1 - asleep), glad * 0.42 * Math.sin(t * 13 - i * 0.7) + asleep * 0.3, 0, 'YXZ'))); });
    else {
      const sat = Math.max(this.weight.get('sit')!, asleep, this.weight.get('beg')!), up = [0.15, 0.45, 1.05], low = [-0.75, 0.02, 0.02], round = [0.5, 1.2, 2.2];
      TAIL.forEach(([n, next], i) => {
        const end = this.bone(n).children[0]!;
        end.position.multiplyScalar(i < 2 ? 1.75 : 1); end.updateWorldMatrix(false, true);
        const sway = 0.28 * Math.sin(t * 1.3 - i * 1.1) * (0.4 + glad), el = THREE.MathUtils.lerp(up[i]! + (act === 'greet' ? 0.5 : 0), low[i]!, sat), side = sway + round[i]! * sat, from = this.at(n);
        const to = from.clone().add(new THREE.Vector3(Math.sin(side) * Math.cos(el), Math.sin(el), -Math.cos(side) * Math.cos(el)));
        this.aim(n, next ? this.at(next) : this.toModel(end.getWorldPosition(new THREE.Vector3())), to);
      });
    }
    // Blinks, sleep, and the long slow blink of a cat that trusts you.
    const blink = act === 'sleep' ? 1 : t % 4.3 < 0.14 || (this.kind === 'cat' && act === 'greet' && Math.sin(t * 1.5) > 0.4) ? 1 : 0.12;
    this.shut += (blink - this.shut) * k(act === 'sleep' ? 3 : 24);
    for (const l of this.lids) l.rotation.x = -0.9 + 1.75 * this.shut;
    if (act !== 'walk') this.bone('Torso2').scale.setScalar(1 + 0.012 * Math.sin(t * (act === 'sleep' ? 1.5 : 2.4)));
  }

  private toModel(p: THREE.Vector3): THREE.Vector3 { return this.root.worldToLocal(p); }
  /** Moves a bone by a matrix given in the model's space. */
  private apply(b: THREE.Bone, m: THREE.Matrix4) {
    b.updateWorldMatrix(true, false);
    const inRoot = this.root.matrixWorld.clone().invert().multiply(b.matrixWorld), parent = this.root.matrixWorld.clone().invert().multiply(b.parent!.matrixWorld);
    parent.invert().multiply(m).multiply(inRoot).decompose(b.position, b.quaternion, b.scale);
    b.updateWorldMatrix(false, true);
  }
  /** Turns a bone, about its own joint, by a rotation given in the model's axes. */
  private turn(b: THREE.Bone, q: THREE.Quaternion) {
    const at = this.toModel(b.getWorldPosition(new THREE.Vector3()));
    this.apply(b, new THREE.Matrix4().makeTranslation(at).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(at.clone().negate())));
  }
  private at = (n: string) => this.toModel(this.bone(n).getWorldPosition(new THREE.Vector3()));
  private aim(n: string, end: THREE.Vector3, to: THREE.Vector3) {
    const from = this.at(n);
    this.turn(this.bone(n), new THREE.Quaternion().setFromUnitVectors(end.clone().sub(from).normalize(), to.clone().sub(from).normalize()));
  }
  /** Bends two bones so that the paw reaches its place on the floor, then puts the paw flat there. */
  private leg(l: Leg, goal: THREE.Vector3) {
    if (!l.front) { // the thigh swings forward as the hips come down
      const hip = this.at(l.top!), down = THREE.MathUtils.clamp((1.68 - hip.y) / 1.1, 0, 1), knee = this.at(l.upper), dir = new THREE.Vector3(l.side * 0.16 * down, -1 + 0.55 * down, 0.62 + 0.5 * down);
      if (down > 0.02) this.aim(l.top!, knee, hip.clone().add(dir));
    }
    const a = this.at(l.upper), b = this.at(l.lower), end = this.tip(l), A = a.distanceTo(b), B = b.distanceTo(end), d = goal.clone().sub(a), far = THREE.MathUtils.clamp(d.length(), Math.abs(A - B) + 0.02, A + B - 0.01);
    d.normalize();
    const cos = THREE.MathUtils.clamp((A * A + far * far - B * B) / (2 * A * far), -1, 1), side = new THREE.Vector3(0, 0, -1).addScaledVector(d, d.z).normalize(); // elbows and hocks point backwards
    const knee = a.clone().addScaledVector(d, A * cos).addScaledVector(side, A * Math.sqrt(1 - cos * cos)), paw = a.clone().addScaledVector(d, far);
    this.aim(l.upper, b, knee);
    this.aim(l.lower, this.tip(l), paw);
    const foot = this.bone(l.foot), was = this.at(l.foot);
    this.apply(foot, new THREE.Matrix4().makeTranslation(paw.sub(was)));
  }
  private tip(l: Leg): THREE.Vector3 { const o = this.bone(l.lower).children[0]!; return this.toModel(o.getWorldPosition(new THREE.Vector3())); }
  dispose() { this.mixer.stopAllAction(); this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }); }
}
type Leg = { front: boolean; side: 1 | -1; top?: string; upper: string; lower: string; foot: string };
const LEGS: Leg[] = (['L', 'R'] as const).flatMap((s): Leg[] => { const side = s === 'L' ? 1 : -1; return [
  { front: true, side, upper: `FrontUpperLeg${s}`, lower: `FrontLowerLeg${s}`, foot: `IKFrontLeg${s}` }, { front: false, side, top: `BackLeg${s}`, upper: `BackUpperLeg${s}`, lower: `BackLowerLeg${s}`, foot: `IKBackLeg${s}` }]; });
const TAIL = [['Tail1', 'Tail2'], ['Tail2', 'Tail3'], ['Tail3', '']] as const;
const X = new THREE.Vector3(1, 0, 0), HEAD_AT = (y: number, z: number) => new THREE.Vector3(0, 2.6 + y, 1.8 + z);
