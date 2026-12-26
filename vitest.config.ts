import { defineConfig } from 'vitest/config';
export default defineConfig({ test: {
    testTimeout: 30_000, // the walks through the whole house are pure arithmetic, and slow while types and lint run beside them
    include: ['packages/**/*.test.ts', 'apps/**/*.test.ts'] } });
