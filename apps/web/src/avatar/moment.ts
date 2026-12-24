import { ENTER_SEC, EXIT_SEC, PAIRS, POSES, WALK_SPEED, lerpAngle, roleSpot, spotOf, type PairId, type PairPose, type PairView, type Pose, type RolePose, type Side } from '@s2t/shared';
import type { Body, Drive, Rest } from './Body';

export type Spot = { x: number; z: number; yaw: number };
const ease = (v: number) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };

/** How far both have taken up the pose at this moment of the server's clock: enter, hold, leave. */
export function taken(p: Pick<PairView, 'startAt' | 'stopAt'>, now: number): number {
  const into = ease((now - p.startAt) / 1000 / ENTER_SEC);
  return p.stopAt ? into * (1 - ease((now - p.stopAt) / 1000 / EXIT_SEC)) : into;
}
/** The shared centre. It turns slowly while dancing. */
export function centre(p: PairView, pose: PairPose, now: number): Spot {
  const t = Math.max(0, Math.min(now, p.stopAt || now) - p.startAt) / 1000;
  return { x: p.x, z: p.z, yaw: p.yaw + (((pose.turn ?? 0) * Math.PI) / 180) * t };
}

export type Part = Omit<Drive, 'look' | 'pitch' | 'talk'> & { role: RolePose | null };
/** Where one person is and what their body does. `from` is where they stood when the moment began. */
export function part(p: PairView, side: Side, from: Spot, now: number, leader: Pose | null): Part {
  const action = p.action as PairId, def = PAIRS[action], pose = POSES[action], role = pose?.[side] ?? null, w = role ? taken(p, now) : 0;
  const idle: Part = { x: from.x, z: from.z, yaw: from.yaw, speed: 0, role, pose: role, w, side: side === 'a' ? 0 : 1 };
  if (!pose || !role) return idle;
  if (action === 'hold_hands' && leader) { // the asker leads, the other walks beside
    if (side === 'a') return { ...idle, x: leader.x, z: leader.z, yaw: leader.yaw, speed: leader.speed, gaze: 1 };
    const at = roleSpot(leader, role), k = ease((now - p.askedAt) / Math.max(300, p.startAt - p.askedAt));
    return { ...idle, x: from.x + (at.x - from.x) * k, z: from.z + (at.z - from.z) * k, yaw: lerpAngle(from.yaw, at.yaw, k), speed: k < 1 ? WALK_SPEED : leader.speed, gaze: 1 };
  }
  const anchor = centre(p, pose, now), at = roleSpot(anchor, role), t = Math.max(0, now - p.startAt) / 1000;
  const calm = 1 - 0.75 * w;
  if (def.where === 'sofa' || def.where === 'bed') {
    const rest: Rest | null = now >= p.askedAt + 250 && !(p.stopAt && now - p.stopAt > 150) ? { kind: role.lying === undefined ? 'sit' : 'lie', at: [at.x, role.at[1], at.z], yaw: at.yaw, roll: role.lying } : null;
    return { ...idle, rest, clip: null, gaze: calm };
  }
  // Walk over during the approach, facing the way one goes, then turn to the other.
  const far = Math.hypot(at.x - from.x, at.z - from.z), k = ease((now - p.askedAt) / Math.max(300, p.startAt - p.askedAt - 100)), there = k >= 1;
  const facing = lerpAngle(from.yaw, at.yaw, ease(k * 1.6 - 0.4)), going = Math.atan2(at.x - from.x, at.z - from.z);
  const forwards = Math.cos(going - facing) >= -0.1 ? 1 : -1, speed = there || far < 0.12 ? 0 : (far / Math.max(0.3, (p.startAt - p.askedAt) / 1000)) * 1.5 * Math.sin(Math.PI * k) * forwards;
  return {
    ...idle, x: from.x + (at.x - from.x) * k, z: from.z + (at.z - from.z) * k, yaw: there ? at.yaw : facing, speed, gaze: calm,
    clip: there && role.clip !== 'idle' && !p.stopAt ? role.clip : null,
    step: pose.sway && !p.stopAt ? { ...pose.sway, t: side === 'a' ? t : t + pose.sway.every * 2 } : null, // facing each other, so left is right
  };
}

/** After both bodies have moved: hands and faces find each other. */
export function join(p: PairView, a: Body, b: Body, now: number, leader: Pose | null) {
  const pose = POSES[p.action as PairId];
  if (!pose) return;
  const w = taken(p, now), anchor = p.action === 'hold_hands' && leader ? leader : centre(p, pose, now);
  a.touch(pose.a, w, b, anchor);
  b.touch(pose.b, w, a, anchor);
}

export function restOf(seat: string): (Spot & { rest: Rest | null; lift: number }) | null {
  const s = spotOf(seat);
  if (!s) return null;
  if (s.anchor.pose === 'stand') return { x: s.at[0], z: s.at[2], yaw: s.yaw, rest: null, lift: s.at[1] };
  return { x: s.at[0] + Math.sin(s.yaw) * 0.5, z: s.at[2] + Math.cos(s.yaw) * 0.5, yaw: s.yaw, lift: 0, rest: { kind: s.anchor.pose, at: s.at, yaw: s.yaw } };
}
