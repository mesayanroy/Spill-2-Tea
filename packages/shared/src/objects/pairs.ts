import type { CareId } from '../life/economy';
import { GAMES, type GameId } from '../play/games';
import { DOINGS, type DoingId, type SharedDoing } from './doings';
import type { PairId } from './types';

export type PairAction = {
  id: PairId; label: string;
  /** What the other person reads, with the asker's name. */
  ask: string;
  /** What it counts as. Nothing is earned before `minSec` has passed. */
  care: CareId | null;
  where: 'stand' | 'sofa' | 'bed' | 'table' | 'stove' | 'tea' | 'spots' | 'game';
  minSec: number;
  /** Ends by itself after this long. 0 means it goes on until someone stops. */
  maxSec: number;
  /** Not in the menu on its own: started from an object or from something being carried. */
  hidden?: boolean;
  needsLowMood?: boolean;
  /** The asker takes the second role: the one who leans, or lies down. */
  askerIsB?: boolean;
};
const p = (id: PairId, label: string, ask: string, care: CareId | null, where: PairAction['where'], minSec: number, maxSec: number, more: Partial<PairAction> = {}): PairAction =>
  ({ id, label, ask, care, where, minSec, maxSec, ...more });

/** Every doing with a version for two becomes a shared moment at the two places of its object. */
const shared = Object.fromEntries((Object.keys(DOINGS) as DoingId[]).flatMap((id) => {
  const d = DOINGS[id];
  return 'together' in d ? [[id, p(id as SharedDoing, d.together.label, d.together.ask, d.together.care, 'spots', Math.min(8, d.seconds), d.seconds, { hidden: true })]] : [];
})) as Record<SharedDoing, PairAction>;

export const PAIRS: Record<PairId, PairAction> = {
  ...shared,
  hug: p('hug', 'Hug', '{name} would like a hug', 'hug', 'stand', 2.5, 6),
  long_hug: p('long_hug', 'Long hug', '{name} would like to hold you for a while', 'hug', 'stand', 5, 0),
  comfort: p('comfort', 'Comfort', '{name} is here for you', 'comfort', 'stand', 4, 0, { needsLowMood: true }),
  kiss_cheek: p('kiss_cheek', 'Kiss on the cheek', '{name} would like to kiss your cheek', 'kiss', 'stand', 1.5, 3.5),
  kiss_forehead: p('kiss_forehead', 'Kiss on the forehead', '{name} would like to kiss your forehead', 'kiss', 'stand', 1.5, 3.5),
  kiss: p('kiss', 'Kiss', '{name} would like a kiss', 'kiss', 'stand', 1.5, 4.5),
  hold_hands: p('hold_hands', 'Hold hands', '{name} would like to hold your hand', 'hold_hands', 'stand', 5, 0),
  slow_dance: p('slow_dance', 'Slow dance', '{name} asks you to dance', 'dance', 'stand', 10, 0),
  dance: p('dance', 'Dance around', '{name} wants to dance around with you', 'dance', 'stand', 8, 0),
  high_five: p('high_five', 'High five', '{name} holds up a hand', 'high_five', 'stand', 0.8, 1.8),
  cuddle: p('cuddle', 'Cuddle', '{name} would like to cuddle on the sofa', 'cuddle', 'sofa', 6, 0, { hidden: true }),
  head_on_shoulder: p('head_on_shoulder', 'Rest on a shoulder', '{name} would like to lean on you', 'cuddle', 'sofa', 6, 0, { hidden: true, askerIsB: true }),
  lap_rest: p('lap_rest', 'Lie with head in lap', '{name} would like to rest in your lap', 'cuddle', 'sofa', 6, 0, { hidden: true, askerIsB: true }),
  bed_cuddle: p('bed_cuddle', 'Cuddle in bed', '{name} made room under the blanket', 'cuddle', 'bed', 6, 0, { hidden: true }),
  sleep: p('sleep', 'Sleep cuddled up', '{name} asks if you are coming to bed', 'sleep', 'bed', 8, 0, { hidden: true }),
  sleep_back: p('sleep_back', 'Sleep back to back', '{name} asks if you are coming to bed', 'sleep', 'bed', 8, 0, { hidden: true }),
  tea: p('tea', 'Tea together', '{name} is making tea for two', 'tea', 'tea', 8, 14, { hidden: true }),
  cook: p('cook', 'Cook together', '{name} would like to cook with you', null, 'stove', 0, 0, { hidden: true }),
  eat: p('eat', 'Eat together', '{name} asks you to the table', null, 'table', 8, 14, { hidden: true }),
  ...(Object.fromEntries((Object.keys(GAMES) as GameId[]).map((id) => [id, p(id, GAMES[id].alone ? `${GAMES[id].name} together` : GAMES[id].name, GAMES[id].ask, 'sport', 'game', 0, 0, { hidden: true })])) as Record<GameId, PairAction>),
  photo: p('photo', 'Photo together', '{name} would like a picture of you two', null, 'stand', 0, 45, { hidden: true }),
  give: p('give', 'Give the gift', '{name} has something for you', null, 'stand', 1.5, 2.5, { hidden: true }),
};
export const isPair = (id: string): id is PairId => Object.hasOwn(PAIRS, id);
/** How close two people must be to ask. Sofa, bed and the rest only need the same room. */
export const ASK_RANGE = 3.5, ASK_SECONDS = 20, LOW_MOOD = 40;
export const ENTER_SEC = 0.7, EXIT_SEC = 0.6;
