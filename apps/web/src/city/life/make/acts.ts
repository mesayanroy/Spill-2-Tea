import * as THREE from 'three';
import { Rig } from '../../../avatar/rig';

/** The joints that are left of the eighty: fingers move as one, the face moves with the head. Parents come first. */
export const JOINTS = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L Hand', 'L Finger2', 'R Clavicle', 'R UpperArm', 'R Forearm', 'R Hand', 'R Finger2', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0'] as const;
export const PARENTS = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 9, 4, 11, 12, 13, 14, 1, 16, 17, 18, 1, 20, 21, 22] as const;
export type Track = { node: string; path: 'rotation' | 'translation'; times: Float32Array; values: Float32Array };
export type Clip = { name: string; tracks: Track[]; seconds: number };
export type Frame = { hip: THREE.Vector3; turns: THREE.Quaternion[] };
export type Act = { name: string; seconds: number; frames: Frame[] };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), SIDES = [['L', 1], ['R', -1]] as const;
const RAD = Math.PI / 180, ZERO = Q(), smooth = (v: number, a: number, b: number) => THREE.MathUtils.smoothstep(v, a, b);

/** One avatar that is posed by hand or by clips, to be photographed joint by joint. */
export class Puppet {
  readonly rig: Rig;
  private readonly rest = new Map<THREE.Object3D, [THREE.Vector3, THREE.Quaternion]>();
  constructor(readonly root: THREE.Object3D, private readonly clips: ReadonlyMap<string, Clip>) {
    root.traverse((o) => { this.rest.set(o, [o.position.clone(), o.quaternion.clone()]); });
    this.rig = new Rig(root);
  }
  private node(name: string): THREE.Object3D | null { let hit: THREE.Object3D | null = null; this.root.traverse((o) => { if (o.name === name) hit = o; }); return hit; }
  get(name: string): Clip { const c = this.clips.get(name); if (!c) throw new Error(`no clip ${name}`); return c; }
  /** The pose of a clip at a moment. The way it travels is taken out, so that the body stays over the origin, but not its swaying. */
  pose(name: string, t: number): this {
    const clip = this.get(name);
    for (const [o, [p, q]] of this.rest) { o.position.copy(p); o.quaternion.copy(q); }
    this.rig.begin();
    for (const track of clip.tracks) {
      const o = this.node(track.node); if (!o || (track.path === 'translation' && track.node !== 'Bip01')) continue;
      const { times, values } = track, w = track.path === 'rotation' ? 4 : 3, last = times.length - 1; let i = 0; while (i < last - 1 && times[i + 1]! < t) i++;
      const k = last ? THREE.MathUtils.clamp((t - times[i]!) / (times[i + 1]! - times[i]!), 0, 1) : 0, a = i * w, b = Math.min(last, i + 1) * w;
      if (w === 4) o.quaternion.set(values[a]!, values[a + 1]!, values[a + 2]!, values[a + 3]!).slerp(Q().set(values[b]!, values[b + 1]!, values[b + 2]!, values[b + 3]!), k);
      else {
        o.position.set(values[a]!, values[a + 1]!, values[a + 2]!).lerp(V(values[b], values[b + 1], values[b + 2]), k);
        const end = last * 3, u = t / clip.seconds; o.position.x -= values[0]! + (values[end]! - values[0]!) * u; o.position.z -= values[2]! + (values[end + 2]! - values[2]!) * u;
      }
    }
    this.root.updateMatrixWorld(true);
    return this;
  }
  /** Moves everything so that the hips are there. */
  hips(to: THREE.Vector3): this { this.root.position.add(to.clone().sub(this.rig.at('Bip01 Pelvis'))); this.root.updateMatrixWorld(true); return this; }
  bend(name: string, d: [number, number, number]): this { this.rig.bend(`Bip01 ${name}`, d, ZERO); return this; }
  hand(s: 'L' | 'R', to: THREE.Vector3, fingers: THREE.Vector3, palm: THREE.Vector3, grip = 0, elbow?: THREE.Vector3): this {
    this.rig.reach(`Bip01 ${s} UpperArm`, `Bip01 ${s} Forearm`, `Bip01 ${s} Hand`, to, elbow ?? V(s === 'L' ? 0.7 : -0.7, -1, -0.35).normalize());
    this.rig.aimHand(s, fingers, palm, 1);
    if (grip) { const axis = V().crossVectors(fingers.clone().normalize(), palm.clone().normalize()).normalize(); this.rig.spin(this.rig.bone(`Bip01 ${s} Finger2`), Q().setFromAxisAngle(axis, grip)); }
    return this;
  }
  /** Puts an ankle somewhere with the knee forward, the sole tipped by `tip` degrees (toes down when positive). */
  foot(s: 'L' | 'R', ankle: THREE.Vector3, tip = 0, knee = V(0, 0.35, 1)): this {
    this.rig.reach(`Bip01 ${s} Thigh`, `Bip01 ${s} Calf`, `Bip01 ${s} Foot`, ankle, knee, true);
    this.rig.spin(this.rig.bone(`Bip01 ${s} Foot`), this.rig.frame(`Bip01 ${s} Foot`).invert()); return this.bend(`${s} Foot`, [tip, 0, 0]);
  }
  /** Where the joints are now, each turned against its parent. */
  shot(): Frame {
    const world = JOINTS.map((j) => this.rig.bone(`Bip01 ${j}`).getWorldQuaternion(Q()));
    return { hip: this.rig.at('Bip01 Pelvis'), turns: world.map((q, i) => (PARENTS[i]! < 0 ? q.clone() : world[PARENTS[i]!]!.clone().invert().multiply(q))) };
  }
}

/** A closed circle out of a stretch of a long clip: its end melts into what came before its start. */
function loop(p: Puppet, name: string, from: number, seconds: number, n: number, melt = 1.2, then?: (p: Puppet, u: number) => void): Frame[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * seconds, at = (s: number) => { p.pose(name, from + s); then?.(p, i / n); return p.shot(); }, a = at(t), k = smooth(t, seconds - melt, seconds);
    if (!k) return a;
    const b = at(t - seconds); a.hip.lerp(b.hip, k); a.turns.forEach((q, j) => { q.slerp(b.turns[j]!, k); }); return a;
  });
}
const whole = (p: Puppet, name: string, n: number): Frame[] => { const s = p.get(name).seconds; return Array.from({ length: n }, (_, i) => p.pose(name, (i / n) * s).shot()); };

/** A smooth closed curve through values at parts of the circle. */
function round(points: readonly (readonly [number, number])[]): (u: number) => number {
  const n = points.length, at = (i: number) => { const k = ((i % n) + n) % n; return [points[k]![0] + Math.floor(i / n), points[k]![1]] as const; };
  return (u) => { u -= Math.floor(u); let i = n - 1; while (i >= 0 && points[i]![0] > u) i--; const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), h = c[0] - b[0], t = (u - b[0]) / h, m1 = ((c[1] - a[1]) / (c[0] - a[0])) * h, m2 = ((d[1] - b[1]) / (d[0] - b[0])) * h, t2 = t * t, t3 = t2 * t; return b[1] * (2 * t3 - 3 * t2 + 1) + m1 * (t3 - 2 * t2 + t) + c[1] * (3 * t2 - 2 * t3) + m2 * (t3 - t2); };
}
// How hip, knee and ankle bend in an easy run, over one stride that begins when the foot lands. The foot is on the ground for the first 36 %.
const HIP = round([[0, 27], [0.1, 21], [0.2, 6], [0.3, -12], [0.37, -21], [0.46, -14], [0.56, 6], [0.68, 30], [0.8, 42], [0.9, 37]]), KNEE = round([[0, 17], [0.08, 30], [0.15, 38], [0.25, 28], [0.35, 15], [0.45, 38], [0.56, 78], [0.66, 98], [0.76, 86], [0.87, 45], [0.95, 17]]), ANKLE = round([[0, 4], [0.1, 14], [0.18, 19], [0.27, 10], [0.36, -20], [0.44, -20], [0.58, -6], [0.75, 4], [0.9, 7]]);
export const DOWN = 0.36;
/** A run. The avatars bring none, so it is made from how joints bend in one, with the standing pose for all that is left. `long` is one stride in metres. */
function jog(p: Puppet, n: number, long: number): Frame[] {
  const { rig } = p, leg = rig.home('Bip01 L Thigh').distanceTo(rig.home('Bip01 L Calf')) + rig.home('Bip01 L Calf').distanceTo(rig.home('Bip01 L Foot')), ankle = rig.ankle;
  const legs = (u: number) => {
    p.pose('idle', 0); p.hips(V(0, leg + ankle + 0.02, 0));
    const w = Math.sin(u * Math.PI * 2 + 0.6);
    p.bend('Pelvis', [4, 0, -5 * w]).bend('Spine1', [6, 1.5 * w, 6 * w]).bend('Spine2', [3, 0, 7 * w]).bend('Neck', [-5, 0, -5 * w]).bend('Head', [-6, 0, -4 * w]);
    for (const [s, m] of SIDES) {
      const v = s === 'L' ? u : u + 0.5, from = rig.at(`Bip01 ${s} Thigh`), a = (HIP(v) + 3) * RAD, b = a - KNEE(v) * RAD, l1 = rig.home(`Bip01 ${s} Thigh`).distanceTo(rig.home(`Bip01 ${s} Calf`)), knee = from.clone().add(V(0, -Math.cos(a) * l1, Math.sin(a) * l1)), foot = knee.clone().add(V(-0.012 * m, -Math.cos(b) * (leg - l1), Math.sin(b) * (leg - l1)));
      p.foot(s, foot, KNEE(v) - HIP(v) - 3 - ANKLE(v), V(0.06 * m, Math.sin(a), Math.cos(a)));
      // Arms go with the other leg, bent, the hands loosely closed.
      const q = Math.cos(v * Math.PI * 2 - 0.25), up = rig.at(`Bip01 ${s} UpperArm`), swing = (-14 - 27 * q) * RAD, elbow = up.clone().add(V(0.09 * m, -0.26 * Math.cos(swing), 0.26 * Math.sin(swing))), bent = swing + (92 - 14 * q) * RAD, hand = elbow.clone().add(V((-0.07 - 0.03 * (1 - q)) * m, -0.25 * Math.cos(bent), 0.25 * Math.sin(bent)));
      p.hand(s, hand, V(-0.25 * m, 0.25, 1), V(-1 * m, -0.1, 0.1), 1.0, elbow.clone().sub(up).add(V(0.1 * m, 0, -0.2)));
    }
    return p;
  };
  // While a foot is down it stays where it landed: it goes back as fast as the body goes on.
  const frames: Frame[] = [], sole = (s: string) => Math.min(rig.at(`Bip01 ${s} Foot`).y - ankle, rig.at(`Bip01 ${s} Toe0`).y - rig.home(`Bip01 ${s} Toe0`).y), half = (DOWN * long) / 2;
  const heights = Array.from({ length: n }, (_, i) => { const u = i / n; legs(u); const v = u % 0.5; return v < DOWN ? -sole(u < 0.5 ? 'L' : 'R') : NaN; }), land = heights[0]!, off = heights[Math.floor(DOWN * n)]!, air = 0.5 - DOWN;
  for (let i = 0; i < n; i++) {
    const u = i / n, v = u % 0.5, s = u < 0.5 ? 'L' : 'R'; legs(u);
    let y = heights[i]!; if (Number.isNaN(y)) { const k = (v - DOWN) / air; y = off + (land - off) * k + 0.035 * 4 * k * (1 - k); }
    // The spring of a run: lowest in the middle of the step.
    p.hips(rig.at('Bip01 Pelvis').add(V(0, y, 0)));
    if (v < DOWN) { const z = half - v * long - 0.07, a = rig.at(`Bip01 ${s} Foot`), tip = Math.max(0, (v - 0.2) / (DOWN - 0.2)) ** 1.5 * 42, reach = V(a.x * 0.6, ankle + Math.sin(tip * RAD) * 0.13, z + 0.02 + (1 - Math.cos(tip * RAD)) * 0.1); p.foot(s, reach, tip, V(0, 0.3, 1)); if (tip) p.bend(`${s} Toe0`, [-tip * 0.8, 0, 0]); }
    frames.push(p.shot());
  }
  return frames;
}

/** Every act of one skeleton. `stride` is the length of a running stride in metres. */
export function acts(p: Puppet, stride: number): Act[] {
  const { rig } = p, SEAT = 0.45, ankle = rig.ankle, sit = (q: Puppet, cushion: number) => q.hips(V(0, cushion + 0.095, 0));
  const chair = (q: Puppet) => { sit(q, SEAT); for (const [s, m] of SIDES) { const h = rig.at(`Bip01 ${s} Thigh`); q.foot(s, V(h.x + 0.02 * m, ankle, h.z + 0.44)); } };
  const wave = p.get('wave').seconds, look = p.get('idle_look_around').seconds, walk = p.get('walk').seconds;
  const serve = (q: Puppet, u: number) => {
    const a = u * Math.PI * 2, pass = smooth(Math.sin(a), 0, 0.8), look2 = smooth(Math.cos(a + 0.5), 0.2, 0.8);
    q.bend('Spine1', [5, 0, 4 * Math.sin(a)]).bend('Neck', [10 - 14 * look2, 0, 8 * Math.sin(a)]).bend('Head', [9 - 12 * look2, 0, 6 * Math.sin(a)]);
    q.hand('L', V(0.19 + 0.03 * Math.sin(a * 2), 1.05, 0.36), V(-0.35, -0.1, 1), V(-0.15, -1, 0), 0.35); q.hand('R', V(-0.2 + 0.12 * pass, 1.07 + 0.05 * Math.sin(pass * Math.PI), 0.33 + 0.13 * pass), V(0.3, 0, 1), V(0.9, -0.5, 0), 0.6);
  };
  const ride = (q: Puppet) => { sit(q, SEAT); q.bend('Spine', [5, 0, 0]).bend('Spine1', [3, 0, 0]).bend('Neck', [-4, 0, 0]); for (const [s, m] of SIDES) { q.foot(s, V(0.11 * m, ankle - 0.05, 0.36)); q.hand(s, V(0.275 * m, 0.685, 0.36), V(-0.1 * m, -0.25, 1), V(0, -1, -0.2), 1.35, V(0.8 * m, -0.8, -0.3)); } };
  const cycle = (q: Puppet, u: number) => {
    sit(q, SEAT); const a = u * Math.PI * 2; q.bend('Pelvis', [8, 2 * Math.cos(a), 0]).bend('Spine', [7, 0, 0]).bend('Spine1', [6, 0, 0]).bend('Neck', [-9, 0, 0]).bend('Head', [-8, 0, 0]);
    for (const [s, m] of SIDES) { const b = s === 'L' ? a : a + Math.PI, tip = 8 - 14 * Math.sin(b); q.foot(s, V(0.115 * m, -0.21 + 0.165 * Math.cos(b) + 0.105, 0.18 + 0.165 * Math.sin(b) - 0.1), tip, V(0.05 * m, 0.4, 1)); q.hand(s, V(0.262 * m, 0.53, 0.245), V(-0.15 * m, -0.3, 1), V(0, -1, -0.2), 1.4, V(0.8 * m, -0.7, -0.4)); }
  };
  const drive = (q: Puppet, u: number) => {
    sit(q, 0.3); const a = Math.sin(u * Math.PI * 2) * 0.09; q.bend('Pelvis', [-9, 0, 0]).bend('Neck', [5, 0, 0]).bend('Head', [3, 0, 0]);
    for (const [s, m] of SIDES) { q.foot(s, V(0.1 * m, 0.13, 0.62), -28, V(0.1 * m, 1, 0.4)); q.hand(s, V(0.185 * Math.cos(a) * m, 0.71 + 0.185 * Math.sin(a) * m, 0.42), V(-0.25 * m, 0.55, 0.85), V(-0.9 * m, -0.1, 0.45), 1.2, V(0.7 * m, -1, 0)); }
  };
  return [
    { name: 'walk', seconds: walk, frames: whole(p, 'walk', 24) },
    { name: 'jog', seconds: 0.74, frames: jog(p, 24, stride) },
    { name: 'stand', seconds: 9, frames: loop(p, 'idle', 1.3, 9, 45) },
    { name: 'look', seconds: look, frames: whole(p, 'idle_look_around', 40) },
    { name: 'sit', seconds: 12, frames: loop(p, 'sit_chair_idle', 1.5, 12, 48, 1.5, chair) },
    { name: 'talk', seconds: 13, frames: loop(p, 'talk', 1.3, 13, 104) },
    { name: 'phone', seconds: 9, frames: loop(p, 'phone_text', 6, 9, 45) },
    { name: 'wave', seconds: wave, frames: whole(p, 'wave', Math.round(wave * 14)) },
    { name: 'serve', seconds: 5, frames: loop(p, 'idle', 1.3, 5, 40, 1, serve) },
    { name: 'ride', seconds: 5, frames: loop(p, 'sit_chair_idle', 1.5, 5, 10, 1, ride) },
    { name: 'cycle', seconds: 1, frames: Array.from({ length: 20 }, (_, i) => { p.pose('sit_chair_idle', 2); cycle(p, i / 20); return p.shot(); }) },
    { name: 'drive', seconds: 6, frames: loop(p, 'sit_chair_idle', 1.5, 6, 18, 1, drive) },
  ];
}
