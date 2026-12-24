import type { RoomId } from '../house/plan';

export type Vec3 = readonly [x: number, y: number, z: number];
/** Shapes the client knows how to build. New objects reuse them with other sizes and colours. */
export type ModelKind = 'sofa' | 'bed' | 'table' | 'chair' | 'desk' | 'counter' | 'stove' | 'sink' | 'fridge' | 'tea_counter' | 'terminal' | 'nightstand' | 'rug' | 'lamp' | 'tv' | 'shelf';
export type ModelRef = { kind: ModelKind; size: Vec3; colour?: string; wood?: 'oak' | 'walnut' };

/**
 * A place for a body. For seats and beds the position is the point under the hips, on top of the cushion.
 * For standing it is the floor between the feet. Local to the object; the object's front faces +z.
 */
export type Anchor = { id: string; at: Vec3; yaw: number; pose: 'sit' | 'lie' | 'stand' };

export type VerbId = 'sit' | 'lie' | 'work' | 'shop' | 'cook' | 'tea' | 'wash' | 'eat' | 'put_down' | 'take' | 'open_gift' | 'cuddle' | 'sleep' | 'wrap';
export type Verb = {
  id: VerbId; label: string; mode: 'solo' | 'pair' | 'either';
  /** The pair action this starts, for paired verbs. */
  pair?: PairId;
};

export type HouseObject = {
  id: string; name: string; room: RoomId; model: ModelRef;
  /** Centre of the footprint, on the floor. */
  at: Vec3; yaw: number;
  /** Nothing to bump into, for rugs and wall-mounted things. */
  soft?: boolean;
  anchors: readonly Anchor[];
  verbs: readonly VerbId[];
  /** Height of a top that dishes and gifts can stand on. */
  surface?: number;
};

export type PairId = 'hug' | 'long_hug' | 'comfort' | 'kiss_cheek' | 'kiss_forehead' | 'kiss' | 'hold_hands' | 'slow_dance' | 'dance' | 'high_five' | 'cuddle' | 'head_on_shoulder' | 'lap_rest' | 'sleep' | 'sleep_back' | 'tea' | 'cook' | 'eat' | 'give';
