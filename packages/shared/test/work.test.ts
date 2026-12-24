import { describe, expect, it } from 'vitest';
import { TASKS, grade, viewOf, workQuality } from '../src/work/grade';

describe('work', () => {
  const all = Object.values(TASKS).flat();
  it('has twelve engineer tasks, each solvable and each worth getting right', () => {
    expect(TASKS.engineer).toHaveLength(12);
    for (const t of all) {
      expect(new Set(t.items).size, t.id).toBe(t.items.length);
      if (t.kind === 'pick') expect(t.items, t.id).toContain(t.answer);
      expect(grade(t, t.kind === 'pick' ? [t.answer!] : t.items), t.id).toBe(1);
      expect(grade(t, t.kind === 'pick' ? [t.items.find((x) => x !== t.answer)!] : [...t.items].reverse()), t.id).toBe(0);
      expect(grade(t, []), t.id).toBe(0);
    }
  });
  it('never shows the answer', () => {
    for (const t of all) for (const r of [0, 0.5, 0.999]) {
      const v = viewOf(t, () => r);
      expect(JSON.stringify(v), t.id).not.toContain('"why"'); expect(v, t.id).not.toHaveProperty('answer');
      if (t.kind === 'order') expect(v.items, t.id).not.toEqual(t.items);
    }
  });
  it('refuses made-up or repeated answers', () => {
    const t = all.find((x) => x.kind === 'order')!;
    expect(grade(t, t.items.map(() => t.items[0]!))).toBe(0); expect(grade(t, [...t.items.slice(1), 'mine'])).toBe(0);
  });
  it('quality runs from 0.5 to 1.5', () => { expect(workQuality([0, 0, 0])).toBe(0.5); expect(workQuality([1, 1, 1])).toBe(1.5); });
});
