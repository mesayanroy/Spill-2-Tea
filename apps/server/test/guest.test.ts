import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { AVATARS } from '@s2t/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { openDb, type Db } from '../src/db';

const PORT = 2591, API = `http://localhost:${PORT}/api/`;
let db: Db, server: ReturnType<typeof createApp>;
beforeAll(async () => {
  db = await openDb(null, null);
  server = createApp({ db, supabase: null, webOrigins: ['http://localhost'], livekit: null, trustProxy: false, guests: true });
  await server.listen(PORT);
}, 30_000);
afterAll(async () => { await server.gracefullyShutdown(false); await db.close(); });

const post = (path: string, body: unknown = {}, key = '') => fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body) });
const guest = async () => ((await (await post('guest')).json()) as { token: string }).token;
const card = (name: string) => ({ name, avatar: AVATARS[0]!.id, adult: true, timeZone: 'Asia/Kolkata' });

describe('without accounts', () => {
  it('gives every browser a key of its own, and has no sign-in by address', async () => {
    expect(((await (await fetch(`${API}health`)).json()) as { signIn: string }).signIn).toBe('guest');
    expect((await post('sign-in', { email: 'someone@example.test' })).status).toBe(404);
    const [a, b] = [await guest(), await guest()];
    expect(a).not.toBe(b); expect(a.length).toBeGreaterThan(40);
    expect((await post('me', {}, a)).status).toBe(200);
    expect((await post('me', {}, `${a}x`)).status).toBe(401);
    expect(await db.sql('select 1 from auth.local_sessions where token_hash = $1', [a]), 'only a hash is kept').toEqual([]);
  });
  it('lets the second one in with the code, after a yes, and nobody else', async () => {
    const [a, b, c] = [await guest(), await guest(), await guest()];
    expect((await post('homes', card('Asha'), a)).status).toBe(200);
    expect((await post('enter', {}, a)).status).toBe(200);
    expect((await post('homes/join', { ...card('Ben'), code: 'ZZZZZZ' }, b)).status).toBe(404);
    expect((await post('enter', {}, b)).status).toBe(409);
    expect((await post('enter', {}, c)).status).toBe(409);
  });
  it('stops handing out keys to one address after a while', async () => {
    let last = 200;
    for (let i = 0; i < 40 && last === 200; i++) last = (await post('guest')).status;
    expect(last).toBe(429);
  });
  it('never starts in public with the sign-in that asks for no proof', () => {
    const r = spawnSync(process.execPath, ['--import', 'tsx', 'src/index.ts'], { cwd: fileURLToPath(new URL('..', import.meta.url)), env: { ...process.env, NODE_ENV: 'production', GUESTS: '', SUPABASE_URL: '', SUPABASE_ANON_KEY: '', DATABASE_URL: '', PORT: '2592' }, encoding: 'utf8', timeout: 20_000 });
    expect(r.status).not.toBe(0); expect(r.stderr).toContain('takes any address without proof');
  }, 25_000);
});
