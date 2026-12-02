import { authFile } from '../support/accounts';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

test('a guest is redirected to login and the public home meets shared checks', async ({
  page,
  request,
}) => {
  // FE-11 supplies the login page; verify the real proxy redirect without requiring that future UI.
  const response = await request.get('/bookings', { maxRedirects: 0 });
  expect(response.status()).toBe(307);
  expect(new URL(response.headers().location, response.url()).pathname).toBe(
    '/login',
  );
  expect(
    new URL(response.headers().location, response.url()).searchParams.get(
      'next',
    ),
  ).toBe('/bookings');
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Travel Platform' }),
  ).toBeVisible();
});

test('the shared checker rejects an overflowing page', async ({ page }) => {
  await page.goto('/');
  const style = await page.addStyleTag({
    content: 'body { min-width: 2000px !important; }',
  });
  try {
    await expect(checkPage(page)).rejects.toThrow('Horizontal overflow');
  } finally {
    await style.evaluate((node) => node.parentNode?.removeChild(node));
  }
});

test.describe('authenticated example', () => {
  test.use({ role: 'user' });

  test('uses the role cookie state for API data helpers', async ({
    page,
    api,
    request,
  }) => {
    const me = await request.get('/api/auth/me');
    expect(await me.json()).toMatchObject({ role: 'user' });
    const post = await api.createPost({
      title: `Browser example ${crypto.randomUUID()}`,
      body: 'Created through the real API, on the in-memory database.',
      status: 'draft',
    });
    expect(post).toHaveProperty('_id');
    await page.goto('/');
  });
});

test('all role states contain working cookies', async ({
  playwright,
  page,
}) => {
  for (const role of [
    'user',
    'admin',
    'airline_moderator',
    'hotel_moderator',
  ] as const) {
    const context = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const response = await context.get('/api/auth/me');
      expect(response.status()).toBe(200);
      expect(await response.json()).toMatchObject({ role });
    } finally {
      await context.dispose();
    }
  }
  await page.goto('/');
});
