import { defineConfig } from '@playwright/test';

// Own ports and an empty database in memory, so tests never touch a running game.
// Voice is tested when LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET are set.
const API = 2577, WEB = 5177;
// LIVE=https://… tests the published site instead: nothing is started here, and there are no accounts to sign in to.
const { LIVEKIT_URL = '', LIVEKIT_API_KEY = '', LIVEKIT_API_SECRET = '', LIVE } = process.env;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 3, // each test opens two or three games; more than this starves a laptop's graphics chip
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  // The smoothness test measures frames, so it has the machine to itself. The others follow.
  projects: [{ name: 'measure', testMatch: 'smooth.spec.ts' }, { name: 'play', testIgnore: 'smooth.spec.ts', dependencies: LIVE ? [] : ['measure'] }],
  use: {
    baseURL: LIVE ?? `http://localhost:${WEB}`,
    channel: 'chrome',
    viewport: { width: 640, height: 360 },
    launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  webServer: LIVE ? undefined : [
    { command: 'pnpm --filter @s2t/server start', url: `http://localhost:${API}/api/health`, env: { PORT: `${API}`, WEB_ORIGIN: `http://localhost:${WEB}`, TEST_LIMITS: '1', DB_FOLDER: 'memory', SUPABASE_URL: '', DATABASE_URL: '', LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } },
    // The production build, not the dev server: this is what players get.
    { command: `pnpm --filter @s2t/web exec vite build --outDir ../../node_modules/.cache/e2e-web --emptyOutDir && pnpm --filter @s2t/web exec vite preview --outDir ../../node_modules/.cache/e2e-web --port ${WEB} --strictPort`, url: `http://localhost:${WEB}`, env: { VITE_SERVER_URL: `http://localhost:${API}` } },
  ],
});
