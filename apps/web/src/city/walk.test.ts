import { CITIES, CITY_IDS, FACE, ROPE, cityPlan, rolls, solidsNear, type Solid } from '@s2t/shared/city';
import { describe, expect, it } from 'vitest';
import { Ground, STEP, WIDE } from './walk';

type P = { x: number; y: number; z: number };
/** Walks towards a point the way a player does, a few centimetres with every picture. */
function go(g: Ground, p: P, x: number, z: number, most = 4000): number { for (let k = 0; k < most; k++) { const d = Math.hypot(x - p.x, z - p.z); if (d < 0.05) return 0; const l = Math.min(0.07, d); if (g.move(p, ((x - p.x) / d) * l, ((z - p.z) / d) * l, []) < 1e-4) break; } return Math.hypot(x - p.x, z - p.z); }
const inside = (p: P, s: Solid): boolean => p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1 && s.y0 < p.y + 1.6 && s.y1 > p.y + STEP;

describe('walking in the city', () => {
  it('leads from our front door through the gate and over the street', () => {
    const g = new Ground(cityPlan('kolkata')), p = { x: 41, y: 0, z: 22.4 }; expect(go(g, p, 41, 29)).toBeLessThan(0.1); expect(go(g, p, 41, 37)).toBeLessThan(0.1);
  });
  it('does not lead through the walls of our house', () => {
    const g = new Ground(cityPlan('kolkata')), p = { x: 41, y: 0, z: 22.4 }; for (const x of [2, 12, 22, 32, 39]) { Object.assign(p, { x: 41, y: 0, z: 23 }); go(g, p, x, 22.6); const from = p.x; go(g, p, from, 5, 400); expect(p.z).toBeGreaterThan(21.4); }
  });
  it.each(CITY_IDS)('leads into the shops around the middle of %s, and out again', (id) => {
    const plan = cityPlan(id), g = new Ground(plan), [ci, cj] = plan.at(60, 60); let n = 0;
    for (let i = ci - 5; i <= ci + 5; i++) for (let j = cj - 5; j <= cj + 5; j++) if (plan.has(i, j)) for (const u of plan.units(i, j)) {
      const [fx, fz] = FACE[u.front]!, out = { x: u.door.x + fx * 1.1, z: u.door.z + fz * 1.1 }, p = { ...out, y: 0 }; expect(go(g, p, u.door.x - fx * 0.9, u.door.z - fz * 0.9), `${u.name} ${u.id}: in`).toBeLessThan(0.3);
      expect(p.x > u.room.x0 && p.x < u.room.x1 && p.z > u.room.z0 && p.z < u.room.z1, `${u.name} ${u.id}: inside`).toBe(true); expect(go(g, p, out.x, out.z), `${u.name} ${u.id}: out`).toBeLessThan(0.3); n++;
    }
    expect(n).toBeGreaterThan(CITIES[id].half > 2000 ? 40 : 15);
  }, 30_000);
  it('never leaves anybody inside a wall, wherever they stumble', () => {
    for (const id of ['kolkata', 'rishikesh'] as const) {
      const plan = cityPlan(id), g = new Ground(plan), roll = rolls(11), p = { x: 41, y: 0, z: 29 }; let a = 0;
      for (let k = 0; k < 9000; k++) { if (k % 25 === 0) a = roll() * 6.283; g.move(p, Math.sin(a) * 0.09, Math.cos(a) * 0.09, []); if (k % 5 === 0) expect(solidsNear(plan, p, 2).some((s) => inside(p, s))).toBe(false); }
    }
  }, 30_000);
  it('lets nobody be caught by a car that stops where they stand', () => {
    const g = new Ground(cityPlan('kolkata')), p = { x: 41, y: 0, z: 34 }; g.extra.push({ x0: 39, x1: 43, z0: 33.2, z1: 35, y0: -1, y1: 1.5 }); g.move(p, 0.001, 0, []); const s = g.extra[0]!; expect(p.x < s.x0 - WIDE + 0.01 || p.x > s.x1 + WIDE - 0.01 || p.z < s.z0 - WIDE + 0.01 || p.z > s.z1 + WIDE - 0.01).toBe(true);
  });
  it('crosses the rope bridge from bank to bank, up the stairs and down', () => {
    const plan = cityPlan('rishikesh'), m = plan.marks.find((q) => q.kind === 'rope_bridge')!, g = new Ground(plan), side = m.r - ROPE.inset + (ROPE.from + ROPE.to) / 2, foot = m.z + ROPE.wide + ROPE.run + 2, p = { x: m.x + side, y: 0, z: foot };
    expect(go(g, p, m.x + side, m.z)).toBeLessThan(0.2); expect(p.y).toBeCloseTo(ROPE.high, 1); expect(go(g, p, m.x, m.z)).toBeLessThan(0.2); expect(p.y).toBeCloseTo(ROPE.high + ROPE.arch, 1);
    expect(go(g, p, m.x - side, m.z)).toBeLessThan(0.2); expect(go(g, p, m.x - side, foot)).toBeLessThan(0.2); expect(p.y).toBeLessThan(0.3);
  });
});
