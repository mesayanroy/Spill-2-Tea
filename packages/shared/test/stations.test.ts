import { describe, expect, it } from 'vitest';
import { PLAYING, RADIO, SETS, SET_IDS, TV, barOf, barSeconds, objectById, setOf, stationOf } from '../src';

describe('stations', () => {
  it('has names of their own, a picture for every one on television, and things in the house to play them', () => {
    for (const list of [TV, RADIO]) { expect(new Set(list.map((s) => s.id)).size).toBe(list.length); expect(new Set(list.map((s) => s.name)).size).toBe(list.length); expect(list.length).toBeLessThan(10); } // one digit chooses
    expect(TV.every((s) => s.picture)).toBe(true);
    for (const id of SET_IDS) { expect(objectById(id)?.power, id).toBeTruthy(); for (const o of SETS[id].with) expect(objectById(o)?.room, o).toBe(objectById(id)!.room); }
    expect([setOf('remote'), setOf('film_screen'), setOf('speaker_2'), setOf('sink')]).toEqual(['tv', 'tv', 'speaker_1', null]);
    expect(stationOf('tv', 'nothing like it').id).toBe(TV[0]!.id);
  });
  it('plays every bar the same for whoever works it out, in time, in reach of the ear and not too thick', () => {
    for (const s of [...TV, ...RADIO].map((x) => x.score).concat(PLAYING)) {
      let notes = 0;
      for (let bar = 29_000_000; bar < 29_000_064; bar++) {
        const now = barOf(s, bar);
        expect(barOf(s, bar)).toEqual(now);
        for (const n of now) { expect(n.at).toBeGreaterThanOrEqual(0); expect(n.at).toBeLessThan(barSeconds(s)); if (n.note) { expect(n.note).toBeGreaterThan(30); expect(n.note).toBeLessThan(96); } expect(n.level).toBeLessThanOrEqual(1); }
        notes += now.length;
      }
      expect(notes / 64 / barSeconds(s)).toBeLessThan(16);
      expect(new Set(Array.from({ length: 16 }, (_, i) => JSON.stringify(barOf(s, i)))).size, 'it goes on, and not round in a circle').toBeGreaterThan(4);
    }
  });
});
