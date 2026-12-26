import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { openDb } from './db';

const root = fileURLToPath(new URL('../../../', import.meta.url));
if (existsSync(`${root}.env.local`)) process.loadEnvFile(`${root}.env.local`);
const env = process.env;

const port = Number(env.PORT || 2567);
const livekit = env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET
  ? { url: env.LIVEKIT_URL, key: env.LIVEKIT_API_KEY, secret: env.LIVEKIT_API_SECRET } : null;
const supabase = env.SUPABASE_URL && env.SUPABASE_ANON_KEY ? { url: env.SUPABASE_URL.replace(/\/$/, ''), key: env.SUPABASE_ANON_KEY } : null;
if (!!supabase !== !!env.DATABASE_URL) throw new Error('Set SUPABASE_URL, SUPABASE_ANON_KEY and DATABASE_URL together, or none of them.');
// Without accounts, each browser gets a secret key of its own. Signing in by address alone proves nothing, so it never runs in public.
const guests = !supabase && env.GUESTS === '1';
if (!supabase && !guests && env.NODE_ENV === 'production') throw new Error('The built-in sign-in takes any address without proof. In production set GUESTS=1, or the three Supabase settings.');
const db = await openDb(env.DATABASE_URL || null, env.DB_FOLDER === 'memory' ? null : env.DB_FOLDER || `${root}apps/server/data/pg`);
const server = createApp({
  db, supabase, guests,
  webOrigins: (env.WEB_ORIGIN || 'http://localhost:5173,http://localhost:4173').split(',').map((s) => s.trim()),
  livekit,
  trustProxy: env.TRUST_PROXY === '1',
  codeGuesses: env.TEST_LIMITS === '1' ? 1000 : undefined,
});
// One home's trouble must never end the evening of all the others. What gets this far is a fault to be mended, so it is written down.
process.on('unhandledRejection', (e) => { console.error('nobody was waiting for this:', e instanceof Error ? e.stack : 'unknown'); });
await server.listen(port);
console.log(`house server on :${port}, database ${db.local ? 'built in' : 'remote'}, ${guests ? 'guests' : supabase ? 'accounts' : 'local sign-in'}, voice ${livekit ? 'on' : 'off (no LiveKit keys)'}`);
