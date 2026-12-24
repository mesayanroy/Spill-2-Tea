import type { JobId } from '../work/types';
import type { Needs } from './health';

/** What a member may see about the home's life. Sent by the server after every change. */
export type LifeView = {
  bond: number; level: number; combined: number; coins: number; hearts: number; needs: Needs; health: number; welcome: number;
  partner: { hearts: number; mood: number; health: number } | null;
  work: { job: JobId; today: number; left: number; sessions: number };
  items: { id: string; item: string; state: 'stored' | 'wrapped' }[];
  ledger: { amount: number; why: string; at: number }[];
};
