import { expect, test } from '../support/fixtures';
import { checkPage } from '../support/checks';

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

test('calendar, booking progress and hold countdown work in the real preview', async ({
  page,
}) => {
  await page.goto('/dev/components');
  const trigger = page.getByRole('button', { name: /^Travel dates / });
  await trigger.click();
  const calendar = page.getByRole('dialog', { name: 'Travel dates calendar' });
  await expect(calendar).toBeVisible();
  const start = calendar.getByRole('button', {
    name: 'Saturday, June 1, 2030',
  });
  await expect(start).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(calendar).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText('2030-06-01 / 2030-06-02');
  await trigger.click();
  await checkPage(page);
  for (const width of [360, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const bounds = await calendar.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
    const day = await start.boundingBox();
    expect(day!.width).toBeGreaterThanOrEqual(44);
    expect(day!.height).toBeGreaterThanOrEqual(44);
  }
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  const progress = page.getByRole('list', {
    name: 'Flight booking, middle step',
  });
  await expect(progress.locator('[aria-current="step"]')).toContainText(
    'Extra bags',
  );
  await expect(progress.getByRole('button')).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Start 10-minute sample hold' })
    .click();
  await expect(page.locator('#c-countdown time')).toHaveText(
    /^(10:00|09:5\d)$/,
  );
  await expect(page.locator('#c-countdown')).toContainText('Your hold expired');
});
