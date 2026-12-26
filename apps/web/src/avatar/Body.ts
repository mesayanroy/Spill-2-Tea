import { floorY, lerpAngle, type Look, type RolePose, type Vec3 } from '@s2t/shared';
import { AvatarAnimator, clipInfo, clipSkeletonFor, clipSetUrl, loadAvatar, loadClipSet, type Avatar, type ClipSet } from 'rocketbox-threejs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Jewels } from './jewels';
import { Wardrobe } from './look';
import { Rig, vec, type HandSide } from './rig';

/** First-person camera sees layer 0. Mirrors also see layer 1, where your own head lives. */
export const HEAD_LAYER = 1;
const BASE = '/avatars';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const UP = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);

/** A place on furniture: the point under the hips, on top of the cushion. */
export type Rest = { kind: 'sit' | 'lie'; at: Vec3; yaw: number; /** Lying: degrees rolled onto the left side. */ roll?: number };
export type Drive = {
  x: number; z: number; yaw: number; look: number; pitch: number; speed: number; talk: number;
  rest?: Rest | null; clip?: string | null;
  /** A shared pose and how far it has been taken up, 0 to 1. */
  pose?: RolePose | null; w?: number; side?: 0 | 1;
  /** Slow dancing: side to side step in metres, seconds per step, and the time. */
  step?: { side: number; every: number; t: number } | null;
  /** Standing on something, like a treadmill: metres above the floor. */
  lift?: number;
  /** How much of that is a jump: the knees come up, and landing is heard. */
  air?: number;
  /** Height of what they stand on, out in the city. At home the floor plan knows it. */
  ground?: number;
  /** Falling to the own left, in radians, as a keeper does. */
  tilt?: number;
  /** How much of the gaze still moves the head. */
  gaze?: number;
};

let dances: Map<string, Promise<THREE.AnimationClip>> | null = null;
function dance(skeleton: 'female' | 'male'): Promise<THREE.AnimationClip> {
  dances ??= new Map();
  let p = dances.get(skeleton);
  if (!p) dances.set(skeleton, (p = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${BASE}/dance-${skeleton}.glb`).then((g) => g.animations[0]!)));
  return p;
}

/** One person: walking, idling, sitting, lying, breathing, blinking, looking and talking. */
export class Body {
  readonly root = new THREE.Group();
  /** Height of the eyes above the floor when standing. */
  readonly eyeHeight: number;
  readonly rig: Rig;
  private jewels: Jewels;
  private worn = '';
  /** Where the feet are, or would be. */
  at = { x: 0, z: 0, yaw: 0 };
  private anim: AvatarAnimator;
  private state = '';
  private gaze = { yaw: 0, pitch: 0 };
  private blink = { next: 2, t: 1 };
  private eyes = { next: 1, x: 0, y: 0, tx: 0, ty: 0 };
  private idleFor = 0;
  private nextGlance = 14;
  private clock = Math.random() * 100;
  private mouth = 0;
  private turning = 0;
  /** Metres off the floor in a jump. */
  air = 0;
  /** Height of the floor that hands and feet are measured from. */
  private base = 0;
  private run = 0; private fly = 0; private dip = 0;
  private settled = 0; // 0 on the feet, 1 on the furniture
  private lastRest: Rest | null = null;
  private smile = 0.16;
  private lids = 0;
  private lively: THREE.AnimationClip | null = null;

  static async load(id: string, own: boolean, signal?: AbortSignal): Promise<Body> {
    const avatar = await loadAvatar({ id, lod: 'mid', baseUrl: BASE }, { signal, castShadow: true, receiveShadow: true });
    const [clips, wardrobe] = await Promise.all([loadClipSet(clipSetUrl(clipSkeletonFor(avatar) ?? 'female', BASE)), Wardrobe.load(id, avatar.skinnedMeshes)]);
    return new Body(avatar, clips, wardrobe, own);
  }

  private constructor(readonly avatar: Avatar, private clips: ClipSet, private wardrobe: Wardrobe, own: boolean) {
    this.root.add(avatar.scene);
    this.rig = new Rig(this.root);
    this.jewels = new Jewels(this.rig, avatar.skinnedMeshes, own ? HEAD_LAYER : 0);
    const head = this.rig.bone('Bip01 Head');
    this.anim = new AvatarAnimator(avatar, { inPlace: true, fade: 0.28 });
    this.play('idle', 0);
    this.anim.update(0);
    this.root.updateMatrixWorld(true);
    this.eyeHeight = this.eye().y;
    if (own) {
      for (const m of avatar.skinnedMeshes) if (/_(head|opacity)/i.test((m.material as THREE.Material).name)) m.layers.set(HEAD_LAYER);
      // The hidden head would leave a headless shadow, so an invisible ball casts it instead.
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      ball.castShadow = true;
      ball.position.set(0.09, 0.02, 0); // Biped bones point along x
      head.add(ball);
    }
  }

  /** Turns the face to a point in the world, as for a picture: as far as a neck goes. */
  regard(point: THREE.Vector3): void {
    const head = this.rig.bone('Bip01 Head'), neck = this.rig.bone('Bip01 Neck'), from = new THREE.Vector3(), want = new THREE.Vector3(), turn = new THREE.Quaternion(), own = new THREE.Quaternion(), above = new THREE.Quaternion();
    for (const [bone, share] of [[neck, 0.45], [head, 1]] as const) {
      head.updateWorldMatrix(true, false); from.setFromMatrixColumn(head.matrixWorld, 1).normalize(); want.copy(point).sub(this.eye()).normalize(); // biped bones point along x, and look along y
      const angle = from.angleTo(want); if (angle < 0.01 || angle > 2) return; turn.setFromAxisAngle(from.clone().cross(want).normalize(), Math.min(angle, 0.75) * share);
      bone.parent!.getWorldQuaternion(above); bone.getWorldQuaternion(own); bone.quaternion.copy(above.invert().multiply(turn).multiply(own)); bone.updateWorldMatrix(false, true);
    }
  }
  /** Clothes, hair, make-up and what sits on the body. Cheap to call again with the same look. */
  wear(look: Look): void {
    const key = JSON.stringify(look);
    if (key === this.worn) return;
    this.worn = key;
    this.wardrobe.wear(look); this.jewels.wear(look.worn);
  }

  /** Between the eyes, in the world. */
  eye = (): THREE.Vector3 => this.rig.at('Bip01 LEye').add(this.rig.at('Bip01 REye')).multiplyScalar(0.5);

  private play(name: string, fade?: number, loop?: boolean) {
    if (this.state === name) return;
    if (name === 'dance_lively') {
      if (!this.lively) { void dance(clipSkeletonFor(this.avatar) ?? 'female').then((c) => { this.lively = c; }); name = 'idle'; if (this.state === name) return; }
      else { this.state = name; this.anim.play(this.lively, { fade: 0.4, loop: true, inPlace: false }); return; }
    }
    const clip = this.clips.clipFor(name, this.avatar);
    if (!clip) return;
    this.state = name;
    this.anim.play(clip, { fade, loop });
  }

  /** Clip, furniture, lean and gaze. Hands and faces that need the other person follow in `touch`. */
  update(dt: number, d: Drive): void {
    this.clock += dt;
    this.base = d.ground ?? 0;
    this.at.x = d.x; this.at.z = d.z; this.at.yaw = d.yaw;
    this.rig.begin();
    const w = d.pose ? (d.w ?? 1) : 0, rest = d.rest ?? null;
    if (rest) this.lastRest = rest;
    this.settled += clamp((rest ? 1 : 0) - this.settled, -dt / 0.45, dt / 0.45);
    const s = THREE.MathUtils.smoothstep(this.settled, 0, 1);

    this.choose(dt, d, rest);
    this.anim.update(dt);

    this.root.position.set(d.x, (d.ground ?? (rest ? 0 : floorY(d.x, d.z))) + (rest ? 0 : d.lift ?? 0), d.z);
    this.root.quaternion.setFromAxisAngle(UP, d.yaw);
    if (d.tilt) this.root.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(Z, -d.tilt));
    if (s > 0 && this.lastRest) this.settle(this.lastRest, s, d.pose);
    this.root.updateMatrixWorld(true);
    if (d.step && w > 0) this.sway(d.step, w);
    if (d.pose?.crouch) this.crouch(d.pose.crouch * w);
    this.stride(dt, d, rest);

    const space = this.root.quaternion, breath = Math.sin(this.clock * 1.55 + (d.side ?? 0) * Math.PI);
    if (d.pose && w > 0) {
      const p = d.pose, share = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
      for (const [name, k] of [['Bip01 Spine', 0.3], ['Bip01 Spine1', 0.35], ['Bip01 Spine2', 0.35]] as const) this.rig.bend(name, share(p.spine, k), space, w);
      this.rig.bend('Bip01 Neck', p.neck, space, w);
      this.rig.bend('Bip01 Head', p.head, space, w);
      if (p.kick) { this.rig.bend('Bip01 R Thigh', [-58 * p.kick, 0, 0], space, w); this.rig.bend('Bip01 R Calf', [p.kick < 0 ? 75 * -p.kick : 8, 0, 0], space, w); this.rig.bend('Bip01 L Calf', [10 * Math.abs(p.kick), 0, 0], space, w); }
      if (p.legs) for (const side of ['L', 'R'] as const) {
        const more = side === 'L' ? p.legs.left ?? 0 : p.legs.right ?? 0;
        this.rig.bend(`Bip01 ${side} Thigh`, [-(p.legs.hip + more), 0, 0], space, w);
        this.rig.bend(`Bip01 ${side} Calf`, [p.legs.knee + more, 0, 0], space, w);
      }
    }
    this.rig.bend('Bip01 Spine2', [breath * -0.7, 0, 0], space);
    this.rig.bend('Bip01 Head', [breath * 0.5, 0, 0], space);

    const free = d.gaze ?? 1, yaw = clamp(lerpAngle(0, d.look - d.yaw, 1), -1.05, 1.05) * free, pitch = clamp(d.pitch, -0.7, 0.6) * free;
    this.gaze.yaw += (yaw - this.gaze.yaw) * smooth(9, dt);
    this.gaze.pitch += (pitch - this.gaze.pitch) * smooth(9, dt);
    if (rest?.kind !== 'lie') for (const [name, part] of [['Bip01 Neck', 0.4], ['Bip01 Head', 0.6]] as const)
      this.rig.bend(name, [-THREE.MathUtils.radToDeg(this.gaze.pitch) * part, 0, THREE.MathUtils.radToDeg(this.gaze.yaw) * part], space);
    this.face(dt, d.talk, d.pose ?? null, w);
  }

  private choose(dt: number, d: Drive, rest: Rest | null) {
    const turn = Math.atan2(Math.sin(d.yaw - this.heading), Math.cos(d.yaw - this.heading));
    this.heading = d.yaw;
    this.turning += ((dt > 0 ? turn / dt : 0) - this.turning) * smooth(12, dt);
    const v = Math.abs(d.speed);
    if (d.clip) { this.play(d.clip, 0.35, true); this.idleFor = 0; return; }
    if (rest) { this.play(rest.kind === 'sit' ? 'sit_chair_idle' : 'idle', 0.4); this.idleFor = 0; return; }
    if (v > 0.12) {
      this.play('walk', 0.25);
      const own = clipInfo(this.clips.clipFor('walk', this.avatar)!)?.speed ?? 1.2;
      if (this.anim.current) this.anim.current.timeScale = clamp(d.speed / own, -2, d.speed > 2.4 ? 2.3 : 2) * (1 - 0.75 * this.fly); // feet match the ground
      this.idleFor = 0;
    } else if (Math.abs(this.turning) > 0.9) {
      this.play(this.turning > 0 ? 'turn_left_90' : 'turn_right_90', 0.2, true);
      this.idleFor = 0;
    } else {
      this.idleFor += dt;
      this.play(this.idleFor > this.nextGlance ? 'idle_look_around' : 'idle', 0.35);
      if (this.idleFor > this.nextGlance + 4.4) { this.idleFor = 0; this.nextGlance = 12 + Math.random() * 16; }
    }
  }
  private heading = 0;

  /** Running and jumping. The avatars bring no clips for either, so the walk is taken further: longer strides, bent arms, a lean. */
  private stride(dt: number, d: Drive, rest: Rest | null) {
    const air = rest ? 0 : d.air ?? 0;
    if (this.air > 0.02 && air <= 0.02) this.dip = 1;
    this.air = air; this.dip *= Math.exp(-9 * dt);
    const v = rest || d.lift && !air ? 0 : d.speed;
    this.run += (THREE.MathUtils.smoothstep(v, 2.3, 3.2) - this.run) * smooth(7, dt);
    this.fly += (Math.min(1, air / 0.2) - this.fly) * smooth(20, dt);
    const k = this.run * (1 - this.fly), f = d.pose ? 0 : this.fly, space = this.root.quaternion, deg = THREE.MathUtils.radToDeg;
    if (k > 0.01) {
      const ahead = Z.clone().applyQuaternion(space), swing = (from: string, to: string) => { const a = this.rig.at(from), b = this.rig.at(to).sub(a); return Math.atan2(b.dot(ahead), -b.y); };
      for (const s of ['L', 'R'] as const) {
        const thigh = swing(`Bip01 ${s} Thigh`, `Bip01 ${s} Calf`), shin = swing(`Bip01 ${s} Calf`, `Bip01 ${s} Foot`), arm = swing(`Bip01 ${s} UpperArm`, `Bip01 ${s} Forearm`), flex = Math.max(0, thigh - shin);
        this.rig.bend(`Bip01 ${s} Thigh`, [-(deg(thigh) * 0.55 + 9) * k, 0, 0], space);
        this.rig.bend(`Bip01 ${s} Calf`, [(deg(flex) * 0.75 + 8) * k, 0, 0], space);
        if (!d.pose) { this.rig.bend(`Bip01 ${s} UpperArm`, [-(deg(arm) * 1.1 - 6) * k, 0, 0], space); this.rig.bend(`Bip01 ${s} Forearm`, [-68 * k, 0, 0], space); }
      }
      this.rig.bend('Bip01 Spine1', [10 * k, 0, 0], space); this.rig.bend('Bip01 Neck', [-6 * k, 0, 0], space);
      const low = Math.min(this.rig.at('Bip01 L Foot').y, this.rig.at('Bip01 R Foot').y) - this.root.position.y - this.rig.ankle;
      this.root.position.y -= (low - 0.025) * k; // the lower foot meets the floor, with a little spring
      this.root.updateMatrixWorld(true);
    }
    if (f > 0.01) for (const [s, thigh, calf, arm, fore] of [['L', -44, 66, -34, -36], ['R', -16, 46, -16, -44]] as const) {
      this.rig.bend(`Bip01 ${s} Thigh`, [thigh * f, 0, 0], space); this.rig.bend(`Bip01 ${s} Calf`, [calf * f, 0, 0], space);
      this.rig.bend(`Bip01 ${s} UpperArm`, [arm * f, 0, 0], space); this.rig.bend(`Bip01 ${s} Forearm`, [fore * f, 0, 0], space);
    }
    if (this.dip > 0.03 && !d.pose) this.crouch(0.11 * this.dip);
  }

  /** Puts the hips on the cushion and, when sitting, the feet on the floor. */
  private settle(r: Rest, s: number, pose?: RolePose | null) {
    const { push, slide, pedal } = pose ?? {};
    const q = new THREE.Quaternion().setFromAxisAngle(UP, r.yaw), roll = r.roll ?? 0;
    if (r.kind === 'lie') q.multiply(new THREE.Quaternion().setFromAxisAngle(Z, -THREE.MathUtils.degToRad(roll))).multiply(new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2));
    this.root.quaternion.slerp(q, s);
    this.root.updateMatrixWorld(true);
    const rise = r.kind === 'sit' ? 0.095 : 0.1 + 0.06 * Math.abs(Math.sin(THREE.MathUtils.degToRad(roll)));
    const want = vec(r.at).setY(r.at[1] + rise), ahead = new THREE.Vector3(Math.sin(r.yaw), 0, Math.cos(r.yaw)), shift = want.addScaledVector(ahead, -(slide ?? 0)).sub(this.rig.at('Bip01 Pelvis')).multiplyScalar(s);
    this.root.position.add(shift);
    this.root.updateMatrixWorld(true);
    if (r.kind !== 'sit') return;
    const left = new THREE.Vector3(ahead.z, 0, -ahead.x);
    for (const side of ['L', 'R'] as const) {
      const hip = this.rig.at(`Bip01 ${side} Thigh`), foot = hip.clone().addScaledVector(ahead, 0.44).addScaledVector(left, side === 'L' ? 0.02 : -0.02).setY(this.base + this.rig.ankle);
      if (push !== undefined) foot.addScaledVector(ahead, 0.02 + 0.3 * push).setY(this.base + 0.42);
      if (slide !== undefined) foot.addScaledVector(ahead, 0.04 + slide).setY(this.base + 0.36);
      if (pedal !== undefined) { const a = (pedal + (side === 'L' ? 0.5 : 0)) * Math.PI * 2; foot.addScaledVector(ahead, 0.15 * Math.sin(a) - 0.19).setY(this.base + 0.4 + 0.15 * Math.cos(a)); }
      this.rig.reach(`Bip01 ${side} Thigh`, `Bip01 ${side} Calf`, `Bip01 ${side} Foot`, this.rig.at(`Bip01 ${side} Foot`).lerp(foot, s), ahead.clone().setY(0.35), true);
      this.flatFoot(side, s);
    }
  }
  /** Turns a foot back to how it stands at rest, under the body's heading. */
  private flatFoot(side: HandSide, w: number) {
    const name = `Bip01 ${side} Foot`, heading = new THREE.Euler().setFromQuaternion(this.root.quaternion, 'YXZ').y;
    const away = new THREE.Quaternion().setFromAxisAngle(UP, heading).multiply(this.rig.frame(name).invert());
    this.rig.spin(this.rig.bone(name), new THREE.Quaternion().slerp(away, w));
  }
  /** Both arms straight out over the head, whichever way the body lies. */
  stretch() {
    const up = UP.clone().applyQuaternion(this.root.quaternion), ahead = Z.clone().applyQuaternion(this.root.quaternion);
    for (const s of ['L', 'R'] as const) { const from = this.rig.at(`Bip01 ${s} UpperArm`); this.rig.reach(`Bip01 ${s} UpperArm`, `Bip01 ${s} Forearm`, `Bip01 ${s} Hand`, from.addScaledVector(up, 0.56).addScaledVector(ahead, 0.1), ahead); }
  }
  /** Hips down and back a little, feet where they were. */
  private crouch(by: number) {
    const ahead = Z.clone().applyQuaternion(this.root.quaternion), feet = (['L', 'R'] as const).map((s) => [s, this.rig.at(`Bip01 ${s} Foot`)] as const);
    this.root.position.addScaledVector(UP, -by).addScaledVector(ahead, by * -0.3);
    this.root.updateMatrixWorld(true);
    for (const [s, to] of feet) { this.rig.reach(`Bip01 ${s} Thigh`, `Bip01 ${s} Calf`, `Bip01 ${s} Foot`, to, ahead, true); this.flatFoot(s, 1); }
  }
  /** Step left, close, step right, close: hips above the feet, one foot in the air at a time. */
  private sway(p: { side: number; every: number; t: number }, w: number) {
    const beat = ((p.t / p.every) % 4 + 4) % 4, n = Math.floor(beat), k = THREE.MathUtils.smoothstep(beat - n, 0.1, 0.9), a = p.side;
    const [l0, l1, r0, r1] = ([[0, a, 0, 0], [a, a, 0, a], [a, a, a, 0], [a, 0, 0, 0]] as const)[n]!;
    const [fl, fr] = [l0 + (l1 - l0) * k - a / 2, r0 + (r1 - r0) * k - a / 2], lift = Math.sin(Math.PI * k) * 0.035, left = X.clone().applyQuaternion(this.root.quaternion);
    const feet = { L: this.rig.at('Bip01 L Foot'), R: this.rig.at('Bip01 R Foot') };
    this.root.position.addScaledVector(left, ((fl + fr) / 2) * w).addScaledVector(UP, -0.012 * w);
    this.root.updateMatrixWorld(true);
    for (const side of ['L', 'R'] as const) {
      const moving = side === (n === 0 || n === 3 ? 'L' : 'R');
      const to = feet[side].addScaledVector(left, (side === 'L' ? fl : fr) * w).addScaledVector(UP, (moving ? lift : 0) * w);
      this.rig.reach(`Bip01 ${side} Thigh`, `Bip01 ${side} Calf`, `Bip01 ${side} Foot`, to, Z.clone().applyQuaternion(this.root.quaternion), true);
      this.flatFoot(side, w);
    }
  }

  /** The part of a shared pose that depends on where the other body is. Call after both bodies have been updated. */
  touch(p: RolePose, w: number, other: Body, anchor: { x: number; z: number; yaw: number }): void {
    if (w <= 0) return;
    const fit = other.rig.shoulder / 1.36, heading = this.root.quaternion;
    if (p.face) {
      const { from, to, spine } = p.face, chain = [['Bip01 Spine1', spine ?? 0.35], ['Bip01 Spine2', spine ?? 0.35], ['Bip01 Neck', 0.8]] as const;
      this.rig.lean(chain.map(([n, k]) => [n, k]), () => this.rig.point('Bip01 Head', from), other.rig.point('Bip01 Head', to), w, 1);
    }
    for (const c of p.contacts) {
      const s = c.hand, arm = `Bip01 ${s} UpperArm`, fore = `Bip01 ${s} Forearm`, hand = `Bip01 ${s} Hand`;
      const target = c.to === 'space'
        ? vec([c.offset[0], 0, c.offset[2]]).applyAxisAngle(UP, anchor.yaw).add(new THREE.Vector3(anchor.x, this.base + c.offset[1], anchor.z))
        : (c.to === 'self' ? this : other).rig.point(c.bone ?? 'Bip01 Spine2', c.offset, c.to === 'self' ? 1 : fit);
      const pole = vec(c.elbow ?? [s === 'L' ? 0.6 : -0.6, -1, -0.3]).applyQuaternion(heading).normalize();
      this.rig.reach(arm, fore, hand, this.rig.at(hand).lerp(target, w), pole);
      if (c.fingers && c.palm) this.rig.aimHand(s, vec(c.fingers).applyQuaternion(heading), vec(c.palm).applyQuaternion(heading), w);
      if (c.curl) this.rig.curl(s, c.curl * w);
    }
  }

  private face(dt: number, talk: number, p: RolePose | null, w: number) {
    const a = this.avatar, b = this.blink, e = this.eyes;
    b.next -= dt;
    if (b.next <= 0) { b.t = 0; b.next = 2 + Math.random() * 4; }
    b.t += dt;
    const shut = (p?.eyesClosed ?? 0) * w;
    this.lids += (shut - this.lids) * smooth(5, dt);
    const lid = Math.max(this.lids, b.t < 0.07 ? b.t / 0.07 : Math.max(0, 1 - (b.t - 0.07) / 0.13));
    a.setMorph('AK_09_EyeBlinkLeft', lid); a.setMorph('AK_10_EyeBlinkRight', lid);
    this.smile += (0.16 + ((p?.smile ?? 0.16) - 0.16) * w - this.smile) * smooth(4, dt);
    a.setMorph('AK_44_MouthSmileLeft', this.smile); a.setMorph('AK_45_MouthSmileRight', this.smile);

    e.next -= dt;
    if (e.next <= 0) { e.next = 0.6 + Math.random() * 2.6; e.tx = (Math.random() - 0.5) * 0.36; e.ty = (Math.random() - 0.5) * 0.2; }
    e.x += (e.tx - e.x) * smooth(30, dt); e.y += (e.ty - e.y) * smooth(30, dt);
    a.setMorph('AK_15_EyeLookOutLeft', Math.max(0, e.x)); a.setMorph('AK_14_EyeLookInRight', Math.max(0, e.x));
    a.setMorph('AK_13_EyeLookInLeft', Math.max(0, -e.x)); a.setMorph('AK_16_EyeLookOutRight', Math.max(0, -e.x));
    a.setMorph('AK_17_EyeLookUpLeft', Math.max(0, e.y)); a.setMorph('AK_18_EyeLookUpRight', Math.max(0, e.y));
    a.setMorph('AK_11_EyeLookDownLeft', Math.max(0, -e.y)); a.setMorph('AK_12_EyeLookDownRight', Math.max(0, -e.y));

    this.mouth += (clamp(talk, 0, 1) - this.mouth) * smooth(talk > this.mouth ? 28 : 14, dt);
    const m = this.mouth, t = this.clock;
    a.setMorph('AK_25_JawOpen', m * 0.42);
    a.setMorph('AA_VI_10_aa', m * 0.5 * (0.5 + 0.5 * Math.sin(t * 11)));
    a.setMorph('AA_VI_13_O', m * 0.45 * (0.5 + 0.5 * Math.sin(t * 7.3 + 1)));
    a.setMorph('AA_VI_11_E', m * 0.4 * (0.5 + 0.5 * Math.sin(t * 8.9 + 2.4)));
  }

  dispose() { this.anim.dispose(); this.root.removeFromParent(); this.avatar.dispose({ keepImages: true }); }
}
