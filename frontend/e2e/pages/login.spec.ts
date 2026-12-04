import type { APIRequestContext, Page } from '@playwright/test';
import { ROLES, landingFor } from '../../src/lib/routes';
import { accounts } from '../support/accounts';
import { expect, test } from '../support/fixtures';

// Landing pages whose own page tickets are not merged yet. The browser gets a small placeholder
// there, so these tests check only where login sends each role. Remove an entry once its page exists.
const UNBUILT_LANDINGS = new Set(['/admin', '/moderator/airline']);

async function stubUnbuiltLanding(page: Page, path: string) {
  await page.route(
    (url) => url.pathname === path,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html lang="en"><head><title>Placeholder</title></head><body><main><h1>Placeholder for ${path}</h1></main></body></html>`,
      }),
  );
}

async function logIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

/** A new account of its own, so failed logins never affect the shared role accounts. */
async function registerFreshUser(request: APIRequestContext) {
  const email = `login.${crypto.randomUUID()}@example.com`;
  const password = 'Journey2027';
  const response = await request.post('/api/auth/register', {
    data: { name: 'Login Tester', email, password, acceptTerms: true },
  });
  expect(response.status(), await response.text()).toBe(201);
  return { email, password };
}

test.describe('log in page (FE-11)', () => {
  for (const role of ROLES) {
    test(`a ${role} lands on their own page`, async ({ page }) => {
      const landing = landingFor(role);
      if (UNBUILT_LANDINGS.has(landing))
        await stubUnbuiltLanding(page, landing);
      await page.goto('/login');
      await logIn(page, accounts[role].email, accounts[role].password);
      await page.waitForURL(
        (url) => url.pathname === landing && url.search === '',
      );
    });
  }

  test('a guest sent to login from a protected page returns there afterwards (ACC-10)', async ({
    page,
  }) => {
    const target = '/moderator/hotel?departuresPage=1&tag=one';
    await page.goto(target);
    await page.waitForURL(
      (url) =>
        url.pathname === '/login' && url.searchParams.get('next') === target,
    );
    const { email, password } = accounts.hotel_moderator;
    await logIn(page, email, password);
    await page.waitForURL((url) => url.pathname + url.search === target);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  });

  test('an off-site next is ignored', async ({ page }) => {
    await page.goto(`/login?next=${encodeURIComponent('https://evil.com/x')}`);
    await logIn(page, accounts.user.email, accounts.user.password);
    await page.waitForURL((url) => url.pathname === '/' && url.search === '');
    expect(new URL(page.url()).host).toBe('localhost:3000');
  });

  test('a wrong password shows one generic message and keeps the email', async ({
    page,
    request,
  }) => {
    const { email } = await registerFreshUser(request);
    await page.goto('/login?reason=action');
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'Log in to continue.',
    );
    await logIn(page, email, 'Wrong-password-1');
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      'Invalid email or password.',
    );
    await expect(page.getByLabel('Email', { exact: true })).toHaveValue(email);
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
    await expect(page).toHaveURL(/\/login\?reason=action$/);
  });

  test('a locked account shows the minutes left (ACC-05)', async ({
    page,
    request,
  }) => {
    const { email, password } = await registerFreshUser(request);
    for (let i = 1; i <= 5; i++) {
      const response = await request.post('/api/auth/login', {
        data: { email, password: `Wrong-password-${i}` },
      });
      expect(response.status()).toBe(401);
    }
    await page.goto('/login');
    // Even the right password is refused while the lock lasts.
    await logIn(page, email, password);
    await expect(page.getByRole('main').getByRole('alert')).toHaveText(
      /^Too many failed login attempts\. Try again in 1[45] minutes\.$/,
    );
    await expect(page).toHaveURL(/\/login$/);
  });

  test('the expired-session banner shows, and a guest browser never asks /auth/me or refresh', async ({
    page,
  }) => {
    const authCalls: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname === '/api/auth/me' || pathname === '/api/auth/refresh')
        authCalls.push(pathname);
    });
    await page.goto('/login?reason=expired');
    await expect(page.getByRole('main').getByRole('status')).toHaveText(
      'Your session expired. Log in again.',
    );
    await expect(
      page.getByRole('heading', { level: 1, name: 'Log in' }),
    ).toBeVisible();
    await expect(page.getByLabel('Email', { exact: true })).toBeEditable();
    expect(authCalls).toEqual([]);
  });
});

test.describe('log in page for a logged-in user', () => {
  test.use({ role: 'hotel_moderator' });

  test('is redirected by the server to their landing page before the page renders', async ({
    page,
  }) => {
    const authCalls: string[] = [];
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/auth/me')
        authCalls.push(request.url());
    });
    const response = await page.goto('/login?next=%2Fbookings');
    expect(new URL(page.url()).pathname).toBe('/moderator/hotel');
    // The 307 came from proxy.ts on the /login document request itself.
    const redirectedFrom = response?.request().redirectedFrom();
    expect(redirectedFrom && new URL(redirectedFrom.url()).pathname).toBe(
      '/login',
    );
    expect(authCalls).toEqual([]);
  });
});
