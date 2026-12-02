import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['test/browser/server.browser.ts'],
    testTimeout: 0,
    hookTimeout: 180_000,
  },
});
