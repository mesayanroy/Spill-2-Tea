import { Choice, Design } from '../content/looks';
import { GuardMsg, ShootMsg } from '../play/games';
import { z } from 'zod';
import type { PetCard } from '../pet/pet';

export const ROOM_NAME = 'home';
export const TICKS_PER_SEC = 15;
export const INTERP_DELAY_MS = 120;
export const RECONNECT_SECONDS = 60;
/** Someone whose line is dead this long is shown asleep. They wake up where they were. */
export const NAP_SECONDS = 20;

/** No I, L, O, U, 0 or 1: easy to read out over the phone. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const CODE_LENGTH = 6;
export const normaliseCode = (s: string): string => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
export const isCode = (s: string): boolean =>
  s.length === CODE_LENGTH && [...s].every((c) => CODE_ALPHABET.includes(c));

export const MOTIONS = ['idle', 'walk', 'hurry', 'run', 'turn_l', 'turn_r'] as const;
export type Motion = (typeof MOTIONS)[number];

const coord = z.number().finite().min(-20).max(70);
export const MoveMsg = z.object({
  x: coord, y: z.number().finite().min(-5).max(6), z: coord,
  /** Body heading and view direction, radians. */
  yaw: z.number().finite(), look: z.number().finite(), pitch: z.number().finite().min(-1.6).max(1.6),
  /** Metres per second along the body heading. Negative walks backwards. */
  motion: z.enum(MOTIONS), speed: z.number().finite().min(-4).max(4),
  /** Sender's clock in milliseconds, for smooth playback on the other side. */
  t: z.number().finite().min(0).max(1e13),
  /** Number of the last `Placed` they have followed. Steps from before it no longer count. */
  n: z.number().int().min(0).max(1e9).default(0),
});
/** The server put someone somewhere. In the city also how high, and which way they look. */
export type Placed = { x: number; z: number; n: number; y?: number; yaw?: number };
export type MoveMsg = z.infer<typeof MoveMsg>;

/** The same for the city, where there is more room. */
const far = z.number().finite().min(-9000).max(9000);
export const RoamMsg = MoveMsg.extend({ x: far, y: z.number().finite().min(-3).max(400), z: far });
export type RoamMsg = z.infer<typeof RoamMsg>;
/** At the wheel of a vehicle of one's own: the same, but faster, and with the wheel turned. */
export const DriveMsg = RoamMsg.extend({ speed: z.number().finite().min(-12).max(45), steer: z.number().finite().min(-1).max(1) });
export type DriveMsg = z.infer<typeof DriveMsg>;
/** A piece of a photograph on its way to the other. It is handed on and not kept. */
export const PhotoMsg = z.object({ id: z.string().min(1).max(40), part: z.number().int().min(0).max(63), of: z.number().int().min(1).max(64), data: z.string().max(24_000), title: z.string().max(80), city: z.string().max(20).default('') });
export type PhotoMsg = z.infer<typeof PhotoMsg>;

/** How the two browsers find each other for a voice chat. The server hands it to the partner unread and keeps nothing. */
export const SignalMsg = z.object({ kind: z.enum(['offer', 'answer', 'ice', 'relay']), data: z.string().max(20_000) });
export type SignalMsg = z.infer<typeof SignalMsg>;
/** The most bytes of speech in one message, when it has to go by way of the server. */
export const SPEECH_MAX = 2400;

export const ChatMsg = z.object({ text: z.string().trim().min(1).max(500) });
export type ChatMsg = z.infer<typeof ChatMsg>;
export type ChatLine = { id: string; from: string; name: string; text: string; at: number };

/** Close code when the same person opens the house somewhere else. */
export const CODE_REPLACED = 4100;

export type PlayerView = {
  name: string; avatar: string; x: number; y: number; z: number; yaw: number; look: number; pitch: number;
  speed: number; motion: string; t: number; online: boolean; /** Not here, but asleep in bed. */ asleep: boolean;
  /** "object/anchor" while sitting, lying or standing at something. */
  seat: string;
  /** Thing in their hands, or empty. */
  carry: string; busy: string;
  /** A `Look`, as text. */
  outfit: string;
  /** Their own part of the world, like "Asia/Kolkata", for the clock on the wall. */
  tz: string;
  /** Has joined the voice chat. It connects once both have. */
  voice: boolean;
  /** The city they are out in, or empty at home. `c…` is where in it. */
  zone: string; cx: number; cy: number; cz: number; cyaw: number;
  /** "unit#seat" while being served or resting somewhere outside, and what they are having. */
  spot: string; having: string;
  /** What they ride in, see `rideOf`. */
  ride: string;
  /** Has been through security. */
  cleared: boolean;
  /** The shift under way, as JSON, see `Shift`. */
  shift: string;
};
/** A gift or a dish somewhere in the house. `place` is an object id, or empty while someone carries it. */
export type ThingKind = 'gift' | 'dish' | 'note' | 'item';
/** `what` is the recipe or the shop item. `spot` is set for things that stand on the floor or hang on a wall. */
export type ThingView = { kind: ThingKind; what: string; place: string; by: string; to: string; dirty: boolean; spot: { x: number; y: number; z: number; yaw: number } | null };
/** The shared moment of two people. Times are the server's clock in milliseconds. */
export type PairView = {
  id: string; action: string; a: string; b: string; object: string; x: number; z: number; yaw: number;
  askedAt: number; startAt: number; stopAt: number;
};
export type CookView = { recipe: string; step: number; stepAt: number; chop: string; stir: string };

const id = z.string().min(1).max(64);
/** Everything a player can want. Intentions only: no message carries an amount of anything. */
export const Wish = {
  use: z.object({ object: id, verb: id }),
  /** Flips a lamp, the television, the washing machine. */
  power: z.object({ object: id, on: z.boolean() }),
  /** The remote control: another station on the television, the speakers or the gramophone. */
  tune: z.object({ set: z.enum(['tv', 'speaker_1', 'gramophone']), station: id }),
  /** Asks the other to come to a place on the map. */
  meet: z.object({ x: coord, z: coord }),
  /** Joins or leaves the voice chat. */
  voice: z.object({ on: z.boolean() }),
  /** A line for the pet, like "go kitchen then sit". */
  pet_say: z.object({ text: z.string().trim().min(1).max(120) }),
  pet_stroke: z.object({}),
  pet_forget: z.object({ rule: id }),
  adopt: z.object({ kind: z.enum(['dog', 'cat']), coat: id, name: z.string().trim().min(1).max(16) }),
  stand: z.object({ x: coord, z: coord }),
  ask: z.object({ action: id, object: id.optional() }),
  answer: z.object({ id, yes: z.boolean() }),
  take: z.object({ thing: id }),
  open: z.object({ thing: id }),
  /** Leaves a few words at an object, for the other to find. */
  note: z.object({ object: id, text: z.string().trim().min(1).max(500) }),
  read: z.object({ thing: id }),
  /** Takes something of one's own from the shelves. */
  fetch: z.object({ owned: id }),
  /** Puts what one carries on the floor or on a wall. */
  set_down: z.object({ x: coord, z: coord, yaw: z.number().finite().min(-10).max(10) }),
  cook: z.object({ recipe: id, together: z.boolean() }),
  wear: Choice,
  /** Has a garment made, for oneself or as a present for the other. */
  design: Design,
  /** Kicks or throws: where one aims and how long one pressed. The server works out the rest. */
  shoot: ShootMsg,
  /** Dives or jumps to stop the other's ball. */
  guard: GuardMsg,
  /** `shop` is the one in the city, and missing at home. */
  buy: z.object({ item: id, key: id, shop: id.optional() }),
  /** Out of the front door into the garden, or straight up to the roof. And back in: from the door, or from wherever one is. */
  go_out: z.object({ roof: z.boolean(), /** Which city lies outside. Without it, the one they were in last. */ city: z.enum(['kolkata', 'haridwar', 'dehradun', 'rishikesh', 'bengaluru', 'hyderabad']).optional(), /** Out by way of the garage. */ garage: z.boolean().optional() }),
  go_in: z.object({ far: z.boolean() }),
  /** Coffee, a meal, a haircut, a film. With `treat` the other is invited to the same. */
  order: z.object({ shop: id, service: id, key: id, treat: z.boolean() }),
  /** Sits or lies down on something outside that is nobody's shop. */
  rest: z.object({ x: far, y: z.number().finite().min(-3).max(400), z: far, yaw: z.number().finite(), pose: z.enum(['sit', 'lie']) }),
  buy_flat: z.object({ flat: id, key: id }),
  /** A flat for some days, paid beforehand. Again, and the days are added. */
  rent_flat: z.object({ flat: id, days: z.union([z.literal(1), z.literal(3), z.literal(7)]), key: id }),
  /** Asks the owner of a flat beside our house whether they would let or sell it to us. */
  ask_owner: z.object({ flat: id }),
  /** Checks in at the landmark one stands before. */
  visit: z.object({}),
  open_account: z.object({}),
  /** Puts some of one's own coins away. How many is the player's wish; whether there are so many, and what comes back, is the server's business. */
  save: z.object({ kind: z.enum(['fixed', 'fund']), plan: id, coins: z.number().int().min(1).max(100_000), key: id }),
  take_out: z.object({ pot: id }),
  /** From the showroom one stands in: waiting outside, or brought to the garage. */
  buy_ride: z.object({ shop: id, model: id, paint: z.number().int().min(0).max(20), away: z.boolean(), key: id }),
  /** Brings a vehicle home into the garage, from wherever it stands. */
  tow: z.object({ ride: id }),
  apply_job: z.object({ job: z.enum(['courier', 'taxi', 'bus', 'guide', 'pilot']), answers: z.array(z.number().int().min(0).max(9)).max(10) }),
  start_shift: z.object({ job: z.enum(['courier', 'taxi', 'bus', 'guide', 'pilot']), /** A pilot says where to. */ to: id.optional() }),
  /** Does what there is to do at the next stop. */
  next_stop: z.object({ answer: z.number().int().min(0).max(9).optional() }),
  end_shift: z.object({}),
  /** What a pilot does, at its moment. */
  pilot_act: z.object({ n: z.number().int().min(0).max(20) }),
  /** The notices have been looked at. */
  seen: z.object({}),
  /** Leaves the room for good. One can come back while the other is still in it. When both have left, it is gone with everything in it. */
  move_out: z.object({}),
  /** Up to a flat of one's own, or down to its street. */
  lift: z.object({ flat: id, up: z.boolean() }),
  /** Calls a cab to the kerb. */
  cab: z.object({ kind: z.enum(['cab', 'auto']), x: far, z: far, name: z.string().trim().min(1).max(60) }),
  hop_in: z.object({ ride: id }),
  /** Gets out where it is now. With `skip`: sets off without waiting longer, or, once on the way, is there at once. */
  hop_off: z.object({ skip: z.boolean() }),
  /** `two`: one for the other as well. */
  ticket: z.object({ to: id, by: z.enum(['flight', 'coach']), two: z.boolean(), key: id }),
  check_in: z.object({}),
  board: z.object({ ticket: id }),
  coins_for: z.object({ size: z.enum(['small', 'medium', 'large']), key: id }),
  postcard: z.object({ text: z.string().trim().min(1).max(300), key: id }),
  /** Asks the other to come to a place in the same city. */
  call_over: z.object({ x: far, z: far, name: z.string().trim().max(60) }),
  wrap: z.object({ owned: id, card: z.string().trim().max(200) }),
  react: z.object({ kind: z.enum(['gift', 'meal']), id, reaction: z.enum(['loved', 'nice', 'not_for_me']) }),
  work_done: z.object({ session: id, answers: z.array(z.array(z.string().max(300)).max(12)).max(6) }),
  cook_step: z.object({ step: z.number().int().min(0).max(20), score: z.number().finite().min(0).max(1) }),
  mood: z.object({ mood: z.enum(['rough', 'fine', 'good']) }),
  admit: z.object({ id, yes: z.boolean() }),
  /** Whether it may rain at home now and then. */
  weather: z.object({ rain: z.boolean() }),
} as const;
export type WishName = keyof typeof Wish;
export type WishOf<K extends WishName> = z.infer<(typeof Wish)[K]>;
export const MOODS = { rough: 25, fine: 60, good: 85 } as const;

/** What the pet answered to `text`. */
export type PetSays = { text: string; say: string; by: string; ok: boolean };
export type PetNews = PetCard | null;
export type Meet = { x: number; z: number; from: string; /** In the city: the name of the place. */ name?: string; zone?: string };
export type Doorstep = { code: string | null; asking: { id: string; name: string; avatar: string } | null };
export type Asked = { id: string; action: string; text: string; until: number };
export type WorkResult = { pay: number; quality: number; notes: { title: string; score: number; why: string }[] };
export type NoteRead = { from: string; mine: boolean; text: string; at: number };
export type Unwrapped = { gift: string; from: string; item: string; card: string };

export const WALK_SPEED = 1.35;
/** There is no run clip in the avatar set, and a walk played faster than this looks silly. */
export const HURRY_SPEED = 2.1;
/** A run has a pose of its own, see `Body`. */
export const SPRINT_SPEED = 3.4;
/** How high a jump goes, in metres, and how long it takes, in seconds. */
export const JUMP = { height: 0.42, seconds: 0.6 } as const;
