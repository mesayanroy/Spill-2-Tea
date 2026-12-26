import type { RoomId } from '../house/plan';
import type { GameId } from '../play/games';
import type { DoingId, SharedDoing } from './doings';

export type Vec3 = readonly [x: number, y: number, z: number];
/** Shapes the client knows how to build. New objects reuse them with other sizes and colours. */
export type ModelKind = 'sofa' | 'bed' | 'table' | 'chair' | 'desk' | 'counter' | 'stove' | 'sink' | 'fridge' | 'tea_counter' | 'terminal' | 'nightstand' | 'rug' | 'lamp' | 'tv' | 'shelf'
  | 'tub' | 'shower' | 'basin' | 'toilet' | 'washer' | 'ironing_board' | 'basket' | 'wardrobe' | 'dresser' | 'mirror' | 'armchair' | 'bench' | 'mandir' | 'whiteboard'
  | 'shoe_rack' | 'plant' | 'planter' | 'piano' | 'easel' | 'mats' | 'pet_house' | 'bowls' | 'swing' | 'telescope' | 'toaster' | 'rack' | 'picture' | 'fold_table' | 'switch' | 'curtain'
  | 'treadmill' | 'dumbbells' | 'squat_rack' | 'bench_press' | 'leg_press' | 'chest_press' | 'cable' | 'dishwasher' | 'table_set' | 'candles' | 'party_lights'
  | 'turf' | 'court' | 'goal' | 'hoop' | 'scoreboard' | 'film_screen' | 'projector'
  | 'clock' | 'hooks' | 'towel_rail' | 'utensils' | 'cabinet' | 'drying_rack' | 'speaker' | 'safe' | 'cushion' | 'small_fridge' | 'tripod'
  | 'platform' | 'barbell' | 'plate_tree' | 'kettlebells' | 'bikes' | 'rower' | 'punch_bag' | 'gym_balls' | 'water_cooler' | 'lockers' | 'poster'
  | 'barre' | 'garland' | 'gramophone' | 'boxes' | 'crates' | 'ladder' | 'suitcases' | 'bicycle' | 'brooms' | 'umbrellas' | 'wall_shelf' | 'stool' | 'guitar' | 'remote';
export type ModelRef = { kind: ModelKind; size: Vec3; colour?: string; wood?: 'oak' | 'walnut' };

/**
 * A place for a body. For seats and beds the position is the point under the hips, on top of the cushion.
 * For standing it is the floor between the feet. Local to the object; the object's front faces +z.
 */
export type Anchor = { id: string; at: Vec3; yaw: number; pose: 'sit' | 'lie' | 'stand';
  /** Within the object itself, like a shower. Not a place to walk to. */
  inside?: boolean };

export type VerbId = 'sit' | 'lie' | 'work' | 'shop' | 'cook' | 'tea' | 'wash' | 'eat' | 'put_down' | 'take' | 'open_gift' | 'cuddle' | 'sleep' | 'wrap' | 'note' | 'store' | 'stock' | 'load' | 'dress' | GameId;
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
  doings?: readonly DoingId[];
  /** Can be on or off. The home remembers. */
  power?: { on: string; off: string; start: boolean };
  /** Height of a top that dishes and gifts can stand on. */
  surface?: number;
  /** Where a note is stuck, on things without a top. */
  pin?: Vec3;
};

export type PairId = 'hug' | 'long_hug' | 'comfort' | 'kiss_cheek' | 'kiss_forehead' | 'kiss' | 'hold_hands' | 'slow_dance' | 'dance' | 'high_five' | 'cuddle' | 'head_on_shoulder' | 'lap_rest' | 'bed_cuddle' | 'sleep' | 'sleep_back' | 'tea' | 'cook' | 'eat' | 'give' | 'photo' | GameId | SharedDoing;
