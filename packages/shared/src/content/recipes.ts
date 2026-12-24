import type { NeedsChange } from '../life/health';

/** `beats`: press on the beat. `hold`: keep the heat inside the band. */
export type CookStep = { id: string; role: 'chop' | 'stir'; game: 'beats' | 'hold'; label: string; count: number; seconds: number };
export type Recipe = { id: string; name: string; ration: number; 
  /** Empty for things that only go into the oven. */
  steps: readonly CookStep[]; gives: NeedsChange; colours: { raw: string; done: string; burnt: string } };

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
  {
    id: 'tomato_pasta', name: 'Tomato pasta', ration: 15, gives: { food: 40, mood: 2 },
    steps: [
      { id: 'garlic', role: 'chop', game: 'beats', label: 'Slice the garlic, thin', count: 9, seconds: 7 },
      { id: 'soften', role: 'stir', game: 'hold', label: 'Soften it gently', count: 0, seconds: 7 },
      { id: 'tomatoes', role: 'chop', game: 'beats', label: 'Chop the tomatoes', count: 8, seconds: 8 },
      { id: 'sauce', role: 'stir', game: 'hold', label: 'Let the sauce thicken', count: 0, seconds: 10 },
    ],
    colours: { raw: '#e9d9a8', done: '#c9512f', burnt: '#3a1a12' },
  },
  {
    id: 'dal', name: 'Yellow dal', ration: 12, gives: { food: 38, energy: 4, fitness: 1 },
    steps: [
      { id: 'ginger', role: 'chop', game: 'beats', label: 'Chop ginger and green chilli', count: 9, seconds: 7 },
      { id: 'lentils', role: 'stir', game: 'hold', label: 'Simmer the lentils', count: 0, seconds: 9 },
      { id: 'coriander', role: 'chop', game: 'beats', label: 'Chop the coriander', count: 8, seconds: 6 },
      { id: 'tadka', role: 'stir', game: 'hold', label: 'Make the tadka sizzle', count: 0, seconds: 8 },
    ],
    colours: { raw: '#efe0a0', done: '#e0a92e', burnt: '#4a2f12' },
  },
  { id: 'lemon_cake', name: 'Lemon cake', ration: 15, steps: [], gives: { food: 22, mood: 6 }, colours: { raw: '#f2e6b8', done: '#d99a3e', burnt: '#4a2a14' } },
];
/** What can be cooked on the stove, step by step. */
export const STOVE = RECIPES.filter((r) => r.steps.length);
export const recipeById = (id: string): Recipe | undefined => RECIPES.find((r) => r.id === id);
/** Sum of the step scores (0 to 1) turned into a meal quality from 0.5 to 1.5. */
export const mealQuality = (scores: readonly number[]): number => 0.5 + scores.reduce((a, b) => a + Math.min(1, Math.max(0, b)), 0) / Math.max(1, scores.length);
