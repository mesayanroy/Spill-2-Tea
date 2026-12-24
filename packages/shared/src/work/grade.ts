import { ENGINEER } from './engineer';
import type { JobId, Task, TaskView } from './types';

export const TASKS: Record<JobId, readonly Task[]> = { engineer: ENGINEER };

export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
  return out;
}
export function viewOf(t: Task, random?: () => number): TaskView {
  let items = t.code ? [...t.items] : shuffle(t.items, random);
  if (t.kind === 'order' && items.every((x, i) => x === t.items[i])) items = items.reverse(); // never hand out the answer
  return { id: t.id, kind: t.kind, title: t.title, prompt: t.prompt, items, code: t.code };
}
/** From 0 to 1. An order earns a share for each neighbouring pair that is right. */
export function grade(t: Task, given: readonly string[]): number {
  if (t.kind === 'pick') return given[0] === t.answer ? 1 : 0;
  if (given.length !== t.items.length || new Set(given).size !== given.length || given.some((g) => !t.items.includes(g))) return 0;
  let right = 0;
  for (let i = 0; i + 1 < given.length; i++) if (t.items.indexOf(given[i + 1]!) === t.items.indexOf(given[i]!) + 1) right++;
  return right / (t.items.length - 1);
}
export const workQuality = (scores: readonly number[]): number => 0.5 + scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length);
