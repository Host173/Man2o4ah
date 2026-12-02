import { expect, test } from '../support/fixtures';

// A real 1x1 PNG (the server checks the file's first bytes, not only its type).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const png = (name: string) => ({
  name,
  mimeType: 'image/png',
  buffer: PNG,
});

test.use({ role: 'user' });

test('upload, validate, reach the limit, remove and browse the gallery', async ({
  page,
  api,
}) => {
  const post = await api.createPost({
    title: `Image uploader ${crypto.randomUUID()}`,
    body: 'A draft post for the image uploader preview.',
    status: 'draft',
  });

  const uploadRequests: string[] = [];
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      /^\/api\/posts\/[^/]+\/images$/.test(new URL(request.url()).pathname)
    ) {
      uploadRequests.push(request.url());
    }
  });

  await page.goto(`/dev/components/images?postId=${post._id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Image components' }),
  ).toBeVisible();

  const zone = page.getByRole('button', { name: /^Post images/ });
  // The first uploader is the post's; the second (logo) is local only.
  const input = page.locator('input[type="file"]').first();
  // Saved images only: a pending upload is also a list item, but its preview has no alt text.
  const images = page
    .getByRole('list', { name: 'Post images: images' })
    .getByRole('img', { name: /^Post image \d+$/ });
  await expect(zone).toBeVisible();

  // A valid PNG: one upload request, then a thumbnail.
  await input.setInputFiles(png('first.png'));
  await expect(images).toHaveCount(1);
  expect(uploadRequests).toHaveLength(1);

  // Add PNGs until there are 5.
  for (let n = 2; n <= 5; n += 1) {
    await input.setInputFiles(png(`image-${n}.png`));
    await expect(images).toHaveCount(n);
  }
  expect(uploadRequests).toHaveLength(5);
  await expect(zone).toHaveAttribute('aria-disabled', 'true');
  await expect(
    page.getByText("You've added the maximum of 5 images."),
  ).toBeVisible();

  // Remove one, after confirming.
  await page.getByRole('button', { name: 'Remove image 5' }).click();
  const confirm = page.getByRole('dialog', { name: 'Remove this image?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Remove' }).click();
  await expect(page.getByText('Image removed')).toBeVisible();
  await expect(images).toHaveCount(4);
  await expect(zone).not.toHaveAttribute('aria-disabled', 'true');

  // The gallery opens in a lightbox, moves with the arrow keys and closes with Escape.
  await page
    .getByRole('button', { name: 'Open image 1 of 4: Post image 1' })
    .click();
  const lightbox = page.getByRole('dialog', { name: 'Post gallery' });
  await expect(lightbox).toBeVisible();
  await expect(lightbox.getByText('Image 1 of 4')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(lightbox.getByText('Image 2 of 4')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(lightbox).not.toBeVisible();

  // Last, so the automatic page checks run with the message showing: a gif is rejected in the browser,
  // with a message and no request.
  await input.setInputFiles({
    name: 'x.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from('GIF89a'),
  });
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: "x.gif isn't a JPG or PNG image." }),
  ).toBeVisible();
  expect(uploadRequests).toHaveLength(5);
  await expect(images).toHaveCount(4);
});

test('without a post id the preview says what to add', async ({ page }) => {
  await page.goto('/dev/components/images');
  await expect(
    page.getByText('Add ?postId=<your draft post id>'),
  ).toBeVisible();
});
