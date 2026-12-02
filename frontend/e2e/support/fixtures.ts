import { expect, test as base } from '@playwright/test';
import type { Role } from '../../src/lib/api/types';
import { authFile } from './accounts';
import { checkPage } from './checks';
import { TestApi } from './api';
import { installStripeStub } from './stripe-stub';

type Options = { role: Role | 'guest' };
type Fixtures = { api: TestApi; pageChecks: void };

export const test = base.extend<Fixtures & Options>({
  role: ['guest', { option: true }],
  storageState: async ({ role }, provide) => {
    await provide(
      role === 'guest' ? { cookies: [], origins: [] } : authFile(role),
    );
  },
  api: async ({ request }, provide) => {
    await provide(new TestApi(request));
  },
  pageChecks: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await installStripeStub(page);
      await provide();
      expect(
        page.url(),
        'Every page test must navigate to an application page',
      ).toMatch(/^http:\/\/localhost:3000\//);
      await checkPage(page);
      expect(errors, 'Browser console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
