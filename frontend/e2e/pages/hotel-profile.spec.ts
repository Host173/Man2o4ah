import type { Me, Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);
const png = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });

test.describe('hotel profile', () => {
  test.use({ role: 'hotel_moderator' });

  test('saves description, uploads five photos, refuses a sixth and confirms removal', async ({
    page,
    request,
  }) => {
    const meResponse = await request.get('/api/auth/me');
    expect(meResponse.status()).toBe(200);
    const me: Me = await meResponse.json();
    if (me.moderatorOf?.providerType !== 'hotel')
      throw new Error('Expected assigned hotel');
    const hotelId = me.moderatorOf.providerId;
    const path = `/api/hotels/${hotelId}`;
    const before = await request.get(path);
    expect(before.status()).toBe(200);
    const original: Schemas['HotelProfileResponseDto'] = await before.json();

    await page.goto('/moderator/hotel/profile');
    await expect(page).toHaveTitle('Hotel profile | Voyara');
    await expect(
      page.getByRole('heading', { name: 'Hotel profile', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Hotel profile', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    const description = `Profile updated ${crypto.randomUUID()}`;
    await page.getByLabel('Description', { exact: true }).fill(description);
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Hotel profile saved')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Description', { exact: true })).toHaveValue(
      description,
    );

    // Photo refreshes must not discard unsaved profile edits.
    await page
      .getByLabel('Description', { exact: true })
      .fill('Unsaved description');
    const uploads: string[] = [];
    page.on('request', (request) => {
      if (
        request.method() === 'POST' &&
        new URL(request.url()).pathname === `${path}/photos`
      )
        uploads.push(request.url());
    });
    const input = page.locator('input[type="file"]');
    const images = page
      .getByRole('list', { name: 'Hotel photos: images' })
      .getByRole('img', { name: /^Hotel photo \d+$/ });
    for (let count = original.photos.length; count < 5; count++) {
      await input.setInputFiles(png(`hotel-${count + 1}.png`));
      await expect(images).toHaveCount(count + 1);
    }
    await expect(page.getByLabel('Description', { exact: true })).toHaveValue(
      'Unsaved description',
    );
    await expect(
      page.getByRole('button', { name: /^Hotel photos:/ }),
    ).toHaveAttribute('aria-disabled', 'true');
    await expect(
      page.getByText("You've added the maximum of 5 images."),
    ).toBeVisible();
    await input.setInputFiles(png('sixth.png'));
    expect(uploads).toHaveLength(5 - original.photos.length);
    await expect(images).toHaveCount(5);
    const stored = await request.get(path);
    expect(stored.status()).toBe(200);
    expect(
      ((await stored.json()) as Schemas['HotelProfileResponseDto']).photos,
    ).toHaveLength(5);
    await checkPage(page);

    await page
      .getByRole('button', { name: 'Open image 1 of 5: Hotel photo 1' })
      .click();
    const preview = page.getByRole('dialog', { name: 'Hotel photo preview' });
    await expect(
      preview.getByRole('img', { name: 'Hotel photo 1' }),
    ).toBeVisible();
    await preview.getByRole('button', { name: 'Close', exact: true }).click();

    await page
      .getByRole('button', { name: 'Remove image 5', exact: true })
      .click();
    const confirm = page.getByRole('dialog', { name: 'Remove this image?' });
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(images).toHaveCount(5);
    await page
      .getByRole('button', { name: 'Remove image 5', exact: true })
      .click();
    await confirm.getByRole('button', { name: 'Remove', exact: true }).click();
    await expect(page.getByText('Image removed')).toBeVisible();
    await expect(images).toHaveCount(4);
    await expect(
      page.getByRole('button', { name: /^Hotel photos:/ }),
    ).not.toHaveAttribute('aria-disabled', 'true');
    await page.reload();
    await expect(images).toHaveCount(4);
    await expect(page.getByLabel('Description', { exact: true })).toHaveValue(
      description,
    );
    await page.getByRole('link', { name: 'Back to dashboard' }).click();
    await expect(
      page.getByRole('heading', { name: 'Hotel dashboard' }),
    ).toBeVisible();
    await expect(page).toHaveTitle('Hotel dashboard | Voyara');
  });
});

test('only hotel moderators can open the profile page', async ({
  page,
  request,
  playwright,
}) => {
  const guest = await request.get('/moderator/hotel/profile', {
    maxRedirects: 0,
  });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/moderator/hotel/profile');
  for (const role of ['user', 'admin', 'airline_moderator'] as const) {
    const context = await playwright.request.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const response = await context.get('/moderator/hotel/profile', {
        maxRedirects: 0,
      });
      expect(response.status()).toBe(307);
      expect(
        new URL(response.headers().location, response.url()).pathname,
      ).toBe('/no-access');
      expect(await response.text()).not.toContain('Edit hotel details');
    } finally {
      await context.dispose();
    }
  }
  await page.goto('/');
});
