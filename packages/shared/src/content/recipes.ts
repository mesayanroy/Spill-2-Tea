import type { NeedsChange } from '../life/health';

/** `beats`: press on the beat. `hold`: keep the heat inside the band. */
export type CookStep = { id: string; role: 'chop' | 'stir'; game: 'beats' | 'hold'; label: string; count: number; seconds: number };
export type Recipe = { id: string; name: string; ration: number; steps: readonly CookStep[]; gives: NeedsChange; colours: { raw: string; done: string; burnt: string } };

export const RECIPES: readonly Recipe[] = [
  {
    id: 'vegetable_pulao', name: 'Vegetable pulao', ration: 15, gives: { food: 40, energy: 5, fitness: 1 },
    steps: [
      { id: 'onions', role: 'chop', game: 'beats', label: 'Slice the onions', count: 8, seconds: 8 },
      { id: 'spices', role: 'stir', game: 'hold', label: 'Let the spices crackle, not burn', count: 0, seconds: 8 },
      { id: 'vegetables', role: 'chop', game: 'beats', label: 'Chop the carrots and beans', count: 10, seconds: 8 },
      { id: 'rice', role: 'stir', game: 'hold', label: 'Keep the rice at a low simmer', count: 0, seconds: 10 },
    ],
    colours: { raw: '#efe3c4', done: '#dba63f', burnt: '#3a2417' },
  },
];
export const recipeById = (id: string): Recipe | undefined => RECIPES.find((r) => r.id === id);
/** Sum of the step scores (0 to 1) turned into a meal quality from 0.5 to 1.5. */
export const mealQuality = (scores: readonly number[]): number => 0.5 + scores.reduce((a, b) => a + Math.min(1, Math.max(0, b)), 0) / Math.max(1, scores.length);
