import { describe, expect, it } from 'vitest';
import { JUMP, ROOM_IDS, SPRINT_SPEED, crossesWall, floorY, heightAllowed, isCode, moveAllowed, normaliseCode, sameFlight, walkRoute } from '../src';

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
  it('lets people run, but not faster than that, and jump, but not fly', () => {
    const run = (speed: number) => { let x = 18, ok = true; for (let t = 0; t < 3; t += 0.066) { const to = x + speed * 0.066; ok &&= moveAllowed({ x, z: 5.6 }, { x: to, z: 5.6 }, 0.066); x = to; } return ok; };
    expect(run(SPRINT_SPEED)).toBe(true);
    expect(moveAllowed({ x: 18, z: 5.6 }, { x: 18 + SPRINT_SPEED * 2, z: 5.6 }, 1)).toBe(false);
    expect(heightAllowed({ x: 21, z: 6 }, JUMP.height)).toBe(JUMP.height);
    expect(heightAllowed({ x: 21, z: 6 }, 2)).toBeLessThan(0.6);
    expect(heightAllowed({ x: 21, z: 6 }, -3)).toBe(0);
    expect(heightAllowed({ x: 8.6, z: 20 }, floorY(8.6, 20))).toBe(floorY(8.6, 20)); // on the stairs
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
