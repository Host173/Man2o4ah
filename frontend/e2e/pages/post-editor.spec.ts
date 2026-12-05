import {
  request as apiRequest,
  type APIRequestContext,
  type Page,
} from '@playwright/test';
import type { Schemas } from '../../src/lib/api/types';
import { expect, test } from '../support/fixtures';

// Minimal valid 1x1 PNG
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const NONEXISTENT_POST_ID = '6736f0b2c5a1b2c3d4e5f699';
const OMAR_ACCOUNT = { email: 'omar@example.com', password: 'Demo12345' };

function boxesOverlap(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  const separated =
    a.x + a.width <= b.x ||
    b.x + b.width <= a.x ||
    a.y + a.height <= b.y ||
    b.y + b.height <= a.y;
  return !separated;
}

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

async function createPostAsSecondUser(
  input: Schemas['CreatePostDto'],
): Promise<{
  post: Schemas['PostResponseDto'];
  cleanup: () => Promise<void>;
}> {
  const omarApi = await apiRequest.newContext({
    baseURL: 'http://localhost:3000',
  });
  const loginRes = await omarApi.post('/api/auth/login', {
    data: OMAR_ACCOUNT,
  });
  expect(loginRes.status(), await loginRes.text()).toBe(200);

  const createRes = await omarApi.post('/api/posts', { data: input });
  expect(createRes.status(), await createRes.text()).toBe(201);
  const post = (await createRes.json()) as Schemas['PostResponseDto'];

  return {
    post,
    cleanup: async () => {
      await deletePostsByIds(omarApi, [post._id]);
      await omarApi.dispose();
    },
  };
}

async function expectNotFoundEditPage(
  page: Page,
  postId: string,
  forbiddenContent?: { title: string; body: string },
): Promise<void> {
  let mutationRequests = 0;
  page.on('request', (req) => {
    const pathname = new URL(req.url()).pathname;
    if (
      pathname.startsWith('/api/posts') &&
      (req.method() === 'PATCH' || pathname.includes('/images'))
    ) {
      mutationRequests += 1;
    }
  });

  const response = await page.goto(`/blog/${postId}/edit`);
  expect(response?.status()).toBe(404);

  await expect(
    page.getByRole('heading', { name: 'Edit post', exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('form')).toHaveCount(0);
  await expect(page.getByLabel(/Title/)).toHaveCount(0);
  await expect(page.getByLabel(/Story/)).toHaveCount(0);
  await expect(page.getByRole('textbox', { name: 'Tags' })).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: /Save draft|Publish|Update/ }),
  ).toHaveCount(0);
  await expect(page.locator('body')).toContainText(/not found|404/i);

  if (forbiddenContent) {
    await expect(page.locator('body')).not.toContainText(
      forbiddenContent.title,
    );
    await expect(page.locator('body')).not.toContainText(forbiddenContent.body);
  }
  expect(mutationRequests).toBe(0);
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
      await page.getByRole('textbox', { name: 'Tags' }).fill('Cairo,');

      await page.getByRole('button', { name: 'Save draft' }).click();

      await expect(page.getByText('Draft saved')).toBeVisible();
      await expect(page).toHaveURL('/blog/mine');
      await expect(page.getByText(title)).toBeVisible();
    } finally {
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

  test('renders >= 44x44 non-overlapping tag removal buttons at 375px and 1280px', async ({
    page,
  }) => {
    await page.goto('/blog/new');
    const tagInput = page.getByRole('textbox', { name: 'Tags' });
    for (const tag of ['cairo', 'luxor', 'aswan', 'alexandria', 'red-sea']) {
      await tagInput.fill(`${tag},`);
    }

    const removeButtons = page
      .getByRole('list', { name: 'Selected tags' })
      .getByRole('button', { name: /^Remove tag / });
    await expect(removeButtons).toHaveCount(5);

    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      const count = await removeButtons.count();
      const boxes: { x: number; y: number; width: number; height: number }[] =
        [];
      for (let i = 0; i < count; i += 1) {
        const box = await removeButtons.nth(i).boundingBox();
        expect(box, `Tag button ${i} box at ${width}px`).not.toBeNull();
        expect(
          box!.width,
          `Tag button ${i} width at ${width}px`,
        ).toBeGreaterThanOrEqual(44);
        expect(
          box!.height,
          `Tag button ${i} height at ${width}px`,
        ).toBeGreaterThanOrEqual(44);
        boxes.push(box!);
      }
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          expect(
            boxesOverlap(boxes[i], boxes[j]),
            `Tag buttons ${i} and ${j} overlap at ${width}px`,
          ).toBe(false);
        }
      }
    }
  });

  test.describe('publish and update redirects to unbuilt /blog/[id]', () => {
    test.use({
      expectedNetworkErrors: [
        // The public /blog/[id] page is not on develop yet, so navigating there returns HTTP 404.
        {
          url: /^\/blog\/[a-f0-9]{24}$/,
          method: 'GET',
          status: 404,
          required: true,
        },
      ],
    });

    test('publishes a post on double-click with exactly one POST and navigates to /blog/[id]', async ({
      page,
      request,
    }) => {
      const title = `Cruise-${crypto.randomUUID()}`;

      try {
        let postCalls = 0;
        await page.route('**/api/posts', async (route) => {
          if (route.request().method() === 'POST') {
            postCalls += 1;
            await new Promise((r) => setTimeout(r, 150));
          }
          await route.continue();
        });

        await page.goto('/blog/new');
        await page.getByLabel(/Title/).fill(title);
        await page.getByLabel(/Story/).fill('Sailing from Luxor to Aswan.');

        const publishBtn = page.getByRole('button', { name: 'Publish' });
        await publishBtn.dblclick();

        await expect(page).toHaveURL(/\/blog\/[a-f0-9]{24}$/);
        expect(postCalls).toBe(1);
      } finally {
        await deletePostsByTitlePrefix(request, title);
      }
    });

    test('publishing with queued images creates draft, uploads sequentially, then patches to published', async ({
      page,
      request,
    }) => {
      const title = `QueuedPublish-${crypto.randomUUID()}`;

      try {
        const sequence: string[] = [];

        await page.route('**/api/posts', async (route) => {
          if (route.request().method() === 'POST') {
            const body = route.request().postDataJSON() as { status?: string };
            sequence.push(`POST /posts:${body.status}`);
          }
          await route.continue();
        });

        await page.route('**/api/posts/*/images', async (route) => {
          if (route.request().method() === 'POST') {
            sequence.push('POST /images');
          }
          await route.continue();
        });

        await page.route('**/api/posts/*', async (route) => {
          if (route.request().method() === 'PATCH') {
            const body = route.request().postDataJSON() as { status?: string };
            sequence.push(`PATCH /posts:${body.status}`);
          }
          await route.continue();
        });

        await page.goto('/blog/new');
        await page.getByLabel(/Title/).fill(title);
        await page.getByLabel(/Story/).fill('Sequenced publish.');

        await page.locator('input[type="file"]').setInputFiles({
          name: 'cover.png',
          mimeType: 'image/png',
          buffer: TINY_PNG,
        });

        await page
          .getByRole('button', { name: 'Publish', exact: true })
          .click();
        await expect(page).toHaveURL(/\/blog\/[a-f0-9]{24}$/);

        expect(sequence).toEqual([
          'POST /posts:draft',
          'POST /images',
          'PATCH /posts:published',
        ]);
      } finally {
        await deletePostsByTitlePrefix(request, title);
      }
    });

    test('edits a published post with Update button and navigates to /blog/[id]', async ({
      page,
      api,
      request,
    }) => {
      const published = await api.createPost({
        title: `Published-${crypto.randomUUID()}`,
        body: 'Original published body.',
        status: 'published',
      });

      try {
        await page.goto(`/blog/${published._id}/edit`);
        const updateBtn = page.getByRole('button', { name: 'Update' });
        await expect(updateBtn).toBeVisible();

        await page.getByLabel(/Title/).fill(`Updated-${crypto.randomUUID()}`);
        await updateBtn.click();

        await expect(page).toHaveURL(`/blog/${published._id}`);
      } finally {
        await deletePostsByIds(request, [published._id]);
      }
    });
  });

  test.describe('server 400 validation mapping', () => {
    test.use({
      expectedNetworkErrors: [
        // Stubbed POST /api/posts 400 VALIDATION_FAILED response exercised by the validation test.
        {
          url: '/api/posts',
          method: 'POST',
          status: 400,
          required: true,
        },
      ],
    });

    test('shows client validation errors and maps 400 VALIDATION_FAILED details', async ({
      page,
    }) => {
      await page.goto('/blog/new');
      await page.getByRole('button', { name: 'Save draft' }).click();
      await expect(page.getByText('Title is required.')).toBeVisible();
      await expect(page.getByText('Body is required.')).toBeVisible();

      await page.route('**/api/posts', async (route) => {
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

      await page.getByLabel(/Title/).fill('Server check title');
      await page.getByLabel(/Story/).fill('Server check body');
      await page.getByRole('button', { name: 'Save draft' }).click();

      await expect(page.getByText('Title rejected by server')).toBeVisible();
    });
  });

  test.describe('upload failure and retry', () => {
    test.use({
      expectedNetworkErrors: [
        // Stubbed 500 on the second image upload to exercise retry without duplicate POST /api/posts.
        {
          url: /^\/api\/posts\/[a-f0-9]{24}\/images$/,
          method: 'POST',
          status: 500,
          required: true,
        },
      ],
    });

    test('queues 2 images on /blog/new, uploads sequentially, and retries failed upload without duplicate POST', async ({
      page,
      request,
    }) => {
      const title = `TwoPhotos-${crypto.randomUUID()}`;

      try {
        const sequence: string[] = [];
        let failSecondOnce = true;

        await page.route('**/api/posts', async (route) => {
          if (route.request().method() === 'POST') {
            sequence.push('POST /posts');
          }
          await route.continue();
        });

        await page.route('**/api/posts/*/images', async (route) => {
          if (route.request().method() === 'POST') {
            sequence.push('POST /images');
            if (
              failSecondOnce &&
              sequence.filter((s) => s === 'POST /images').length === 2
            ) {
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

        await page.goto('/blog/new');
        await page.getByLabel(/Title/).fill(title);
        await page.getByLabel(/Story/).fill('Testing sequential upload.');

        const fileInput = page.locator('input[type="file"]');
        await fileInput.setInputFiles([
          { name: 'first.png', mimeType: 'image/png', buffer: TINY_PNG },
          { name: 'second.png', mimeType: 'image/png', buffer: TINY_PNG },
        ]);

        await expect(
          page.getByRole('list', { name: 'Post images: images' }).locator('li'),
        ).toHaveCount(2);

        await page.getByRole('button', { name: 'Save draft' }).click();

        await expect(
          page
            .locator('#main')
            .getByText(/Draft saved, but failed to upload: second\.png/),
        ).toBeVisible();
        expect(sequence).toEqual([
          'POST /posts',
          'POST /images',
          'POST /images',
        ]);

        // Retry failed upload without sending a second POST /posts
        await page
          .getByRole('button', { name: 'Retry failed uploads' })
          .click();
        await expect(page.getByText('Images uploaded')).toBeVisible();
        expect(sequence).toEqual([
          'POST /posts',
          'POST /images',
          'POST /images',
          'POST /images',
        ]);
        expect(sequence.filter((s) => s === 'POST /posts')).toHaveLength(1);
      } finally {
        await deletePostsByTitlePrefix(request, title);
      }
    });
  });

  test.describe('nonexistent post edit route', () => {
    test.use({
      expectedNetworkErrors: [
        // Nonexistent post id resolves through Next.js notFound() with HTTP 404.
        {
          url: `/blog/${NONEXISTENT_POST_ID}/edit`,
          method: 'GET',
          status: 404,
          required: true,
        },
      ],
    });

    test('signed-in user gets HTTP 404 for a nonexistent post id', async ({
      page,
    }) => {
      await expectNotFoundEditPage(page, NONEXISTENT_POST_ID);
    });
  });

  test.describe('ownership enforcement across two users', () => {
    test.use({
      expectedNetworkErrors: [
        // Another author's post is absent from /posts/mine, so edit/page.tsx notFound() returns HTTP 404.
        {
          url: /^\/blog\/[a-f0-9]{24}\/edit$/,
          method: 'GET',
          status: 404,
          required: true,
        },
      ],
    });

    test('signed-in user gets HTTP 404 and no editor for another author published post', async ({
      page,
    }) => {
      const omarsTitle = `OmarPublished-${crypto.randomUUID()}`;
      const omarsBody = `Secret published story ${crypto.randomUUID()}`;
      const { post, cleanup } = await createPostAsSecondUser({
        title: omarsTitle,
        body: omarsBody,
        status: 'published',
      });

      try {
        await expectNotFoundEditPage(page, post._id, {
          title: omarsTitle,
          body: omarsBody,
        });
      } finally {
        await cleanup();
      }
    });

    test('signed-in user gets HTTP 404 and no editor for another author draft', async ({
      page,
    }) => {
      const omarsTitle = `OmarDraft-${crypto.randomUUID()}`;
      const omarsBody = `Secret draft story ${crypto.randomUUID()}`;
      const { post, cleanup } = await createPostAsSecondUser({
        title: omarsTitle,
        body: omarsBody,
        status: 'draft',
      });

      try {
        await expectNotFoundEditPage(page, post._id, {
          title: omarsTitle,
          body: omarsBody,
        });
      } finally {
        await cleanup();
      }
    });
  });
});

test('guests are redirected to login with next', async ({ request, page }) => {
  const guest = await request.get('/blog/new', { maxRedirects: 0 });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/blog/new');

  await page.goto('/');
});

for (const role of ['admin', 'airline_moderator', 'hotel_moderator'] as const) {
  test.describe(`non-user role ${role} on edit route`, () => {
    test.use({
      role,
      expectedNetworkErrors: [
        // Non-user role check calls notFound() on /blog/[id]/edit, returning HTTP 404.
        {
          url: `/blog/${NONEXISTENT_POST_ID}/edit`,
          method: 'GET',
          status: 404,
          required: true,
        },
      ],
    });

    test(`${role} receives HTTP 404 and no editor on /blog/[id]/edit`, async ({
      page,
    }) => {
      await expectNotFoundEditPage(page, NONEXISTENT_POST_ID);
    });
  });
}
