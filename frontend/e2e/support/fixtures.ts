import { expect, test as base } from '@playwright/test';
import type { Role } from '../../src/lib/api/types';
import { authFile } from './accounts';
import { checkPage } from './checks';
import { TestApi } from './api';
import { installStripeStub } from './stripe-stub';
import { ExpectedError } from './expected-error';

type Options = { role: Role | 'guest' };
type Fixtures = {
  api: TestApi;
  pageChecks: void;
  expectedError: ExpectedError;
};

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
  expectedError: async ({}, provide) => {
    const expected = new ExpectedError();
    await provide(expected);
    expect(
      expected.pending,
      'The intentionally triggered error must be observed',
    ).toBe(0);
  },
  pageChecks: [
    async ({ page, expectedError }, provide) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => {
        if (!expectedError.consume(error.message, page.url()))
          errors.push(error.message);
      });
      page.on('console', (message) => {
        if (
          message.type() === 'error' &&
          !expectedError.consume(message.text(), page.url())
        )
          errors.push(message.text());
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
