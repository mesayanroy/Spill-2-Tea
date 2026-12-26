import type { PhotoMsg } from '@s2t/shared';

/** Pictures taken with the phone. They stay in this browser. Those sent to the other go through the server in pieces, which keeps nothing of them. */
export type Photo = { id: string; at: number; title: string; city: string; from: string; data: string };
const NAME = 's2t', STORE = 'photos', MOST = 200;
let opened: Promise<IDBDatabase> | null = null;
const db = (): Promise<IDBDatabase> => (opened ??= new Promise((yes, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }).createIndex('at', 'at'); }; r.onsuccess = () => { yes(r.result); }; r.onerror = () => { opened = null; no(r.error ?? new Error('no storage')); }; }));
const done = <T>(r: IDBRequest<T>): Promise<T> => new Promise((yes, no) => { r.onsuccess = () => { yes(r.result); }; r.onerror = () => { no(r.error ?? new Error('storage')); }; });
/** Told whenever a picture comes or goes. */
export const watchers = new Set<(p: Photo | null) => void>();
const say = (p: Photo | null) => { for (const f of watchers) f(p); };

export async function photos(): Promise<Photo[]> { try { const all = await done((await db()).transaction(STORE).objectStore(STORE).index('at').getAll() as IDBRequest<Photo[]>); return all.reverse(); } catch { return []; } }
export async function keep(p: Photo): Promise<boolean> {
  try { const s = (await db()).transaction(STORE, 'readwrite').objectStore(STORE); await done(s.put(p)); const old = await done(s.index('at').getAllKeys()); for (const k of old.slice(0, Math.max(0, old.length - MOST))) s.delete(k); say(p); return true; } catch { return false; }
}
export async function drop(id: string): Promise<void> { try { await done((await db()).transaction(STORE, 'readwrite').objectStore(STORE).delete(id)); } catch { /* it was not there */ } say(null); }

const PART = 20_000;
export function pieces(p: Photo): PhotoMsg[] { const n = Math.ceil(p.data.length / PART); return Array.from({ length: n }, (_, part) => ({ id: p.id, part, of: n, data: p.data.slice(part * PART, (part + 1) * PART), title: p.title, city: p.city })); }
const coming = new Map<string, { parts: (string | undefined)[]; at: number }>();
/** Hears a piece from the other, and keeps the picture when all of it is here. */
export function photoArrived(m: PhotoMsg, from: string): void {
  for (const [id, c] of coming) if (Date.now() - c.at > 60_000) coming.delete(id);
  const c = coming.get(m.id) ?? { parts: new Array<string | undefined>(m.of).fill(undefined), at: Date.now() }; coming.set(m.id, c); if (c.parts.length !== m.of) return; c.parts[m.part] = m.data;
  if (c.parts.some((x) => x === undefined)) return; coming.delete(m.id); const data = c.parts.join('');
  if (data.startsWith('data:image/jpeg;base64,')) void keep({ id: `their-${m.id}`, at: Date.now(), title: m.title, city: m.city, from, data });
}
