/** Saving coins. All terms are here, so that the screen can say every one of them before anybody puts a coin away. */

export type FixedId = 'day' | 'three' | 'week';
/** Coins put away for a while. Taken out early they come back whole, only without the extra. */
export const FIXED: readonly { id: FixedId; name: string; days: number; extra: number }[] = [
  { id: 'day', name: 'One day', days: 1, extra: 0.02 }, { id: 'three', name: 'Three days', days: 3, extra: 0.08 }, { id: 'week', name: 'Seven days', days: 7, extra: 0.2 },
];
export type FundId = 'steady' | 'balanced' | 'growth';
/** Pots whose worth moves by the hour, up and down. `drift` and `swing` are parts of the price for each hour. */
export const FUNDS: readonly { id: FundId; name: string; line: string; drift: number; swing: number }[] = [
  { id: 'steady', name: 'Steady Kettle Fund', line: 'Small steps. It seldom falls by much', drift: 0.0002, swing: 0.0012 },
  { id: 'balanced', name: 'Two Cups Fund', line: 'Some good days, some bad ones', drift: 0.00035, swing: 0.0045 },
  { id: 'growth', name: 'Monsoon Growth Fund', line: 'Big waves. It can lose a good part of its worth', drift: 0.0005, swing: 0.011 },
];
/** The least one can put away at a time, and the most one can have put away in all. */
export const SAVE = { least: 10, most: 5000, pots: 12 } as const;
export const fixedOf = (id: string) => FIXED.find((f) => f.id === id);
export const fundOf = (id: string) => FUNDS.find((f) => f.id === id);
/** What a fixed deposit pays when it is taken out now. */
export const fixedWorth = (amount: number, plan: FixedId, at: number, now: number): number => { const f = fixedOf(plan)!; return now >= at + f.days * 86_400_000 ? amount + Math.round(amount * f.extra) : amount; };
/** One hour of a fund. `roll` is an even number from 0 to 1 that only the server knows beforehand. It is drawn back a little when it has run far from where it should be. */
export function nextPrice(price: number, fund: FundId, hour: number, roll: number): number { const f = fundOf(fund)!, trend = 100 * Math.exp(Math.min(hour, 4000) * f.drift); return Math.max(20, price * (1 + f.drift + f.swing * (roll * 2 - 1) * 1.6 + 0.004 * Math.log(trend / price))); }

export type Pot = { id: string; kind: 'fixed' | 'fund'; plan: string; amount: number; /** What it would pay right now. */ worth: number; at: number; /** When a fixed deposit has earned its extra. */ due: number | null };
export type BankView = { account: boolean; pots: Pot[]; funds: { id: FundId; price: number; /** The last week, one price for every four hours. */ past: number[] }[] };
