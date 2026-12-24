/** Health and mood (SPEC section 12). Values run from 0 to 100 and change only while the player is online. */
export type Needs = { energy: number; food: number; hygiene: number; fitness: number; mood: number };
export const NEEDS_START: Needs = { energy: 80, food: 75, hygiene: 85, fitness: 50, mood: 75 };

const c = (v: number) => Math.min(100, Math.max(0, v));
export const health = (n: Needs): number => 0.3 * n.food + 0.25 * n.energy + 0.2 * n.hygiene + 0.25 * n.fitness;

/** Mood closes half of the distance to its resting point in an hour. */
export function liveThrough(n: Needs, hours: number, bond: number): Needs {
  const next = { ...n, energy: c(n.energy - 10 * hours), food: c(n.food - 15 * hours), hygiene: c(n.hygiene - 8 * hours), fitness: c(n.fitness - (2 * hours) / 24) };
  const rest = 0.5 * health(next) + 0.5 * bond;
  return { ...next, mood: c(rest + (n.mood - rest) * 0.5 ** hours) };
}
export type NeedsChange = Partial<Needs>;
export function change(n: Needs, d: NeedsChange): Needs {
  return { energy: c(n.energy + (d.energy ?? 0)), food: c(n.food + (d.food ?? 0)), hygiene: c(n.hygiene + (d.hygiene ?? 0)), fitness: c(n.fitness + (d.fitness ?? 0)), mood: c(n.mood + (d.mood ?? 0)) };
}
/** Tired people walk a little slower. Never less than 85% of normal. */
export const walkFactor = (energy: number): number => (energy >= 30 ? 1 : 0.85 + 0.15 * (energy / 30));
