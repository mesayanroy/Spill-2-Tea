import { describe, expect, it } from 'vitest';
import { GAMES, GOAL, RIM, SCORES, SPOT, TOLERANCE, isFree, kick, places, sweet, toss, type GameId } from '../src/index';

const steps = (f: (t: number) => { x: number; y: number; z: number }) => Array.from({ length: 400 }, (_, i) => f(i / 60));
describe('a penalty', () => {
  it('goes where it is aimed, and over the bar with too much power', () => {
    expect(kick({ a: 1.1, b: 0.5, power: 0.5 }, null).result).toBe('goal');
    expect(kick({ a: 2.9, b: 1.4, power: 0.7 }, null).result).toBe('goal');
    expect(kick({ a: 2, b: 1.2, power: 1 }, null).result).toBe('over');
    expect(kick({ a: 3.9, b: 0.5, power: 0.4 }, null).result).toBe('wide');
    expect(kick({ a: GOAL.z1, b: 0.5, power: 0.4 }, null).result).toBe('post');
  });
  it('is saved by the right dive in time, not by the wrong or a late one', () => {
    const m = { a: 1.1, b: 0.6, power: 0.5 };
    expect(kick(m, { to: 'left', at: 0.1 }).result).toBe('saved');
    expect(kick(m, { to: 'right', at: 0.1 }).result).toBe('goal');
    expect(kick(m, { to: 'left', at: 0.55 }).result).toBe('goal');
    expect(kick(m, { to: '', at: 0 }).result).toBe('goal');
    expect(kick({ ...m, a: 2.1 }, { to: '', at: 0 }).result, 'straight at them').toBe('saved');
  });
});
describe('a throw', () => {
  it('goes in with the right power from everywhere, and misses without', () => {
    for (const game of ['one_on_one', 'free_throws', 'three_points'] as const) for (let n = 0; n < 5; n++) {
      const from = places(game, n).shooter, p = sweet(from);
      expect(p).toBeGreaterThan(0.3); expect(p).toBeLessThan(0.8);
      expect(toss(from, { a: 0, b: 0, power: p }, null).result).toBe('swish');
      for (const d of [-TOLERANCE, TOLERANCE]) expect(SCORES.has(toss(from, { a: 0, b: 0, power: p + d }, null).result), `${game} ${n} ${d}`).toBe(true);
      expect(toss(from, { a: 0, b: 0, power: p - 0.15 }, null).result).toBe('short');
      expect(toss(from, { a: 0, b: 0, power: 1 }, null).result).toBe('long');
      expect(toss(from, { a: 0.15, b: 0, power: p }, null).result).toBe('wide');
    }
  });
  it('is blocked only by a jump at the right moment', () => {
    const from = places('one_on_one', 0).shooter, m = { a: 0, b: 0, power: sweet(from) };
    expect(toss(from, m, { to: 'up', at: 0 }).result).toBe('blocked');
    expect(toss(from, m, { to: 'up', at: -0.6 }).result).toBe('swish');
    expect(toss(from, m, { to: 'up', at: 0.5 }).result).toBe('swish');
  });
});
it('keeps every ball in the room, moving without jumps', () => {
  const flights = [0.1, 0.45, 0.62, 0.8, 1].flatMap((power) => [-0.3, 0, 0.02, 0.3].flatMap((a) => [toss({ x: 32, z: 2 }, { a, b: 0, power }, null), toss({ x: 32, z: 2 }, { a, b: 0, power }, { to: 'up', at: 0 }), kick({ a: SPOT.z + a * 4, b: 0.6 + a, power }, null), kick({ a: SPOT.z + a * 4, b: 0.6, power }, { to: 'left', at: 0 })]));
  for (const f of flights) {
    const p = steps(f.at);
    for (const [i, q] of p.entries()) {
      expect(q.x > 20 && q.x < 36.75 && q.y > 0.09 && q.y < 3 && q.z > 0 && q.z < 4).toBe(true);
      if (i) expect(Math.hypot(q.x - p[i - 1]!.x, q.y - p[i - 1]!.y, q.z - p[i - 1]!.z), `${f.result} at ${i / 60}`).toBeLessThan(0.36);
    }
  }
  expect(RIM.y).toBeLessThan(3);
});
it('has room to stand for everyone', () => {
  for (const g of Object.keys(GAMES) as GameId[]) for (let n = 0; n < 5; n++) { const { shooter, other } = places(g, n); expect(isFree(shooter), `${g} ${n}`).toBe(true); if (g !== 'penalties') expect(isFree(other), `${g} ${n}`).toBe(true); expect(Math.hypot(shooter.x - other.x, shooter.z - other.z)).toBeGreaterThan(0.6); }
});
