import type { APIRequestContext } from '@playwright/test';
import type { Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

// Minimal valid 1x1 PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function deletePostsByIds(
  request: APIRequestContext,
  ids: readonly string[],
): Promise<void> {
  for (const id of ids) {
    const res = await request.delete(`/api/posts/${id}`);
    expect([204, 404]).toContain(res.status());
  }
}

async function deletePostsByTitlePrefix(
  request: APIRequestContext,
  prefix: string,
): Promise<void> {
  let page = 1;
  let totalPages = 1;
  do {
    const res = await request.get(`/api/posts/mine?page=${page}&limit=50`);
    expect(res.status(), await res.text()).toBe(200);
    const body = (await res.json()) as Schemas['PaginatedPostResponseDto'];
    for (const item of body.items) {
      if (item.title.startsWith(prefix)) {
        const del = await request.delete(`/api/posts/${item._id}`);
        expect([204, 404]).toContain(del.status());
      }
    }
    totalPages = body.totalPages;
    page += 1;
  } while (page <= totalPages);
}

test.describe('post editor', () => {
  test.use({ role: 'user' });

  test('creates a draft and lands on My posts', async ({ page, request }) => {
    const title = `Zamalek-${crypto.randomUUID()}`;

    try {
      await page.goto('/blog/new');
      await expect(
        page.getByRole('heading', { name: 'Write a post', exact: true }),
      ).toBeVisible();

      await page.getByLabel(/Title/).fill(title);
      await page
        .getByLabel(/Story/)
        .fill('Coffee by the Nile before the city wakes up.');
      await page.getByLabel('Tags').fill('Cairo,');

      await page.getByRole('button', { name: 'Save draft' }).click();

      await expect(page.getByText('Draft saved')).toBeVisible();
      await expect(page).toHaveURL('/blog/mine');
      await expect(page.getByText(title)).toBeVisible();
    } finally {
      await deletePostsByTitlePrefix(request, title);
    }
  });

  test('publishes a post on double-click with exactly one POST and navigates to /blog/[id]', async ({
    page,
    browser,
    request,
  }) => {
    const title = `Cruise-${crypto.randomUUID()}`;

    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    const editorPage = await context.newPage();

    try {
      let postCalls = 0;
      await editorPage.route('**/api/posts', async (route) => {
        if (route.request().method() === 'POST') {
          postCalls += 1;
          await new Promise((r) => setTimeout(r, 150));
        }
        await route.continue();
      });

      await editorPage.goto('/blog/new');
      await editorPage.getByLabel(/Title/).fill(title);
      await editorPage
        .getByLabel(/Story/)
        .fill('Sailing from Luxor to Aswan.');

      const publishBtn = editorPage.getByRole('button', { name: 'Publish' });
      await publishBtn.dblclick();

      await expect(editorPage).toHaveURL(/\/blog\/[a-f0-9]{24}$/);
      expect(postCalls).toBe(1);

      await page.goto('/blog/new');
    } finally {
      await context.close();
      await deletePostsByTitlePrefix(request, title);
    }
  });

  test('shows client validation errors and maps 400 VALIDATION_FAILED details', async ({
    page,
    browser,
  }) => {
    // Client schema errors on fixture page
    await page.goto('/blog/new');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText('Title is required.')).toBeVisible();
    await expect(page.getByText('Body is required.')).toBeVisible();
    await checkPage(page);

    // Server 400 VALIDATION_FAILED details in isolated context (avoids 400 console error on fixture page)
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    const serverErrPage = await context.newPage();

    try {
      await serverErrPage.route('**/api/posts', async (route) => {
        if (route.request().method() === 'POST') {
          await route.fulfill({
            status: 400,
            contentType: 'application/json',
            body: JSON.stringify({
              statusCode: 400,
              code: 'VALIDATION_FAILED',
              message: 'Validation failed',
              details: [
                { field: 'title', message: 'Title rejected by server' },
              ],
            }),
          });
          return;
        }
        await route.continue();
      });

      await serverErrPage.goto('/blog/new');
      await serverErrPage.getByLabel(/Title/).fill('Server check title');
      await serverErrPage.getByLabel(/Story/).fill('Server check body');
      await serverErrPage.getByRole('button', { name: 'Save draft' }).click();

      await expect(
        serverErrPage.getByText('Title rejected by server'),
      ).toBeVisible();
      await checkPage(serverErrPage);
    } finally {
      await context.close();
    }
  });

  test('queues 2 images on /blog/new, uploads sequentially, and retries failed upload without duplicate POST', async ({
    page,
    browser,
    request,
  }) => {
    const title = `TwoPhotos-${crypto.randomUUID()}`;

    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    const editorPage = await context.newPage();

    try {
      const sequence: string[] = [];
      let failSecondOnce = true;

      await editorPage.route('**/api/posts', async (route) => {
        if (route.request().method() === 'POST') {
          sequence.push('POST /posts');
        }
        await route.continue();
      });

      await editorPage.route('**/api/posts/*/images', async (route) => {
        if (route.request().method() === 'POST') {
          sequence.push('POST /images');
          if (failSecondOnce && sequence.filter((s) => s === 'POST /images').length === 2) {
            failSecondOnce = false;
            await route.fulfill({
              status: 500,
              contentType: 'application/json',
              body: JSON.stringify({
                statusCode: 500,
                code: 'INTERNAL_ERROR',
                message: 'Temporary upload error',
              }),
            });
            return;
          }
        }
        await route.continue();
      });

      await editorPage.goto('/blog/new');
      await editorPage.getByLabel(/Title/).fill(title);
      await editorPage.getByLabel(/Story/).fill('Testing sequential upload.');

      const fileInput = editorPage.locator('input[type="file"]');
      await fileInput.setInputFiles([
        { name: 'first.png', mimeType: 'image/png', buffer: TINY_PNG },
        { name: 'second.png', mimeType: 'image/png', buffer: TINY_PNG },
      ]);

      await expect(
        editorPage.getByRole('list', { name: 'Post images: images' }).locator('li'),
      ).toHaveCount(2);

      await editorPage.getByRole('button', { name: 'Save draft' }).click();

      await expect(
        editorPage
          .locator('#main')
          .getByText(/Draft saved, but failed to upload: second\.png/),
      ).toBeVisible();
      expect(sequence).toEqual(['POST /posts', 'POST /images', 'POST /images']);

      // Retry failed upload without sending a second POST /posts
      await editorPage
        .getByRole('button', { name: 'Retry failed uploads' })
        .click();
      await expect(editorPage.getByText('Images uploaded')).toBeVisible();
      expect(sequence).toEqual([
        'POST /posts',
        'POST /images',
        'POST /images',
        'POST /images',
      ]);
      expect(sequence.filter((s) => s === 'POST /posts')).toHaveLength(1);

      await page.goto('/blog/new');
    } finally {
      await context.close();
      await deletePostsByTitlePrefix(request, title);
    }
  });

  test('publishing with queued images creates draft, uploads sequentially, then patches to published', async ({
    page,
    browser,
    request,
  }) => {
    const title = `QueuedPublish-${crypto.randomUUID()}`;

    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    const editorPage = await context.newPage();

    try {
      const sequence: string[] = [];

      await editorPage.route('**/api/posts', async (route) => {
        if (route.request().method() === 'POST') {
          const body = route.request().postDataJSON() as { status?: string };
          sequence.push(`POST /posts:${body.status}`);
        }
        await route.continue();
      });

      await editorPage.route('**/api/posts/*/images', async (route) => {
        if (route.request().method() === 'POST') {
          sequence.push('POST /images');
        }
        await route.continue();
      });

      await editorPage.route('**/api/posts/*', async (route) => {
        if (route.request().method() === 'PATCH') {
          const body = route.request().postDataJSON() as { status?: string };
          sequence.push(`PATCH /posts:${body.status}`);
        }
        await route.continue();
      });

      await editorPage.goto('/blog/new');
      await editorPage.getByLabel(/Title/).fill(title);
      await editorPage.getByLabel(/Story/).fill('Sequenced publish.');

      await editorPage
        .locator('input[type="file"]')
        .setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: TINY_PNG });

      await editorPage
        .getByRole('button', { name: 'Publish', exact: true })
        .click();
      await expect(editorPage).toHaveURL(/\/blog\/[a-f0-9]{24}$/);

      expect(sequence).toEqual([
        'POST /posts:draft',
        'POST /images',
        'PATCH /posts:published',
      ]);

      await page.goto('/blog/new');
    } finally {
      await context.close();
      await deletePostsByTitlePrefix(request, title);
    }
  });

  test('edits a draft with normalized tags, removes an existing image, and prompts on unsaved leave', async ({
    page,
    api,
    request,
  }) => {
    const draft = await api.createPost({
      title: `Editable-${crypto.randomUUID()}`,
      body: 'Initial draft body.',
      status: 'draft',
      tags: ['cairo'],
    });

    const uploadRes = await request.post(`/api/posts/${draft._id}/images`, {
      multipart: {
        file: {
          name: 'existing.png',
          mimeType: 'image/png',
          buffer: TINY_PNG,
        },
      },
    });
    expect(uploadRes.status()).toBe(201);

    try {
      let lastPatchBody: Record<string, unknown> | null = null;
      let deleteImageCalls = 0;

      await page.route(`**/api/posts/${draft._id}`, async (route) => {
        if (route.request().method() === 'PATCH') {
          lastPatchBody = route.request().postDataJSON() as Record<
            string,
            unknown
          >;
        }
        await route.continue();
      });

      await page.route(`**/api/posts/${draft._id}/images/*`, async (route) => {
        if (route.request().method() === 'DELETE') {
          deleteImageCalls += 1;
        }
        await route.continue();
      });

      await page.goto(`/blog/${draft._id}/edit`);
      await expect(
        page.getByRole('heading', { name: 'Edit post', exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel(/Title/)).toHaveValue(draft.title);
      await expect(page.getByLabel(/Story/)).toHaveValue('Initial draft body.');
      await expect(page.getByText('cairo')).toBeVisible();

      // Remove existing image once
      await page.getByRole('button', { name: 'Remove image 1' }).click();
      const removeDialog = page.getByRole('dialog');
      await expect(removeDialog).toBeVisible();
      await removeDialog.getByRole('button', { name: 'Remove' }).click();
      await expect(removeDialog).toBeHidden();
      expect(deleteImageCalls).toBe(1);

      // Update draft with normalized tags
      await page.getByRole('textbox', { name: 'Tags' }).fill('  Luxor ,');
      await expect(page.getByText('luxor', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Save draft' }).click();
      await expect(page.getByText('Draft saved')).toBeVisible();
      expect(lastPatchBody).toMatchObject({
        title: draft.title,
        body: 'Initial draft body.',
        tags: ['cairo', 'luxor'],
        status: 'draft',
      });

      // Dirty unsaved changes guard
      await page.getByLabel(/Title/).fill('Unsaved edit');
      await page.getByRole('link', { name: 'Back to my posts' }).click();
      const leaveDialog = page.getByRole('dialog');
      await expect(leaveDialog).toBeVisible();
      await leaveDialog.getByRole('button', { name: 'Stay' }).click();
      await expect(leaveDialog).toBeHidden();
      await expect(page).toHaveURL(`/blog/${draft._id}/edit`);
    } finally {
      await deletePostsByIds(request, [draft._id]);
    }
  });

  test('edits a published post with Update button and navigates to /blog/[id]', async ({
    page,
    browser,
    api,
    request,
  }) => {
    const published = await api.createPost({
      title: `Published-${crypto.randomUUID()}`,
      body: 'Original published body.',
      status: 'published',
    });

    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    const editorPage = await context.newPage();

    try {
      await editorPage.goto(`/blog/${published._id}/edit`);
      const updateBtn = editorPage.getByRole('button', { name: 'Update' });
      await expect(updateBtn).toBeVisible();

      await editorPage
        .getByLabel(/Title/)
        .fill(`Updated-${crypto.randomUUID()}`);
      await updateBtn.click();

      await expect(editorPage).toHaveURL(`/blog/${published._id}`);

      await page.goto('/blog/new');
    } finally {
      await context.close();
      await deletePostsByIds(request, [published._id]);
    }
  });
});

test('guests are redirected to login, non-user roles and unknown/other-author posts get 404', async ({
  browser,
  request,
  page,
}) => {
  const guest = await request.get('/blog/new', { maxRedirects: 0 });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/blog/new');

  // Unknown or another author's post renders 404 for user
  const userContext = await browser.newContext({
    baseURL: 'http://localhost:3000',
    storageState: authFile('user'),
  });
  try {
    const userPage = await userContext.newPage();
    await userPage.goto('/blog/6736f0b2c5a1b2c3d4e5f699/edit');
    await expect(
      userPage.getByRole('heading', { name: 'Edit post', exact: true }),
    ).toHaveCount(0);
    await expect(userPage.locator('body')).toContainText(/not found|404/i);
  } finally {
    await userContext.close();
  }

  for (const role of ['admin', 'airline_moderator', 'hotel_moderator'] as const) {
    const roleContext = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const rolePage = await roleContext.newPage();
      await rolePage.goto('/blog/6736f0b2c5a1b2c3d4e5f699/edit');
      await expect(
        rolePage.getByRole('heading', { name: 'Edit post', exact: true }),
      ).toHaveCount(0);
      await expect(rolePage.locator('body')).toContainText(/not found|404/i);
    } finally {
      await roleContext.close();
    }
  }

  await page.goto('/');
});
