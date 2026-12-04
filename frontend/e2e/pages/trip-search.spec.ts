import type { Page } from '@playwright/test';
import { expect, test } from '../support/fixtures';

test.use({ role: 'user' });

const PREVIEW = '/dev/components/trip-search';

/** `YYYY-MM-DD`, `days` after the browser's local today. */
async function localDate(page: Page, days: number): Promise<string> {
  return page.evaluate((offset) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, days);
}

/** The flight results page is FE-02's; until it exists, answer its URL with a stub page. */
async function stubResultsPage(page: Page) {
  await page.route(/\/flights\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html><html lang="en"><title>Flights</title><main><h1>Flights</h1></main></html>',
    }),
  );
}

async function chooseAirport(
  page: Page,
  field: string,
  typed: string,
  code: string,
) {
  const form = page.getByRole('form', { name: 'Search flights' }).first();
  await form.getByRole('combobox', { name: field }).fill(typed);
  await form.getByRole('option', { name: new RegExp(`^${code} `) }).click();
}

test('a round-trip search pushes the full URL and is remembered', async ({
  page,
}) => {
  await stubResultsPage(page);
  await page.goto(PREVIEW);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Trip search preview' }),
  ).toBeVisible();
  const form = page.getByRole('form', { name: 'Search flights' }).first();

  await chooseAirport(page, 'From', 'ca', 'CAI');
  await chooseAirport(page, 'To', 'dx', 'DXB');

  // Keyboard only: focus starts on today, two weeks down, then one more week.
  await form.getByRole('button', { name: /Depart – Return/ }).click();
  await expect(
    page.getByRole('dialog', { name: 'Choose depart and return dates' }),
  ).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeHidden();

  await form.getByRole('button', { name: /Travellers/ }).click();
  await page.getByRole('button', { name: 'Add an adult' }).click();
  await page.getByRole('button', { name: 'Add a child' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(
    form.getByRole('button', { name: /Travellers/ }),
  ).toHaveAccessibleName('Travellers 2 adults, 1 child');

  const depart = await localDate(page, 14);
  const ret = await localDate(page, 21);
  await form.getByRole('button', { name: 'Search flights' }).click();
  await page.waitForURL(
    (url) =>
      url.pathname === '/flights' &&
      url.search ===
        `?from=CAI&to=DXB&depart=${depart}&return=${ret}&adults=2&children=1&infants=0`,
  );

  // Back on the preview, the shared page checks run there and the search is listed.
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`${PREVIEW}$`));
  await expect(page.getByRole('link', { name: /^CAI → DXB · / })).toBeVisible();
});

test('a one-way search from and to the same airport shows the error and stays', async ({
  page,
}) => {
  await stubResultsPage(page);
  await page.goto(PREVIEW);
  const form = page.getByRole('form', { name: 'Search flights' }).first();
  await chooseAirport(page, 'From', 'ca', 'CAI');
  await chooseAirport(page, 'To', 'cai', 'CAI');
  await form.getByLabel('Trip').selectOption('One way');
  await form.getByRole('button', { name: /^Depart/ }).click();
  await page.keyboard.press('Enter');
  await form.getByRole('button', { name: 'Search flights' }).click();
  await expect(form.getByRole('alert')).toHaveText(
    'Departure and arrival must be different airports',
  );
  await expect(form.getByRole('combobox', { name: 'To' })).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`${PREVIEW}$`));
});

test('at 375px the hero form stacks its fields', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto(PREVIEW);
  const form = page.getByRole('form', { name: 'Search flights' }).first();
  const from = await form.getByRole('combobox', { name: 'From' }).boundingBox();
  const to = await form.getByRole('combobox', { name: 'To' }).boundingBox();
  const box = await form.boundingBox();
  expect(from && to && box).toBeTruthy();
  expect(to!.y).toBeGreaterThan(from!.y + from!.height);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  expect(from!.width).toBeGreaterThan(box!.width * 0.8);
});
