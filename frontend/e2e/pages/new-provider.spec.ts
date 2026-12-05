import type { Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

test.describe('admin new provider page', () => {
  test.use({ role: 'admin' });

  test('redirects missing/invalid type to airline, switches forms discarding data, and creates an airline on double-click', async ({
    page,
  }) => {
    await page.goto('/admin/providers/new');
    await expect(page).toHaveURL('/admin/providers/new?type=airline');

    await page.goto('/admin/providers/new?type=invalid');
    await expect(page).toHaveURL('/admin/providers/new?type=airline');

    const typeNav = page.getByRole('navigation', { name: 'Provider type' });
    await expect(
      typeNav.getByRole('link', { name: 'Airline', exact: true }),
    ).toHaveAttribute('aria-current', 'page');

    // Type something, switch to Hotel, switch back -> discarded
    await page.getByLabel(/Airline name/).fill('Temp Airline');
    await typeNav.getByRole('link', { name: 'Hotel', exact: true }).click();
    await expect(page).toHaveURL('/admin/providers/new?type=hotel');
    await expect(
      typeNav.getByRole('link', { name: 'Hotel', exact: true }),
    ).toHaveAttribute('aria-current', 'page');

    await typeNav.getByRole('link', { name: 'Airline', exact: true }).click();
    await expect(page).toHaveURL('/admin/providers/new?type=airline');
    await expect(page.getByLabel(/Airline name/)).toHaveValue('');

    // Create airline with lowercase code -> uppercased, trimmed name, double-click sends 1 POST
    const suffix = crypto.randomUUID().slice(0, 5);
    const code = `f${Math.floor(10 + Math.random() * 89)}`.toLowerCase();
    let postCalls = 0;
    let sentPayload: Record<string, unknown> | null = null;
    let createdId = '';

    await page.route('**/api/airlines', async (route) => {
      if (route.request().method() === 'POST') {
        postCalls += 1;
        sentPayload = route.request().postDataJSON() as Record<string, unknown>;
        await new Promise((r) => setTimeout(r, 150));
        const res = await route.fetch();
        const body = (await res.json()) as Schemas['AirlineResponseDto'];
        createdId = body._id;
        await route.fulfill({ response: res, json: body });
        return;
      }
      await route.continue();
    });

    await page.getByLabel(/Airline name/).fill(`  FE44 Air ${suffix}  `);
    const codeInput = page.getByLabel(/Airline code/);
    await codeInput.fill(code);
    await expect(codeInput).toHaveValue(code.toUpperCase());

    await checkPage(page);

    const submitBtn = page.getByRole('button', {
      name: 'Create airline',
      exact: true,
    });
    await submitBtn.dblclick();

    await expect(
      page.getByRole('heading', { name: `FE44 Air ${suffix} created` }),
    ).toBeVisible();
    expect(postCalls).toBe(1);
    expect(sentPayload).toEqual({
      name: `FE44 Air ${suffix}`,
      code: code.toUpperCase(),
    });

    await expect(
      page.getByRole('link', { name: 'Add its moderator', exact: true }),
    ).toHaveAttribute(
      'href',
      `/admin/accounts/new-moderator?type=airline&providerId=${createdId}`,
    );
    await expect(
      page
        .locator('section')
        .getByRole('link', { name: 'Back to providers', exact: true }),
    ).toHaveAttribute('href', '/admin/providers');
  });

  test('creates a hotel without countryCode or starRating when not rated', async ({
    page,
  }) => {
    const suffix = crypto.randomUUID().slice(0, 6);
    let sentPayload: Record<string, unknown> | null = null;
    let createdId = '';

    await page.route('**/api/hotels', async (route) => {
      if (route.request().method() === 'POST') {
        sentPayload = route.request().postDataJSON() as Record<string, unknown>;
        const res = await route.fetch();
        const body = (await res.json()) as Schemas['HotelProfileResponseDto'];
        createdId = body._id;
        await route.fulfill({ response: res, json: body });
        return;
      }
      await route.continue();
    });

    await page.goto('/admin/providers/new?type=hotel');
    await expect(
      page.getByLabel('City').locator('option', { hasText: 'Cairo (Egypt)' }),
    ).toHaveCount(1);

    await checkPage(page);

    await page.getByLabel(/Hotel name/).fill(`  FE44 Hotel ${suffix}  `);
    await page.getByLabel(/Address/).fill('  15 Zamalek St  ');
    await page.getByLabel('City').selectOption('cairo');

    await page
      .getByRole('button', { name: 'Create hotel', exact: true })
      .click();

    await expect(
      page.getByRole('heading', { name: `FE44 Hotel ${suffix} created` }),
    ).toBeVisible();
    expect(sentPayload).toEqual({
      name: `FE44 Hotel ${suffix}`,
      address: '15 Zamalek St',
      cityId: 'cairo',
    });
    expect(sentPayload).not.toHaveProperty('countryCode');
    expect(sentPayload).not.toHaveProperty('starRating');

    await expect(
      page.getByRole('link', { name: 'Add its moderator', exact: true }),
    ).toHaveAttribute(
      'href',
      `/admin/accounts/new-moderator?type=hotel&providerId=${createdId}`,
    );
  });

  test('validates airline and hotel fields on the client', async ({ page }) => {
    await page.goto('/admin/providers/new?type=airline');

    // Empty airline submit
    await page
      .getByRole('button', { name: 'Create airline', exact: true })
      .click();
    await expect(page.getByText('Airline name is required.')).toBeVisible();
    await expect(
      page.getByText(
        'Airline code must be 2 or 3 letters or numbers (A–Z, 0–9).',
      ),
    ).toBeVisible();

    // 101-char name and invalid code lengths/chars
    await page.getByLabel(/Airline name/).fill('a'.repeat(101));
    await page.getByLabel(/Airline code/).fill('A');
    await page
      .getByRole('button', { name: 'Create airline', exact: true })
      .click();
    await expect(
      page.getByText('Airline name must be 100 characters or fewer.'),
    ).toBeVisible();
    await expect(
      page.getByText(
        'Airline code must be 2 or 3 letters or numbers (A–Z, 0–9).',
      ),
    ).toBeVisible();

    await page.getByLabel(/Airline code/).fill('ABCD');
    await page
      .getByRole('button', { name: 'Create airline', exact: true })
      .click();
    await expect(
      page.getByText(
        'Airline code must be 2 or 3 letters or numbers (A–Z, 0–9).',
      ),
    ).toBeVisible();

    await page.getByLabel(/Airline code/).fill('A!');
    await page
      .getByRole('button', { name: 'Create airline', exact: true })
      .click();
    await expect(
      page.getByText(
        'Airline code must be 2 or 3 letters or numbers (A–Z, 0–9).',
      ),
    ).toBeVisible();

    await checkPage(page);

    // Hotel client validation
    await page.goto('/admin/providers/new?type=hotel');
    await page.getByLabel(/Hotel name/).fill('Valid Hotel');
    await page.getByLabel(/Address/).fill('a'.repeat(301));
    await page
      .getByRole('button', { name: 'Create hotel', exact: true })
      .click();
    await expect(
      page.getByText('Address must be 300 characters or fewer.'),
    ).toBeVisible();
    await expect(page.getByText('Select a city.')).toBeVisible();
  });

  test('handles duplicate airline code (409), 400 VALIDATION_FAILED details, and 500 errors keeping data', async ({
    page,
    browser,
  }) => {
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('admin'),
    });
    const errPage = await context.newPage();

    try {
      let attempt = 0;
      await errPage.route('**/api/airlines', async (route) => {
        if (route.request().method() === 'POST') {
          attempt += 1;
          if (attempt === 1) {
            await route.fulfill({
              status: 409,
              contentType: 'application/json',
              body: JSON.stringify({
                statusCode: 409,
                code: 'CONFLICT',
                message: 'An airline with this code already exists',
              }),
            });
            return;
          }
          if (attempt === 2) {
            await route.fulfill({
              status: 400,
              contentType: 'application/json',
              body: JSON.stringify({
                statusCode: 400,
                code: 'VALIDATION_FAILED',
                message: 'Validation failed',
                details: [{ field: 'name', message: 'Name rejected' }],
              }),
            });
            return;
          }
          if (attempt === 3) {
            await route.fulfill({
              status: 500,
              contentType: 'application/json',
              body: JSON.stringify({
                statusCode: 500,
                code: 'INTERNAL_ERROR',
                message: 'Unexpected server failure',
              }),
            });
            return;
          }
        }
        await route.continue();
      });

      await errPage.goto('/admin/providers/new?type=airline');
      await errPage.getByLabel(/Airline name/).fill('Test Air');
      await errPage.getByLabel(/Airline code/).fill('CA');
      await errPage
        .getByRole('button', { name: 'Create airline', exact: true })
        .click();

      // 409 mapped to code field, data kept, no success panel
      await expect(
        errPage.getByText('An airline with this code already exists'),
      ).toBeVisible();
      await expect(errPage.getByLabel(/Airline name/)).toHaveValue('Test Air');
      await expect(errPage.getByLabel(/Airline code/)).toHaveValue('CA');
      await checkPage(errPage);

      // 400 VALIDATION_FAILED mapped to name
      const freshCode = `X${Math.floor(10 + Math.random() * 89)}`;
      await errPage.getByLabel(/Airline code/).fill(freshCode);
      await errPage
        .getByRole('button', { name: 'Create airline', exact: true })
        .click();
      await expect(errPage.getByText('Name rejected')).toBeVisible();

      // 500 inline form error keeping data
      await errPage
        .getByRole('button', { name: 'Create airline', exact: true })
        .click();
      await expect(
        errPage.getByText('Unexpected server failure'),
      ).toBeVisible();
      await expect(errPage.getByLabel(/Airline name/)).toHaveValue('Test Air');

      // 4th submit succeeds against real backend
      await errPage
        .getByRole('button', { name: 'Create airline', exact: true })
        .click();
      await expect(
        errPage.getByRole('heading', { name: 'Test Air created' }),
      ).toBeVisible();

      await page.goto('/admin/providers/new?type=airline');
    } finally {
      await context.close();
    }
  });
});

test('guests are redirected to login and non-admin roles get no-access', async ({
  browser,
  request,
  page,
}) => {
  const guest = await request.get('/admin/providers/new?type=hotel', {
    maxRedirects: 0,
  });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe(
    '/admin/providers/new?type=hotel',
  );

  for (const role of ['user', 'airline_moderator', 'hotel_moderator'] as const) {
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const rolePage = await context.newPage();
      await rolePage.goto('/admin/providers/new?type=airline');
      await expect(rolePage).toHaveURL(/\/no-access$/);
      await expect(
        rolePage.getByRole('heading', { name: 'New provider', exact: true }),
      ).toHaveCount(0);
    } finally {
      await context.close();
    }
  }

  await page.goto('/');
});
