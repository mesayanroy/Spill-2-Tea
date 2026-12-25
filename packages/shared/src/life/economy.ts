/** Love, hearts and coins (SPEC section 11). Pure rules. Only the server runs them for real. */

export const BOND_START = 30, COINS_START = 300;
export const BOND_PER_DAY = 4, PAIR_COINS_PER_DAY = 120, PAID_SESSIONS_PER_DAY = 3, DAILY_COST = 60;
export const NEGLECT_AFTER_H = 24, COIN_NEGLECT_AFTER_H = 72, NEGLECT_FLOOR = 10;
export const DISLIKE = { bond: -2, hearts: -10 } as const;

/** A full refill of the shelves, and how many meals it is good for. Cheaper than buying for each meal. */
export const PANTRY = { price: 60, meals: 5, most: 15 } as const;

export type Care = { base: number; label: string; paired?: boolean };
/** Everything that counts as caring, with its base value. */
export const CARE = {
  high_five: { base: 0.5, label: 'High five', paired: true },
  kiss: { base: 0.5, label: 'Kiss', paired: true },
  tea: { base: 0.5, label: 'Tea together', paired: true },
  hug: { base: 1, label: 'Hug', paired: true },
  hold_hands: { base: 1, label: 'Held hands', paired: true },
  chore: { base: 1, label: 'A chore for your partner' },
  note: { base: 1, label: 'Left a note' },
  brush: { base: 1, label: 'Brushed teeth together', paired: true },
  bath: { base: 1, label: 'Shared a bath', paired: true },
  fold: { base: 1, label: 'Folded laundry together', paired: true },
  quiet: { base: 1, label: 'Quiet time together', paired: true },
  watch: { base: 1.5, label: 'Watched together', paired: true },
  pet: { base: 1.5, label: 'Looked after the pet together', paired: true },
  sport: { base: 1.5, label: 'Moved together', paired: true },
  /** Alone. It is good for the one who does it, so it does not stand in for caring about the other. */
  train: { base: 0.3, label: 'Trained' },
  eat: { base: 1.5, label: 'Ate together', paired: true },
  dance: { base: 1.5, label: 'Danced', paired: true },
  gift: { base: 1.5, label: 'Gave a gift' },
  cuddle: { base: 2, label: 'Cuddled', paired: true },
  comfort: { base: 2, label: 'Comforted', paired: true },
  sleep: { base: 2, label: 'Slept side by side', paired: true },
  cook: { base: 2.5, label: 'Cooked together', paired: true },
} as const satisfies Record<string, Care>;
export type CareId = keyof typeof CARE;
export const isCare = (id: string): id is CareId => Object.hasOwn(CARE, id);

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function bondGain(a: { base: number; together: boolean; repeats: number; receiverMood: number; bond: number }): number {
  const presence = a.together ? 1 : 0.5, variety = 0.6 ** a.repeats;
  const mood = 0.7 + 0.6 * (clamp(a.receiverMood, 0, 100) / 100), room = 1 - (a.bond / 100) ** 2;
  return a.base * presence * variety * mood * room;
}
/** What is left of a gain after the daily limit. */
export const withinDay = (gain: number, gainedToday: number, limit = BOND_PER_DAY): number => clamp(gain, 0, Math.max(0, limit - gainedToday));

export const heartsFor = (base: number): number => Math.round(10 * base);
/** Trust grows in whole points with everything two people do, and never falls. Cooking together brings the most. */
export const TRUST_PER_DAY = 30;
export const trustFor = (base: number, today = 0): number => clamp(Math.max(1, Math.round(base)), 0, Math.max(0, TRUST_PER_DAY - today));
export const pairCoins = (base: number): number => Math.round(6 * base);

export type Reaction = 'loved' | 'nice' | 'not_for_me';
/** What a reaction changes on top of the gain already given. A missing answer is the same as "nice". */
export function reactionEffect(r: Reaction, gain: number): { bond: number; hearts: number } {
  if (r === 'loved') return { bond: gain * 0.25, hearts: 0 };
  return r === 'nice' ? { bond: 0, hearts: 0 } : { bond: DISLIKE.bond, hearts: DISLIKE.hearts };
}

export const promotion = (sessions: number): number => 1 + 0.1 * [10, 30, 75].filter((n) => sessions >= n).length;
export function pay(a: { quality: number; bond: number; promotion?: number; teamwork?: boolean }): number {
  return Math.round(100 * clamp(a.quality, 0.5, 1.5) * (a.promotion ?? 1) * (a.teamwork ? 1.1 : 1) * (0.6 + 0.8 * a.bond / 100));
}

/** Hours of neglect between two moments, given the last caring act. All in hours on one clock. */
const neglected = (care: number, from: number, to: number, after: number) => Math.max(0, to - Math.max(from, care + after));

/** The home's shared bond is hurt by whichever partner has been away longest, never twice over. */
export function neglectBond(bond: number, oldestCare: number, from: number, to: number): number {
  const fallen = bond - 6 * (neglected(oldestCare, from, to, NEGLECT_AFTER_H) / 24);
  return Math.min(bond, Math.max(NEGLECT_FLOOR, fallen));
}
export const neglectHearts = (hearts: number, care: number, from: number, to: number): number =>
  Math.max(0, hearts - 20 * (neglected(care, from, to, NEGLECT_AFTER_H) / 24));
export const neglectCoins = (coins: number, care: number, from: number, to: number): number =>
  coins * 0.9 ** (neglected(care, from, to, COIN_NEGLECT_AFTER_H) / 24);

export const LEVELS = [
  { name: 'New Keys', hearts: 0 }, { name: 'Settling In', hearts: 500 }, { name: 'Inside Jokes', hearts: 1500 },
  { name: 'Home', hearts: 3500 }, { name: 'Roots', hearts: 7000 }, { name: 'Forever Tea', hearts: 12000 },
] as const;
export const levelFor = (combined: number): number => LEVELS.filter((l) => combined >= l.hearts).length - 1;

/** The house day turns over at four in the morning, in the home's own time zone. */
export function houseDay(at: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at - 4 * 3600_000);
}
/** Number of house days that have passed between two moments. */
export function daysBetween(from: number, to: number, timeZone: string): number {
  return Math.max(0, Math.round((Date.parse(houseDay(to, timeZone)) - Date.parse(houseDay(from, timeZone))) / 86_400_000));
}
export const isTimeZone = (tz: string): boolean => { try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; } };
