import type { Page } from '@playwright/test';
import {
  collectConsoleErrors,
  createConsoleCollector,
  isAnchoredPathPattern,
  isExpectedNetworkError,
  type ExpectedNetworkError,
} from '../support/console';
import { expect, test } from '../support/fixtures';

const LOGIN_401: ExpectedNetworkError = { url: '/api/auth/login', status: 401 };
const REGEX_PROBE_404: ExpectedNetworkError = {
  url: /^\/api\/__console-gate-regex-probe\/[a-f0-9]{24}$/,
  method: 'GET',
  status: 404,
};
const UNKNOWN_USER = {
  email: 'nobody.console-gate@example.com',
  password: 'x',
};

/** Runs `action` in the page and waits for the console error it causes. */
async function causeConsoleError(page: Page, action: () => Promise<unknown>) {
  await Promise.all([
    page.waitForEvent('console', (m) => m.type() === 'error'),
    action(),
  ]);
}

/** A real fetch from the browser, so Chromium logs the failed response itself. */
function browserFetch(
  page: Page,
  path: string,
  body?: unknown,
  methodOverride?: 'GET' | 'POST' | 'PATCH' | 'DELETE',
) {
  return page.evaluate(
    async ({ path, body, methodOverride }) => {
      const res = await fetch(path, {
        method: methodOverride ?? (body === undefined ? 'GET' : 'POST'),
        headers: { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return res.status;
    },
    { path, body, methodOverride },
  );
}

// A second page the automatic pageChecks fixture does not watch, so a "still fails" case can be
// asserted on directly instead of failing this test.
async function watchedPage(
  page: Page,
  expected?: readonly ExpectedNetworkError[],
) {
  const other = await page.context().newPage();
  const { errors, missingRequired } = createConsoleCollector(other, expected);
  await other.goto('/');
  return { other, errors, missingRequired };
}

test.describe('console gate: expected network errors (FE-82)', () => {
  test('an expected URL and status is allowed', async ({ page }) => {
    const { other, errors } = await watchedPage(page, [LOGIN_401]);
    await causeConsoleError(other, async () =>
      expect(await browserFetch(other, '/api/auth/login', UNKNOWN_USER)).toBe(
        401,
      ),
    );
    expect(errors).toEqual([]);
    await page.goto('/');
  });

  test('is off by default', async ({ page }) => {
    const { other, errors } = await watchedPage(page);
    await causeConsoleError(other, () =>
      browserFetch(other, '/api/auth/login', UNKNOWN_USER),
    );
    expect(errors).toEqual([
      'Failed to load resource: the server responded with a status of 401 (Unauthorized)',
    ]);
    await page.goto('/');
  });

  test('the same URL with a different status still fails', async ({ page }) => {
    const { other, errors } = await watchedPage(page, [LOGIN_401]);
    await causeConsoleError(other, async () =>
      expect(await browserFetch(other, '/api/auth/login', {})).toBe(400),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('status of 400');
    await page.goto('/');
  });

  test('the same status on a different URL still fails', async ({ page }) => {
    const { other, errors } = await watchedPage(page, [LOGIN_401]);
    await causeConsoleError(other, async () =>
      expect(await browserFetch(other, '/api/auth/me')).toBe(401),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('status of 401');
    await page.goto('/');
  });

  test('any other console error still fails', async ({ page }) => {
    const { other, errors } = await watchedPage(page, [LOGIN_401]);
    await causeConsoleError(other, () =>
      other.evaluate(() => console.error('Unexpected failure')),
    );
    expect(errors).toEqual(['Unexpected failure']);
    await page.goto('/');
  });

  test('an uncaught page error still fails with a network exception configured', async ({
    page,
  }) => {
    const { other, errors } = await watchedPage(page, [LOGIN_401]);
    await Promise.all([
      other.waitForEvent('pageerror'),
      other.evaluate(() => {
        setTimeout(() => {
          throw new Error('Unexpected page failure');
        }, 0);
      }),
    ]);
    expect(errors).toEqual(['Unexpected page failure']);
    await page.goto('/');
  });

  test('matches origin, path and status exactly', async ({ page }) => {
    const text =
      'Failed to load resource: the server responded with a status of 401 (Unauthorized)';
    const allowed = [LOGIN_401];
    expect(
      isExpectedNetworkError(
        { text, url: 'http://localhost:3000/api/auth/login?x=1' },
        allowed,
      ),
    ).toBe(true);
    for (const url of [
      'http://localhost:3000/api/auth/login/extra',
      'http://localhost:3000/api/auth/logins',
      'https://evil.example/api/auth/login',
      'not a url',
    ]) {
      expect(isExpectedNetworkError({ text, url }, allowed)).toBe(false);
    }
    expect(
      isExpectedNetworkError(
        {
          text: 'Uncaught Error: status of 401',
          url: 'http://localhost:3000/api/auth/login',
        },
        allowed,
      ),
    ).toBe(false);
    expect(
      isExpectedNetworkError(
        { text, url: 'http://localhost:3000/api/auth/login' },
        [],
      ),
    ).toBe(false);
    await page.goto('/');
  });

  test.describe('network exceptions coexist with the FE-51 error guard', () => {
    test.use({ role: 'user', expectedNetworkErrors: [LOGIN_401] });

    test('allows the declared response and one armed render failure, then recovers', async ({
      page,
      expectedError,
    }) => {
      await page.goto('/dev/error');
      await expect(
        page.getByRole('heading', { name: 'Error recovery test' }),
      ).toBeVisible();
      expectedError.expectNext();
      await causeConsoleError(page, async () =>
        expect(await browserFetch(page, '/api/auth/login', UNKNOWN_USER)).toBe(
          401,
        ),
      );
      expect(expectedError.pending).toBe(1);
      await page.getByRole('button', { name: 'Trigger test error' }).click();
      await expect(
        page.getByRole('heading', { name: 'Something went wrong' }),
      ).toBeVisible();
      expect(expectedError.pending).toBe(0);
      await page.getByRole('button', { name: 'Try again' }).click();
      await expect(
        page.getByRole('heading', { name: 'Error recovery test' }),
      ).toBeVisible();
    });
  });
});

test.describe('the pageChecks fixture honours test.use', () => {
  test.use({ expectedNetworkErrors: [LOGIN_401] });

  test('a declared 401 on the checked page passes the console gate', async ({
    page,
  }) => {
    await page.goto('/');
    await causeConsoleError(page, async () =>
      expect(await browserFetch(page, '/api/auth/login', UNKNOWN_USER)).toBe(
        401,
      ),
    );
  });
});

test.describe('console gate: anchored RegExp, method, and required matching', () => {
  test('a RegExp entry matches only the intended path and origin', async ({
    page,
  }) => {
    await page.goto('/');
    const { other, errors } = await watchedPage(page, [REGEX_PROBE_404]);
    try {
      await other.route('**/api/__console-gate-regex-probe/**', (route) =>
        route.fulfill({ status: 404, body: 'Not found' }),
      );
      await causeConsoleError(other, async () =>
        expect(
          await browserFetch(
            other,
            '/api/__console-gate-regex-probe/6736f0b2c5a1b2c3d4e5f699?preview=1',
          ),
        ).toBe(404),
      );
      expect(errors).toEqual([]);
    } finally {
      await other.close();
    }
  });

  test('a RegExp entry still fails on a non-matching path with the same status', async ({
    page,
  }) => {
    await page.goto('/');
    const { other, errors } = await watchedPage(page, [REGEX_PROBE_404]);
    try {
      await other.route('**/api/__console-gate-regex-probe/**', (route) =>
        route.fulfill({ status: 404, body: 'Not found' }),
      );
      await causeConsoleError(other, async () =>
        expect(
          await browserFetch(
            other,
            '/api/__console-gate-regex-probe/6736f0b2c5a1b2c3d4e5f699/extra',
          ),
        ).toBe(404),
      );
      expect(errors).toHaveLength(1);
      expect(errors[0]).toContain('status of 404');
    } finally {
      await other.close();
    }
  });

  test('a RegExp entry fails when the status differs on the matching path', async ({
    page,
  }) => {
    const loginPattern: ExpectedNetworkError = {
      url: /^\/api\/auth\/login$/,
      method: 'POST',
      status: 401,
    };
    const { other, errors } = await watchedPage(page, [loginPattern]);
    await causeConsoleError(other, async () =>
      expect(await browserFetch(other, '/api/auth/login', {})).toBe(400),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('status of 400');
    await other.close();
    await page.goto('/');
  });

  test('an entry with method allows the declared method and fails when a different method triggers the same URL and status', async ({
    page,
  }) => {
    const postProbe404: ExpectedNetworkError = {
      url: /^\/api\/__console-gate-probe\/[a-f0-9]{24}$/,
      method: 'POST',
      status: 404,
    };
    const { other, errors } = await watchedPage(page, [postProbe404]);
    await other.route('**/api/__console-gate-probe/*', (route) =>
      route.fulfill({ status: 404, body: 'Not found' }),
    );

    await causeConsoleError(other, async () =>
      expect(
        await browserFetch(
          other,
          '/api/__console-gate-probe/6736f0b2c5a1b2c3d4e5f699',
          {},
          'POST',
        ),
      ).toBe(404),
    );
    expect(errors).toEqual([]);

    await causeConsoleError(other, async () =>
      expect(
        await browserFetch(
          other,
          '/api/__console-gate-probe/6736f0b2c5a1b2c3d4e5f699',
          undefined,
          'GET',
        ),
      ).toBe(404),
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('status of 404');

    // Without a matching recorded failure, an entry requiring `method` does not match.
    const text =
      'Failed to load resource: the server responded with a status of 404 (Not Found)';
    expect(
      isExpectedNetworkError(
        {
          text,
          url: 'http://localhost:3000/api/__console-gate-probe/6736f0b2c5a1b2c3d4e5f699',
        },
        [postProbe404],
      ),
    ).toBe(false);
    expect(
      isExpectedNetworkError(
        {
          text,
          url: 'https://evil.example/api/__console-gate-regex-probe/6736f0b2c5a1b2c3d4e5f699',
          method: 'GET',
        },
        [REGEX_PROBE_404],
      ),
    ).toBe(false);

    await other.close();
    await page.goto('/');
  });

  test('an unanchored RegExp is rejected when collection starts', async ({
    page,
  }) => {
    const other = await page.context().newPage();
    const unanchored: RegExp[] = [
      /\/api\/posts/,
      /^\/api\/posts/,
      /\/api\/posts$/,
      /^\/api\/posts|\/api\/other$/,
      /^\/api\/posts\$/,
      /^\/api\/posts$/m,
    ];
    for (const url of unanchored) {
      expect(isAnchoredPathPattern(url), String(url)).toBe(false);
      expect(() => collectConsoleErrors(other, [{ url, status: 404 }])).toThrow(
        /anchored at both ends/,
      );
    }
    expect(isAnchoredPathPattern(/^\/api\/posts\/[a-f0-9]{24}$/)).toBe(true);
    await other.close();
    await page.goto('/');
  });

  test('a required entry reports missing until a matching failure occurs', async ({
    page,
  }) => {
    const requiredRule: ExpectedNetworkError = {
      url: /^\/api\/auth\/login$/,
      method: 'POST',
      status: 401,
      required: true,
    };
    const { other, errors, missingRequired } = await watchedPage(page, [
      requiredRule,
    ]);
    expect(missingRequired()).toEqual([requiredRule]);

    await causeConsoleError(other, async () =>
      expect(await browserFetch(other, '/api/auth/login', UNKNOWN_USER)).toBe(
        401,
      ),
    );
    expect(errors).toEqual([]);
    expect(missingRequired()).toEqual([]);

    await other.close();
    await page.goto('/');
  });

  test.describe('required expectation with pageChecks fixture', () => {
    test.use({
      expectedNetworkErrors: [
        {
          url: /^\/api\/auth\/login$/,
          method: 'POST',
          status: 401,
          required: true,
        },
      ],
    });

    test('passes when the required failure occurs on the checked page', async ({
      page,
    }) => {
      await page.goto('/');
      await causeConsoleError(page, async () =>
        expect(await browserFetch(page, '/api/auth/login', UNKNOWN_USER)).toBe(
          401,
        ),
      );
    });
  });
});
