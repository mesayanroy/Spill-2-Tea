import { describe, expect, it } from 'vitest';
import { CARE, TRUST_PER_DAY, trustFor, BOND_START, COINS_START, DAILY_COST, bondGain, daysBetween, heartsFor, houseDay, levelFor, neglectBond, neglectCoins, neglectHearts, pairCoins, pay, promotion, reactionEffect, withinDay } from '../src/life/economy';
import { NEEDS_START, SIDE_BY_SIDE, TRAINS, change, health, liveThrough, walkFactor, type NeedsChange } from '../src/life/health';
import { DOINGS } from '../src/objects/doings';

/** The batch model of SPEC section 11: actions, neglect, work, costs, one step per day. */
function live(days: number, active: (day: number) => boolean) {
  let bond = BOND_START, coins = COINS_START, hearts = 0, care = 0;
  for (let day = 1; day <= days; day++) {
    if (active(day)) {
      let today = 0;
      for (const base of [2.5, 1, 1.5, 2, 1, 0.5]) {
        const g = withinDay(bondGain({ base, together: true, repeats: 0, receiverMood: 75, bond }), today);
        bond += g; today += g; hearts += heartsFor(base); coins += pairCoins(base);
      }
      care = day * 24;
    }
    const [from, to] = [(day - 1) * 24, day * 24];
    bond = neglectBond(bond, care, from, to); hearts = neglectHearts(hearts, care, from, to); coins = neglectCoins(coins, care, from, to);
    if (active(day)) coins += 2 * pay({ quality: 1, bond });
    coins = Math.max(0, coins - DAILY_COST);
  }
  return [bond.toFixed(1), String(Math.round(coins)), String(Math.round(hearts))].join(' / ');
}

describe('economy, against the table in the spec', () => {
  const cases: [string, (d: number) => boolean, string[]][] = [
    ['plays every day', () => true, ['58.0 / 1591 / 595', '84.7 / 3194 / 1190', '99.3 / 7418 / 2550']],
    ['plays every second day', (d) => d % 2 === 1, ['46.0 / 820 / 340', '58.0 / 1171 / 595', '87.3 / 2545 / 1275']],
    ['stops after day 7', (d) => d <= 7, ['58.0 / 1591 / 595', '22.0 / 719 / 475', '10.0 / 0 / 155']],
  ];
  it.each(cases)('%s', (_n, active, want) => { expect([7, 14, 30].map((d) => live(d, active))).toEqual(want); });

  it('pays better in a happy home', () => {
    expect([5, 30, 80].map((bond) => pay({ quality: 1, bond }))).toEqual([64, 84, 124]);
    expect([9, 10, 30, 75].map(promotion)).toEqual([1, 1.1, 1.2, 1.3]);
    expect(pay({ quality: 99, bond: 30 })).toBe(pay({ quality: 1.5, bond: 30 }));
  });
  it('repeating one button fades, and being apart counts half', () => {
    const g = (repeats: number, together = true) => bondGain({ base: 1, together, repeats, receiverMood: 50, bond: 0 });
    expect(g(0)).toBeCloseTo(1); expect(g(2)).toBeCloseTo(0.36); expect(g(0, false)).toBeCloseTo(0.5);
  });
  it('never raises a low bond through neglect, nor drops below the floor', () => {
    expect(neglectBond(6, 0, 0, 1000)).toBe(6); expect(neglectBond(30, 0, 0, 10_000)).toBe(10);
    expect(neglectBond(30, 0, 0, 24)).toBe(30);
  });
  it('reactions', () => {
    expect(reactionEffect('loved', 2)).toEqual({ bond: 0.5, hearts: 0 }); expect(reactionEffect('nice', 2)).toEqual({ bond: 0, hearts: 0 });
    expect(reactionEffect('not_for_me', 2)).toEqual({ bond: -2, hearts: -10 });
  });
  it('levels', () => { expect([0, 499, 500, 12_000].map(levelFor)).toEqual([0, 0, 1, 5]); });
  it('the house day turns at four in the morning, also across a clock change', () => {
    const tz = 'Europe/Berlin', at = (s: string) => Date.parse(s);
    expect(houseDay(at('2026-12-24T02:59:00Z'), tz)).toBe('2026-12-23'); expect(houseDay(at('2026-12-24T03:01:00Z'), tz)).toBe('2026-12-24');
    expect(daysBetween(at('2026-03-28T12:00:00Z'), at('2026-03-30T12:00:00Z'), tz)).toBe(2);
    expect(daysBetween(at('2026-12-24T03:01:00Z'), at('2026-12-24T20:00:00Z'), tz)).toBe(0);
  });
});

describe('health', () => {
  it('falls slowly while online and pulls mood along', () => {
    const n = liveThrough(NEEDS_START, 1, 80);
    expect(n.energy).toBe(70); expect(n.food).toBe(60); expect(n.hygiene).toBe(77);
    expect(health({ energy: 100, food: 100, hygiene: 100, fitness: 100, mood: 0 })).toBe(100);
    expect(liveThrough(NEEDS_START, 0.5, 80).mood).toBeCloseTo(75, 0);
  });
  it('training always leaves a person healthier, however tired or fit they are, alone or together', () => {
    for (const d of Object.values(DOINGS)) {
      const by: NeedsChange = d.needs; if ((by.fitness ?? 0) < TRAINS) continue;
      for (const n of [NEEDS_START, { ...NEEDS_START, fitness: 96 }, { energy: 12, food: 20, hygiene: 9, fitness: 0, mood: 30 }]) {
        const alone = health(change(n, by)) - health(n), two = health(change(n, { ...by, fitness: by.fitness! * SIDE_BY_SIDE })) - health(n);
        expect(alone, d.label).toBeGreaterThan(0.4); expect(two, d.label).toBeGreaterThanOrEqual(alone);
      }
      const full = { ...NEEDS_START, fitness: 100 }; expect(health(change(full, by)), d.label).toBeGreaterThanOrEqual(health(full));
    }
    expect(change(NEEDS_START, { energy: -15 }).energy, 'only training is eased').toBe(65);
  });
  it('trust comes in whole points, most for cooking together, and has a daily limit', () => {
    expect([trustFor(CARE.cook.base), trustFor(CARE.eat.base), trustFor(CARE.sport.base), trustFor(CARE.kiss.base), trustFor(CARE.train.base)]).toEqual([3, 2, 2, 1, 1]);
    expect(trustFor(2.5, TRUST_PER_DAY - 1)).toBe(1); expect(trustFor(2.5, TRUST_PER_DAY)).toBe(0);
  });
  it('two short stretches equal one long one, roughly', () => {
    const a = liveThrough(liveThrough(NEEDS_START, 0.5, 50), 0.5, 50), b = liveThrough(NEEDS_START, 1, 50);
    expect(a.energy).toBeCloseTo(b.energy); expect(Math.abs(a.mood - b.mood)).toBeLessThan(1);
  });
  it('tired legs are only a little slower', () => { expect(walkFactor(100)).toBe(1); expect(walkFactor(0)).toBe(0.85); });
});
