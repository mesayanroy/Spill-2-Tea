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
if (!supabase && env.NODE_ENV === 'production') throw new Error('The built-in database has a sign-in without proof of who you are. It must not be used in production.');
const db = await openDb(env.DATABASE_URL || null, env.DB_FOLDER === 'memory' ? null : env.DB_FOLDER || `${root}apps/server/data/pg`);
const server = createApp({
  db, supabase,
  webOrigins: (env.WEB_ORIGIN || 'http://localhost:5173,http://localhost:4173').split(',').map((s) => s.trim()),
  livekit,
  trustProxy: env.TRUST_PROXY === '1',
  codeGuesses: env.TEST_LIMITS === '1' ? 1000 : undefined,
});
await server.listen(port);
console.log(`house server on :${port}, database ${db.local ? 'built in' : 'remote'}, voice ${livekit ? 'on' : 'off (no LiveKit keys)'}`);
