/** What the player sees. The answers stay on the server. */
export type TaskView = { id: string; kind: 'order' | 'pick'; title: string; prompt: string; items: string[]; code?: boolean };
/** `order`: put the items in this order. `pick`: the first item is the right one; the server shuffles them, except code lines. */
export type Task = { id: string; kind: 'order' | 'pick'; title: string; prompt: string; items: readonly string[]; answer?: string; code?: boolean; why: string };
export type JobId = 'engineer';
export const JOBS: Record<JobId, { name: string; place: string }> = { engineer: { name: 'Software engineer', place: 'Your monitors wake up.' } };
export const isJob = (id: string): id is JobId => Object.hasOwn(JOBS, id);
export const TASKS_PER_SESSION = 3;
