import type { SupabaseClient } from '@supabase/supabase-js';

export const SERVER = (import.meta.env.VITE_SERVER_URL as string | undefined) || 'http://localhost:2567';
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const LOCAL = 's2t.session';
/** Without Supabase the server's own stand-in is used, which works on a developer's machine only. */
export const isLocal = !URL_ || !KEY;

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

export async function token(): Promise<string | null> {
  if (isLocal) return localStorage.getItem(LOCAL);
  return (await (await supabase()).auth.getSession()).data.session?.access_token ?? null;
}
export async function api<T>(path: string, body: unknown = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${SERVER}/api/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${(await token()) ?? ''}` }, body: JSON.stringify(body) });
  } catch { throw new Error('The house server did not answer. Check your connection and try again.'); }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw Object.assign(new Error(MESSAGES[j.error ?? ''] ?? 'Something went wrong. Please try again.'), { kind: j.error });
  return j;
}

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
export const forget = (): void => { localStorage.removeItem(LOCAL); };
