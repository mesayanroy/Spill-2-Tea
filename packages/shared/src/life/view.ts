import type { Choice, Garment } from '../content/looks';
import type { JobId } from '../work/types';
import type { TaskSeen } from '../city/tasks';
import type { OutJobId } from '../city/jobs';
import type { BankView } from './bank';
import type { Needs } from './health';

/** Something worth knowing, kept in the phone. */
export type Notice = { id: number; kind: string; text: string; at: number; fresh: boolean };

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
  /** Homes away from home, of either of the two, and tickets that have not been used. */
  flats: { flat: string; mine: boolean; /** When the rent runs out. Missing for what they own. */ until?: number }[]; tickets: { id: string; from: string; to: string; by: 'flight' | 'coach' }[];
  bank: BankView; tasks: TaskSeen[]; /** Jobs out in the city that one was taken on for, and the paid shifts of today. */ outJobs: { job: OutJobId; shifts: number }[]; shiftsToday: number;
  /** Flats whose owner was asked, and whether they said yes. */ asked: { flat: string; yes: boolean }[]; notices: Notice[]; /** The other has left the room for now, or has not come yet. When both have left it is gone. */ alone: boolean;
  ledger: { amount: number; why: string; at: number }[];
};
