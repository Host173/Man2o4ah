import { expect, test } from '../support/fixtures';

test('the component preview passes shared responsive and accessibility checks', async ({
  page,
}) => {
  const response = await page.goto('/dev/components');
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Component preview' }),
  ).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    'content',
    /noindex/,
  );
  await page
    .getByRole('article', { name: 'No photo', exact: true })
    .click({ position: { x: 12, y: 12 } });
  await expect(page).toHaveURL(/#c-photo-card$/);
  await page.getByRole('button', { name: 'Open Dialog', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Sample dialog' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
});
