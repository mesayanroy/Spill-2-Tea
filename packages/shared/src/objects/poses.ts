import raw from './poses.json' with { type: 'json' };
import type { PairId, Vec3 } from './types';

export type Side = 'a' | 'b';
/** A hand reaching for a point on the other body, on one's own body, or in the pair's shared space. */
export type Contact = {
  hand: 'L' | 'R'; to: 'other' | 'self' | 'space'; bone?: string;
  /** From the bone, in metres: x to that person's own left, y up, z forward, turning with the bone. For `space`: x, height, z from the anchor. */
  offset: Vec3;
  /** Which way the elbow points: own left, up, forward. */
  elbow?: Vec3;
  /** Turn of the palm: the way the fingers point and the way the palm faces, own left, up, forward. */
  fingers?: Vec3; palm?: Vec3;
  /** How far the fingers close, 0 flat to 1 fist. */
  curl?: number;
};
export type RolePose = {
  /** Metres the hips go down while the feet stay put. */
  crouch?: number;
  /** Sitting: how far the legs push away, 0 to 1. */
  push?: number;
  /** Sitting: how far the seat has rolled back, in metres. */
  slide?: number;
  /** Sitting on a bike: where the pedals are, in turns. */
  pedal?: number;
  /** Where the feet (or hips, on furniture) are from the anchor: left, up, forward. */
  at: Vec3; yaw: number; clip: string;
  /** Lean and turn in degrees: [forward, to the left, turn to the left]. */
  spine: Vec3; neck: Vec3; head: Vec3;
  /** Lying down, rolled this many degrees onto the left side. 0 is on the back. */
  lying?: number;
  /** Bends both hips and knees, in degrees, with extra for one side. */
  /** The right leg swings: -1 behind, 1 in front. */
  kick?: number;
  legs?: { hip: number; knee: number; left?: number; right?: number };
  /** Brings a point of the own head to a point of the other's: own left, up, forward from the head bone. */
  face?: { from: Vec3; to: Vec3; spine?: number };
  eyesClosed?: number; smile?: number;
  contacts: Contact[];
};
export type PairPose = { a: RolePose; b: RolePose; /** Turns the couple slowly, degrees per second. */ turn?: number; /** Step from foot to foot: metres and seconds. */ sway?: { side: number; every: number } };
/** Side by side for a picture, an arm around each other. */
const photo: PairPose = {
  a: { at: [-0.23, 0, 0], yaw: 0.12, clip: 'idle', spine: [0, 3, 0], neck: [0, 4, 0], head: [0, 7, 0], smile: 0.85, contacts: [{ hand: 'L', to: 'other', bone: 'Bip01 Spine2', offset: [0.06, 0.0, -0.13], elbow: [0.5, -0.7, -0.7], fingers: [1, 0.1, 0.1], palm: [0, 0, 1], curl: 0.12 }] },
  b: { at: [0.23, 0, 0], yaw: -0.12, clip: 'idle', spine: [0, -3, 0], neck: [0, -4, 0], head: [0, -7, 0], smile: 0.85, contacts: [{ hand: 'R', to: 'other', bone: 'Bip01 Spine1', offset: [-0.08, 0.04, -0.13], elbow: [-0.5, -0.7, -0.7], fingers: [-1, 0.1, 0.1], palm: [0, 0, 1], curl: 0.12 }] },
};
const drawn = { ...(raw as unknown as Partial<Record<PairId, PairPose>>), photo } as Partial<Record<PairId, PairPose>>, awake = (r: RolePose): RolePose => ({ ...r, eyesClosed: 0.2, smile: 0.6 });
/** Cuddling in bed is lying as in sleep, but awake. */
export const POSES: Partial<Record<PairId, PairPose>> = drawn.sleep ? { ...drawn, bed_cuddle: { ...drawn.sleep, a: awake(drawn.sleep.a), b: awake(drawn.sleep.b) } } : drawn;

/** Where each person stands for a pose, given the anchor. x is to the left of the anchor's front. */
export function roleSpot(anchor: { x: number; z: number; yaw: number }, r: Pick<RolePose, 'at' | 'yaw'>): { x: number; z: number; yaw: number } {
  const c = Math.cos(anchor.yaw), s = Math.sin(anchor.yaw);
  return { x: anchor.x + r.at[0] * c + r.at[2] * s, z: anchor.z - r.at[0] * s + r.at[2] * c, yaw: anchor.yaw + r.yaw };
}
