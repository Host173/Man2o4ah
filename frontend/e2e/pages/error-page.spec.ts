import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

test.use({ role: 'user' });

test('a thrown render error shows safe UI and Try again recovers at the same URL', async ({
  page,
  expectedError,
}) => {
  await page.goto('/dev/error?keep=criteria');
  await expect(
    page.getByRole('heading', { name: 'Error recovery test' }),
  ).toBeVisible();
  expectedError.expectNext();
  await page.getByRole('button', { name: 'Trigger test error' }).click();
  await expect(
    page.getByRole('heading', { name: 'Something went wrong' }),
  ).toBeVisible();
  await expect(page.getByRole('main')).not.toContainText(
    /FE-51|stack|Error:|digest/i,
  );
  await expect(
    page.getByRole('link', { name: 'Back to Home' }),
  ).toHaveAttribute('href', '/');
  await expect(page).toHaveURL('/dev/error?keep=criteria');
  await checkPage(page);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(
    page.getByRole('heading', { name: 'Error recovery test' }),
  ).toBeVisible();
  await expect(page).toHaveURL('/dev/error?keep=criteria');
});

test('the error screen has a working way home', async ({
  page,
  expectedError,
}) => {
  await page.goto('/dev/error');
  expectedError.expectNext();
  await page.getByRole('button', { name: 'Trigger test error' }).click();
  await expect(
    page.getByRole('heading', { name: 'Something went wrong' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Back to Home' }).click();
  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('heading', { name: 'Travel Platform' }),
  ).toBeVisible();
});
