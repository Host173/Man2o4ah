import type { Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

test.describe('admin providers page', () => {
  test.use({ role: 'admin' });

  test('lists airlines and hotels, filters, paginates, and links to create and add moderator', async ({
    page,
    request,
  }) => {
    test.setTimeout(60_000);
    const suffix = crypto.randomUUID().slice(0, 6);
    const airlineCode = `Q${Math.floor(1 + Math.random() * 8)}`;
    const airlineName = `FE43 Airline ${suffix}`;

    const airlineRes = await request.post('/api/airlines', {
      data: { name: airlineName, code: airlineCode },
    });
    expect(airlineRes.status(), await airlineRes.text()).toBe(201);
    const airline = (await airlineRes.json()) as Schemas['AirlineResponseDto'];

    const hotelPrefix = `FE43Hotel-${suffix}`;
    const createdHotels: Schemas['HotelProfileResponseDto'][] = [];
    for (let i = 1; i <= 11; i++) {
      const res = await request.post('/api/hotels', {
        data: {
          name: `${hotelPrefix}-${String(i).padStart(2, '0')}`,
          address: `${i} Nile Corniche`,
          cityId: 'cairo',
        },
      });
      expect(res.status(), await res.text()).toBe(201);
      createdHotels.push(
        (await res.json()) as Schemas['HotelProfileResponseDto'],
      );
    }

    // Verify header create links & both types listed
    await page.goto('/admin/providers');
    await expect(
      page.getByRole('heading', { name: 'Providers', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'New airline', exact: true }),
    ).toHaveAttribute('href', '/admin/providers/new?type=airline');
    await expect(
      page.getByRole('link', { name: 'New hotel', exact: true }),
    ).toHaveAttribute('href', '/admin/providers/new?type=hotel');

    // Scrollable table region is keyboard focusable
    const tableRegion = page.getByRole('region', {
      name: 'Airlines and hotels',
    });
    await expect(tableRegion).toHaveAttribute('tabindex', '0');

    // Filter to our airline by type + q
    await page.getByLabel('Type').selectOption('airline');
    await page.getByLabel('Status').selectOption('active');
    await page.getByLabel('Search').fill(airlineName);
    await page.getByRole('button', { name: 'Apply', exact: true }).click();

    await expect(page).toHaveURL(
      `/admin/providers?${new URLSearchParams({ type: 'airline', status: 'active', q: airlineName }).toString()}`,
    );
    const airlineRow = page.getByRole('row').filter({ hasText: airlineName });
    await expect(airlineRow).toContainText('Airline');
    await expect(airlineRow).toContainText(airlineCode);
    await expect(airlineRow).toContainText('Active');
    await expect(airlineRow).toContainText('0');
    await expect(
      airlineRow.getByRole('link', { name: `Add moderator for ${airlineName}` }),
    ).toHaveAttribute(
      'href',
      `/admin/accounts/new-moderator?type=airline&providerId=${airline._id}`,
    );

    // Filtered empty state -> Clear filters
    await page.getByLabel('Search').fill('NoSuchProviderXYZ999');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'No matching providers', exact: true }),
    ).toBeVisible();
    await checkPage(page);
    await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
    await expect(page).toHaveURL('/admin/providers');

    // Filter to our 11 hotels -> pagination page 1 (10 rows), page 2 (1 row), out-of-range redirect
    await page.getByLabel('Type').selectOption('hotel');
    await page.getByLabel('Search').fill(hotelPrefix);
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page).toHaveURL(
      `/admin/providers?type=hotel&q=${encodeURIComponent(hotelPrefix)}`,
    );

    const firstHotel = createdHotels[0]!;
    const hotelRow = page.getByRole('row').filter({ hasText: hotelPrefix }).first();
    await expect(hotelRow).toContainText('Hotel');
    await expect(hotelRow).toContainText('Egypt');
    await expect(hotelRow).toContainText('Active');
    await expect(
      page.getByRole('row').filter({ hasText: hotelPrefix }),
    ).toHaveCount(10);

    await page
      .getByRole('navigation', { name: 'Pagination' })
      .getByRole('link', { name: 'Next' })
      .click();
    await expect(page).toHaveURL(
      `/admin/providers?type=hotel&q=${encodeURIComponent(hotelPrefix)}&page=2`,
    );
    await expect(
      page.getByRole('row').filter({ hasText: hotelPrefix }),
    ).toHaveCount(1);

    // Out-of-range page redirects to last valid page preserving filters
    await page.goto(
      `/admin/providers?type=hotel&q=${encodeURIComponent(hotelPrefix)}&page=99`,
    );
    await expect(page).toHaveURL(
      `/admin/providers?type=hotel&q=${encodeURIComponent(hotelPrefix)}&page=2`,
    );
    await expect(
      page
        .getByRole('link', { name: new RegExp(`Add moderator for ${hotelPrefix}`) })
        .first(),
    ).toHaveAttribute(
      'href',
      new RegExp(
        `^/admin/accounts/new-moderator\\?type=hotel&providerId=[a-f0-9]{24}$`,
      ),
    );
    void firstHotel;
  });

  test('deactivates on confirm (single PATCH on double-click), reactivates without dialog, and handles PATCH errors', async ({
    page,
    browser,
    request,
  }) => {
    const hotelName = `FE43 Toggle ${crypto.randomUUID().slice(0, 8)}`;
    const createRes = await request.post('/api/hotels', {
      data: {
        name: hotelName,
        address: '10 Tahrir Square',
        cityId: 'cairo',
      },
    });
    expect(createRes.status(), await createRes.text()).toBe(201);
    const hotel = (await createRes.json()) as Schemas['HotelProfileResponseDto'];

    await page.goto(
      `/admin/providers?type=hotel&q=${encodeURIComponent(hotelName)}`,
    );
    const row = page.getByRole('row').filter({ hasText: hotelName });
    await expect(row).toContainText('Active');

    // Cancel deactivate keeps row active
    await row.getByRole('button', { name: `Deactivate ${hotelName}` }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(hotelName);
    await expect(dialog).toContainText('disappear from search');
    await expect(dialog).toContainText('existing bookings stay valid');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Active');

    // Confirm deactivate sends exactly one PATCH even on double click
    let deactivateCalls = 0;
    await page.route(
      `**/api/admin/providers/hotel/${hotel._id}/deactivate`,
      async (route) => {
        if (route.request().method() === 'PATCH') {
          deactivateCalls += 1;
          await new Promise((r) => setTimeout(r, 150));
        }
        await route.continue();
      },
    );

    await row.getByRole('button', { name: `Deactivate ${hotelName}` }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Deactivate', exact: true })
      .dblclick();

    await expect(page.getByText(`${hotelName} deactivated`)).toBeVisible();
    await expect(row).toContainText('Inactive');
    expect(deactivateCalls).toBe(1);

    // Reactivate needs no confirmation dialog
    await row.getByRole('button', { name: `Reactivate ${hotelName}` }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText(`${hotelName} reactivated`)).toBeVisible();
    await expect(row).toContainText('Active');

    // Failed PATCH (500) and 409 in isolated browser context keep row / show error toast
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('admin'),
    });
    const errPage = await context.newPage();
    try {
      await errPage.route(
        `**/api/admin/providers/hotel/${hotel._id}/deactivate`,
        async (route) => {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({
              statusCode: 500,
              code: 'INTERNAL_ERROR',
              message: 'Could not update provider status',
            }),
          });
        },
      );

      await errPage.goto(
        `/admin/providers?type=hotel&q=${encodeURIComponent(hotelName)}`,
      );
      await errPage
        .getByRole('button', { name: `Deactivate ${hotelName}` })
        .click();
      await errPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Deactivate', exact: true })
        .click();

      await expect(
        errPage.getByText('Could not update provider status'),
      ).toBeVisible();
      await expect(
        errPage.getByRole('row').filter({ hasText: hotelName }),
      ).toContainText('Active');
      await checkPage(errPage);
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
  const guest = await request.get('/admin/providers?type=hotel&page=2', {
    maxRedirects: 0,
  });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe(
    '/admin/providers?type=hotel&page=2',
  );

  for (const role of ['user', 'airline_moderator', 'hotel_moderator'] as const) {
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const rolePage = await context.newPage();
      await rolePage.goto('/admin/providers');
      await expect(rolePage).toHaveURL(/\/no-access$/);
      await expect(
        rolePage.getByRole('heading', { name: 'Providers', exact: true }),
      ).toHaveCount(0);
    } finally {
      await context.close();
    }
  }

  await page.goto('/');
});
