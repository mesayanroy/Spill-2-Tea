import type { SupabaseClient } from '@supabase/supabase-js';

export const SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined) || 'http://localhost:2567';
/** Where to knock when the house server is asleep. Only where it is hosted in a way that lets it sleep. */
const WAKE = import.meta.env.VITE_WAKE_URL as string | undefined;
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const LOCAL = 's2t.session';
/** Without Supabase the server's own stand-in is used, which works on a developer's machine only. */
export const isLocal = !URL_ || !KEY;
/** No accounts yet: this browser keeps a secret key, and that key is the person. */
export const isGuest = isLocal && import.meta.env.VITE_GUESTS === '1';

let client: Promise<SupabaseClient> | null = null;
const supabase = () => (client ??= import('@supabase/supabase-js').then((m) => m.createClient(URL_!, KEY!)));

const MESSAGES: Record<string, string> = {
  no_such_code: 'That code does not open a home. Check it with your partner: codes work once, for 48 hours.',
  slow_down: 'Too many tries. Wait ten minutes and try again.',
  signed_out: 'Please sign in again.',
  no_home: 'You do not have a home yet.',
  already_home: 'You already have a home.',
  bad_request: 'Please check what you filled in, and confirm that you are 18 or over.',
};

let waking: Promise<number | null> | null = null;
/** Asks the server since when it has been up, and wakes it when it does not answer. Null when it cannot be reached. */
export const wake = (): Promise<number | null> => (waking ??= (async () => {
  const up = () => fetch(`${SERVER}/api/health`, { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then(async (r) => (r.ok ? ((await r.json()) as { since: number }).since : null), () => null);
  const since = await up();
  if (since !== null || !WAKE) return since;
  return (await fetch(WAKE, { method: 'POST' }).then((r) => r.ok, () => false)) ? up() : null;
})().finally(() => { waking = null; }));

export async function token(): Promise<string | null> {
  if (isLocal) return localStorage.getItem(LOCAL);
  return (await (await supabase()).auth.getSession()).data.session?.access_token ?? null;
}
export async function api<T>(path: string, body: unknown = {}): Promise<T> {
  const send = async () => fetch(`${SERVER}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await token()) ?? ''}` }, body: JSON.stringify(body) });
  let r: Response;
  try {
    r = await send().catch(async (e: unknown) => { if (WAKE && (await wake()) !== null) return send(); throw e; });
  } catch { throw new Error('The house server did not answer. Check your connection and try again.'); }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw Object.assign(new Error(MESSAGES[j.error ?? ''] ?? 'Something went wrong. Please try again.'), { kind: j.error });
  return j;
}

/** Makes this browser somebody, the first time it creates or joins a home. */
export async function beSomebody(): Promise<void> { if (isGuest && !(await token())) localStorage.setItem(LOCAL, (await api<{ token: string }>('guest')).token); }
/** Signs in at once locally. With Supabase a link is sent, and the person comes back through it. */
export async function signIn(email: string): Promise<'in' | 'link_sent'> {
  if (isLocal) { localStorage.setItem(LOCAL, (await api<{ token: string }>('sign-in', { email })).token); return 'in'; }
  const { error } = await (await supabase()).auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
  if (error) throw new Error('The link could not be sent. Check the address and try again.');
  return 'link_sent';
}
export async function signInWithGoogle(): Promise<void> {
  const { error } = await (await supabase()).auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin } });
  if (error) throw new Error('Google sign-in did not start. Try the email link.');
}
export async function signOut(): Promise<void> {
  await api('sign-out').catch(() => {});
  if (isLocal) localStorage.removeItem(LOCAL); else await (await supabase()).auth.signOut();
}
/** Keys to homes that this browser has walked out of. They stay here, so that there is a way back. */
const EARLIER = 's2t.earlier';
export type Kept = { key: string; name: string };
export const earlier = (): Kept[] => { try { return JSON.parse(localStorage.getItem(EARLIER) ?? '[]') as Kept[]; } catch { return []; } };
const keep = (list: Kept[]) => { localStorage.setItem(EARLIER, JSON.stringify(list.slice(0, 5))); };
export function putAway(name: string): void { const key = localStorage.getItem(LOCAL); if (key) keep([{ key, name }, ...earlier().filter((k) => k.key !== key)]); localStorage.removeItem(LOCAL); }
export function takeBack(k: Kept): void { localStorage.setItem(LOCAL, k.key); keep(earlier().filter((x) => x.key !== k.key)); }
export const forget = (): void => { localStorage.removeItem(LOCAL); };
