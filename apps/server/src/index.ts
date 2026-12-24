import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';

const root = fileURLToPath(new URL('../../../', import.meta.url));
if (existsSync(`${root}.env.local`)) process.loadEnvFile(`${root}.env.local`);
const env = process.env;

const port = Number(env.PORT || 2567);
const livekit = env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET
  ? { url: env.LIVEKIT_URL, key: env.LIVEKIT_API_KEY, secret: env.LIVEKIT_API_SECRET } : null;
const server = createApp({
  dataFile: env.DATA_FILE || `${root}apps/server/data/homes.json`,
  webOrigins: (env.WEB_ORIGIN || 'http://localhost:5173,http://localhost:4173').split(',').map((s) => s.trim()),
  livekit,
  trustProxy: env.TRUST_PROXY === '1',
  codeGuesses: env.TEST_LIMITS === '1' ? 1000 : undefined,
});
await server.listen(port);
console.log(`house server on :${port}, voice ${livekit ? 'on' : 'off (no LiveKit keys)'}`);
