import { describe, expect, it } from 'vitest';
import { HOUR_OF, clockIn, clockText, hourIn, rainsAt, skyAt, todAt, type Tod } from '../src';

const HOUR = 3600_000, at = Date.parse('2026-12-25T12:30:00Z');

describe('the house clock', () => {
  it('shows the right time in each part of the world, half hours included', () => {
    expect(clockText(at, 'Asia/Kolkata')).toBe('18:00');
    expect(clockText(at, 'America/New_York')).toBe('07:30');
    expect(clockIn(Date.parse('2026-12-25T00:05:00Z'), 'UTC')).toEqual({ h: 0, m: 5 });
    expect(hourIn(at + 30_000, 'Asia/Kolkata')).toBeCloseTo(18 + 0.5 / 60, 5);
  });
  it('falls back to UTC for a place it does not know', () => { expect(clockText(at, 'Mars/Olympus')).toBe('12:30'); });
  it('has four times of day, in order', () => {
    for (const [tod, h] of Object.entries(HOUR_OF)) expect(todAt(h)).toBe(tod as Tod);
    const seen: Tod[] = []; for (let h = 0; h < 24; h += 0.1) if (seen.at(-1) !== todAt(h)) seen.push(todAt(h));
    expect(seen).toEqual(['night', 'dawn', 'day', 'golden', 'night']);
  });
  it('glides: the light never jumps, all day and over midnight', () => {
    let was = skyAt(23.99);
    for (let h = 0; h < 24; h += 0.01) {
      const s = skyAt(h);
      expect(Math.hypot(...s.dir)).toBeCloseTo(1, 6); expect(s.dir[1]).toBeGreaterThan(0.1); expect(s.k).toBeGreaterThanOrEqual(0); expect(s.k).toBeLessThanOrEqual(1);
      // Sun and moon change places in the middle of dusk and dawn, while the light is out.
      if (s.from !== 'night' || s.to !== 'night') { if (![s.from, s.to].includes('night')) expect(Math.hypot(...s.dir.map((v, i) => v - was.dir[i]!))).toBeLessThan(0.03); }
      was = s;
    }
    expect(skyAt(24)).toEqual(skyAt(0)); expect(skyAt(-1)).toEqual(skyAt(23));
  });
});

describe('the weather', () => {
  it('is the same for both, and different from home to home', () => {
    const days = Array.from({ length: 2000 }, (_, i) => at + i * 0.5 * HOUR), one = days.map((t) => rainsAt('one', t)), two = days.map((t) => rainsAt('two', t));
    expect(days.map((t) => rainsAt('one', t))).toEqual(one); expect(two).not.toEqual(one);
  });
  it('rains now and then: some of the time, for 40 to 110 minutes', () => {
    let wet = 0, spell = 0; const spells: number[] = [];
    for (let m = 0; m < 60 * 24 * 120; m++) { if (rainsAt('home', at + m * 60_000)) { wet++; spell++; } else if (spell) { spells.push(spell); spell = 0; } }
    const share = wet / (60 * 24 * 120);
    expect(share).toBeGreaterThan(0.05); expect(share).toBeLessThan(0.18);
    expect(Math.min(...spells)).toBeGreaterThanOrEqual(39); expect(Math.max(...spells)).toBeLessThanOrEqual(111);
  });
});
