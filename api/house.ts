import { Sandbox } from '@vercel/sandbox';

/**
 * Wakes the house server. On the free plan it runs in a Vercel sandbox that goes to sleep after 45 minutes and keeps its
 * files. The website asks here when the server does not answer. Waking takes a few seconds, its address stays the same.
 */
export const maxDuration = 60;
const NAME = 'house-server', PORT = 2567, PATIENCE = 50_000;
const pause = (ms: number) => new Promise((r) => { setTimeout(r, ms); });
const answers = (url: string) => fetch(`${url}/api/health`, { signal: AbortSignal.timeout(2500), cache: 'no-store' }).then((r) => r.ok, () => false);

export async function POST(): Promise<Response> {
  const until = Date.now() + PATIENCE;
  let why = 'it did not answer in time';
  for (let started = false; Date.now() < until; await pause(700)) {
    try {
      const box = await Sandbox.get({ name: NAME, resume: true }), url = box.domain(PORT);
      if (await answers(url)) return Response.json({ ok: true });
      if (box.status === 'running' && !started) { await box.runCommand({ cmd: '/vercel/start.sh', detached: true }); started = true; } // does nothing if it is already starting
    } catch (e) { why = (e as Error).message; started = false; } // falling asleep just now, or being woken by the other one
  }
  console.error('the house could not be woken:', why);
  return Response.json({ ok: false }, { status: 503 });
}
