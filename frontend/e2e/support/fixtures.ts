import { expect, test as base } from '@playwright/test';
import type { Role } from '../../src/lib/api/types';
import { authFile } from './accounts';
import { checkPage } from './checks';
import {
  createConsoleCollector,
  formatExpectedNetworkError,
  type ExpectedNetworkError,
} from './console';
import { TestApi } from './api';
import { installStripeStub } from './stripe-stub';
import { ExpectedError } from './expected-error';

type Options = {
  role: Role | 'guest';
  /**
   * Off by default. Per test (`test.use`), the network failures it expects, e.g.
   * `[{ url: '/api/auth/login', method: 'POST', status: 401, required: true }]`.
   * Only Chromium's "Failed to load resource" entry matching the configured origin,
   * exact path or anchored RegExp (`^...$`), optional HTTP method, and status is ignored;
   * every other console error still fails, and `required: true` fails if unobserved.
   */
  expectedNetworkErrors: readonly ExpectedNetworkError[];
};
type Fixtures = {
  api: TestApi;
  pageChecks: void;
  expectedError: ExpectedError;
};

export const test = base.extend<Fixtures & Options>({
  role: ['guest', { option: true }],
  expectedNetworkErrors: [[], { option: true }],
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
    async ({ page, expectedError, expectedNetworkErrors }, provide) => {
      const { errors, missingRequired } = createConsoleCollector(
        page,
        expectedNetworkErrors,
        expectedError,
      );
      await installStripeStub(page);
      await provide();
      expect(
        page.url(),
        'Every page test must navigate to an application page',
      ).toMatch(/^http:\/\/localhost:3000\//);
      await checkPage(page);
      expect(errors, 'Browser console errors').toEqual([]);
      expect(
        missingRequired().map(formatExpectedNetworkError),
        'Expected required network failures that never occurred',
      ).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
