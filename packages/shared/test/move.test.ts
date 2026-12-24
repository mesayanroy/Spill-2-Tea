import { describe, expect, it } from 'vitest';
import { ROOM_IDS, crossesWall, isCode, moveAllowed, normaliseCode, sameFlight, walkRoute } from '../src';

describe('move check', () => {
  it('lets a player walk every route at full speed', () => {
    for (const id of ROOM_IDS) {
      const r = walkRoute('entry', id);
      for (let i = 1; i < r.length; i++) {
        const [a, b] = [r[i - 1]!, r[i]!];
        if (sameFlight(a, b)) continue; // the change of level, tested with the stairs
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.17));
        for (let k = 0; k < n; k++) {
          const at = (f: number) => ({ x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f });
          expect(moveAllowed(at(k / n), at((k + 1) / n), 0.066), `${id} leg ${i}`).toBe(true);
        }
      }
    }
  });
  it('refuses walls and jumps', () => {
    expect(crossesWall({ x: 24, z: 11 }, { x: 24, z: 12 })).toBe(true); // living room to main bathroom
    expect(moveAllowed({ x: 24, z: 8 }, { x: 20, z: 8 }, 0.066)).toBe(false);
  });
});

describe('codes', () => {
  it('accepts what people type', () => {
    expect(normaliseCode(' abc-d23 ')).toBe('ABCD23');
    expect(isCode('ABCD23')).toBe(true);
    expect(isCode('ABCO23')).toBe(false);
    expect(isCode('ABC23')).toBe(false);
  });
});
