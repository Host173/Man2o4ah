import { defineConfig, devices } from '@playwright/test';
import { ROLES } from './src/lib/routes';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    ...ROLES.map((role) => ({
      name: `setup-${role}`,
      testMatch: /auth\.setup\.ts/,
      metadata: { role },
    })),
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testMatch: /(?:pages|journeys)[/\\].*\.spec\.ts/,
      dependencies: ROLES.map((role) => `setup-${role}`),
    },
  ],
  webServer: [
    {
      command: 'npm --prefix ../backend run test:browser-server',
      url: 'http://127.0.0.1:4100/api/__test/ready',
      timeout: 240_000,
      reuseExistingServer: false,
    },
    {
      command: 'npm run start -- --hostname 127.0.0.1',
      url: 'http://localhost:3000',
      timeout: 120_000,
      reuseExistingServer: false,
      // Request-time previews (e.g. /dev/components/trip-search) check the flag when they render.
      env: {
        BACKEND_URL: 'http://127.0.0.1:4100',
        ENABLE_COMPONENT_PREVIEW: '1',
      },
    },
  ],
});
