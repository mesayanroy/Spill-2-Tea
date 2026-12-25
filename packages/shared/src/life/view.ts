import type { Choice, Garment } from '../content/looks';
import type { JobId } from '../work/types';
import type { Needs } from './health';

/** What a member may see about the home's life. Sent by the server after every change. */
export type LifeView = {
  bond: number; /** Points the two have earned with each other. */ trust: number; level: number; combined: number; coins: number; hearts: number; needs: Needs; health: number; welcome: number;
  partner: { hearts: number; mood: number; health: number } | null;
  work: { job: JobId; today: number; left: number; sessions: number };
  items: { id: string; item: string; state: 'stored' | 'wrapped' | 'placed' }[];
  /** Clothes they designed or were given, and what they have on. */
  garments: Garment[]; choice: Choice;
  /** Meals worth of ingredients on the shelves. */
  pantry: number;
  ledger: { amount: number; why: string; at: number }[];
};
