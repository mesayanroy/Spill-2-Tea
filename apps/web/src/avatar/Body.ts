import { lerpAngle } from '@s2t/shared';
import { AvatarAnimator, clipInfo, clipSkeletonFor, clipSetUrl, loadAvatar, loadClipSet, type Avatar, type ClipSet } from 'rocketbox-threejs';
import * as THREE from 'three';

/** First-person camera sees layer 0. Mirrors also see layer 1, where your own head lives. */
export const HEAD_LAYER = 1;
const BASE = '/avatars';
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export type Drive = { yaw: number; look: number; pitch: number; speed: number; talk: number };

/** One person: walking, idling, breathing, blinking, looking and talking. */
export class Body {
  readonly root = new THREE.Group();
  /** Height of the eyes above the floor when standing. */
  readonly eyeHeight: number;
  private anim: AvatarAnimator;
  private state = '';
  private neck: THREE.Object3D;
  private head: THREE.Object3D;
  private rest = { neck: new THREE.Quaternion(), head: new THREE.Quaternion() };
  private gaze = { yaw: 0, pitch: 0 };
  private blink = { next: 2, t: 1 };
  private eyes = { next: 1, x: 0, y: 0, tx: 0, ty: 0 };
  private idleFor = 0;
  private nextGlance = 14;
  private clock = Math.random() * 100;
  private mouth = 0;
  private turning = 0;

  static async load(id: string, own: boolean, signal?: AbortSignal): Promise<Body> {
    const avatar = await loadAvatar({ id, lod: 'mid', baseUrl: BASE }, { signal, castShadow: true, receiveShadow: true });
    const clips = await loadClipSet(clipSetUrl(clipSkeletonFor(avatar) ?? 'female', BASE));
    return new Body(avatar, clips, own);
  }

  private constructor(readonly avatar: Avatar, private clips: ClipSet, own: boolean) {
    this.root.add(avatar.scene);
    this.neck = avatar.getBone('Bip01 Neck')!;
    this.head = avatar.getBone('Bip01 Head')!;
    this.anim = new AvatarAnimator(avatar, { inPlace: true, fade: 0.28 });
    this.play('idle', 0);
    this.anim.update(0);
    this.root.updateMatrixWorld(true);
    const at = new THREE.Vector3();
    (avatar.getBone('Bip01 LEye') ?? this.head).getWorldPosition(at);
    this.eyeHeight = at.y;
    if (own) {
      for (const m of avatar.skinnedMeshes) if (/_(head|opacity)/i.test((m.material as THREE.Material).name)) m.layers.set(HEAD_LAYER);
      // The hidden head would leave a headless shadow, so an invisible ball casts it instead.
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
      ball.castShadow = true;
      ball.position.set(0.09, 0.02, 0); // Biped bones point along x
      this.head.add(ball);
    }
    this.avatar.setMorph('AK_44_MouthSmileLeft', 0.16);
    this.avatar.setMorph('AK_45_MouthSmileRight', 0.16);
  }

  private play(name: string, fade?: number, loop?: boolean) {
    if (this.state === name) return;
    const clip = this.clips.clipFor(name, this.avatar);
    if (!clip) return;
    this.state = name;
    this.anim.play(clip, { fade, loop });
  }

  update(dt: number, d: Drive): void {
    this.clock += dt;
    // Put back what the last frame added on top of the clip: the mixer skips bones whose clip value did not change.
    if (this.clock && this.rest.neck.lengthSq()) { this.neck.quaternion.copy(this.rest.neck); this.head.quaternion.copy(this.rest.head); }

    const turn = Math.atan2(Math.sin(d.yaw - this.root.rotation.y), Math.cos(d.yaw - this.root.rotation.y));
    this.root.rotation.y = d.yaw;
    this.turning += ((dt > 0 ? turn / dt : 0) - this.turning) * smooth(12, dt);

    const v = Math.abs(d.speed);
    if (v > 0.12) {
      this.play('walk', 0.25);
      const own = clipInfo(this.clips.clipFor('walk', this.avatar)!)?.speed ?? 1.2;
      if (this.anim.current) this.anim.current.timeScale = clamp(d.speed / own, -2, 2); // feet match the ground
      this.idleFor = 0;
    } else if (Math.abs(this.turning) > 0.9) {
      this.play(this.turning > 0 ? 'turn_left_90' : 'turn_right_90', 0.2, true);
      this.idleFor = 0;
    } else {
      this.idleFor += dt;
      const glancing = this.idleFor > this.nextGlance;
      this.play(glancing ? 'idle_look_around' : 'idle', 0.35);
      if (this.idleFor > this.nextGlance + 4.4) { this.idleFor = 0; this.nextGlance = 12 + Math.random() * 16; }
    }
    this.anim.update(dt);
    this.rest.neck.copy(this.neck.quaternion);
    this.rest.head.copy(this.head.quaternion);

    const yaw = clamp(lerpAngle(0, d.look - d.yaw, 1), -1.05, 1.05), pitch = clamp(d.pitch, -0.7, 0.6);
    this.gaze.yaw += (yaw - this.gaze.yaw) * smooth(9, dt);
    this.gaze.pitch += (pitch - this.gaze.pitch) * smooth(9, dt);
    this.bend(this.neck, d.yaw, 0.4);
    this.bend(this.head, d.yaw, 0.6);
    this.face(dt, d.talk);
  }

  /** Turns a bone by part of the gaze, in world space, on top of the clip. */
  private bend(bone: THREE.Object3D, bodyYaw: number, part: number) {
    const parent = bone.parent!;
    parent.updateWorldMatrix(true, false);
    const pq = parent.getWorldQuaternion(new THREE.Quaternion());
    const look = bodyYaw + this.gaze.yaw * part;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(look), 0, -Math.sin(look)), -this.gaze.pitch * part)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.gaze.yaw * part));
    bone.quaternion.premultiply(pq.clone().invert().multiply(q).multiply(pq));
  }

  private face(dt: number, talk: number) {
    const a = this.avatar, b = this.blink, e = this.eyes;
    b.next -= dt;
    if (b.next <= 0) { b.t = 0; b.next = 2 + Math.random() * 4; }
    b.t += dt;
    const lid = b.t < 0.07 ? b.t / 0.07 : Math.max(0, 1 - (b.t - 0.07) / 0.13);
    a.setMorph('AK_09_EyeBlinkLeft', lid); a.setMorph('AK_10_EyeBlinkRight', lid);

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
