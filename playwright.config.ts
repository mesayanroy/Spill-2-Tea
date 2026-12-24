import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Own ports and an empty data file, so tests never touch a running game.
// Voice is tested when LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET are set.
const API = 2577, WEB = 5177;
const { LIVEKIT_URL = '', LIVEKIT_API_KEY = '', LIVEKIT_API_SECRET = '' } = process.env;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 5,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${WEB}`,
    channel: 'chrome',
    viewport: { width: 640, height: 360 },
    launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] },
  },
  webServer: [
    { command: 'pnpm --filter @s2t/server start', url: `http://localhost:${API}/api/health`, env: { PORT: `${API}`, WEB_ORIGIN: `http://localhost:${WEB}`, TEST_LIMITS: '1', DATA_FILE: join(tmpdir(), `s2t-e2e-${Date.now()}.json`), LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET } },
    // The production build, not the dev server: this is what players get.
    { command: `pnpm --filter @s2t/web exec vite build --outDir ../../node_modules/.cache/e2e-web --emptyOutDir && pnpm --filter @s2t/web exec vite preview --outDir ../../node_modules/.cache/e2e-web --port ${WEB} --strictPort`, url: `http://localhost:${WEB}`, env: { VITE_SERVER_URL: `http://localhost:${API}` } },
  ],
});
