import type { APIRequestContext } from '@playwright/test';
import type { Schemas } from '../../src/lib/api/types';
import { authFile } from '../support/accounts';
import { checkPage } from '../support/checks';
import { expect, test } from '../support/fixtures';

async function listAllMine(
  request: APIRequestContext,
): Promise<Schemas['PostResponseDto'][]> {
  const all: Schemas['PostResponseDto'][] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await request.get(`/api/posts/mine?page=${page}&limit=50`);
    expect(res.status(), await res.text()).toBe(200);
    const body = (await res.json()) as Schemas['PaginatedPostResponseDto'];
    all.push(...body.items);
    totalPages = body.totalPages;
    page += 1;
  } while (page <= totalPages);
  return all;
}

async function deleteAllMine(request: APIRequestContext): Promise<void> {
  const posts = await listAllMine(request);
  for (const post of posts) {
    const res = await request.delete(`/api/posts/${post._id}`);
    expect([204, 404]).toContain(res.status());
  }
}

test.describe('my posts page', () => {
  test.use({ role: 'user' });
  test.describe.configure({ mode: 'serial' });

  test('shows empty state with Write your first post link', async ({
    page,
    request,
  }) => {
    await deleteAllMine(request);

    await page.goto('/blog/mine');
    await expect(
      page.getByRole('heading', { name: 'My posts', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'No posts yet', exact: true }),
    ).toBeVisible();

    const writeLink = page.getByRole('link', {
      name: 'Write your first post',
    });
    await expect(writeLink).toHaveAttribute('href', '/blog/new');
  });

  test('shows draft and published rows, filters by status, and wraps long titles', async ({
    page,
    api,
    request,
  }) => {
    await deleteAllMine(request);

    const longTitle = `LongUnbrokenTravelStoryTitle-${'x'.repeat(80)}`;
    const draft = await api.createPost({
      title: `Draft story ${crypto.randomUUID()}`,
      body: 'Draft body text.',
      status: 'draft',
    });
    const published = await api.createPost({
      title: longTitle,
      body: 'Published body text.',
      status: 'published',
    });

    try {
      await page.goto('/blog/mine');

      const draftRow = page.getByRole('listitem').filter({
        hasText: draft.title,
      });
      await expect(draftRow).toContainText('Draft');
      await expect(draftRow).toContainText('Updated');
      await expect(draftRow).toContainText('0 likes');
      await expect(draftRow).toContainText('0 comments');
      await expect(
        draftRow.getByRole('link', { name: draft.title, exact: true }),
      ).toHaveCount(0);
      await expect(
        draftRow.getByRole('link', { name: `Edit post: ${draft.title}` }),
      ).toHaveAttribute('href', `/blog/${draft._id}/edit`);

      const publishedRow = page.getByRole('listitem').filter({
        hasText: published.title,
      });
      await expect(publishedRow).toContainText('Published');
      await expect(publishedRow).toContainText('0 likes');
      await expect(publishedRow).toContainText('0 comments');
      await expect(
        publishedRow.getByRole('link', { name: published.title, exact: true }),
      ).toHaveAttribute('href', `/blog/${published._id}`);
      await expect(
        publishedRow.getByRole('link', {
          name: `Edit post: ${published.title}`,
        }),
      ).toHaveAttribute('href', `/blog/${published._id}/edit`);

      await checkPage(page);

      const filterNav = page.getByRole('navigation', {
        name: 'Filter posts by status',
      });
      await expect(
        filterNav.getByRole('link', { name: 'All', exact: true }),
      ).toHaveAttribute('aria-current', 'page');

      await filterNav.getByRole('link', { name: 'Drafts', exact: true }).click();
      await expect(page).toHaveURL('/blog/mine?status=draft');
      await expect(
        filterNav.getByRole('link', { name: 'Drafts', exact: true }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.getByText(draft.title)).toBeVisible();
      await expect(page.getByText(published.title)).toHaveCount(0);

      await filterNav
        .getByRole('link', { name: 'Published', exact: true })
        .click();
      await expect(page).toHaveURL('/blog/mine?status=published');
      await expect(
        filterNav.getByRole('link', { name: 'Published', exact: true }),
      ).toHaveAttribute('aria-current', 'page');
      await expect(page.getByText(published.title)).toBeVisible();
      await expect(page.getByText(draft.title)).toHaveCount(0);

      // Filtered-empty state with Show all link
      const delRes = await request.delete(`/api/posts/${published._id}`);
      expect(delRes.status()).toBe(204);

      await page.reload();
      await expect(
        page.getByRole('heading', { name: 'No published posts', exact: true }),
      ).toBeVisible();
      await page.getByRole('link', { name: 'Show all' }).click();
      await expect(page).toHaveURL('/blog/mine');
      await expect(page.getByText(draft.title)).toBeVisible();
    } finally {
      await deleteAllMine(request);
    }
  });

  test('paginates 10 per page and redirects out-of-range pages preserving status', async ({
    page,
    api,
    request,
  }) => {
    test.setTimeout(60_000);
    await deleteAllMine(request);

    for (let i = 1; i <= 11; i++) {
      await api.createPost({
        title: `Paged post ${String(i).padStart(2, '0')}`,
        body: 'Body content.',
        status: i <= 5 ? 'draft' : 'published',
      });
    }

    try {
      await page.goto('/blog/mine');
      await expect(page.locator('main ul > li')).toHaveCount(10);

      const pagination = page.getByRole('navigation', { name: 'Pagination' });
      await expect(pagination).toContainText('Page 1 of 2');
      await pagination.getByRole('link', { name: 'Next' }).click();
      await expect(page).toHaveURL('/blog/mine?page=2');
      await expect(page.locator('main ul > li')).toHaveCount(1);

      // Out-of-range page redirects to last valid page
      await page.goto('/blog/mine?page=99');
      await expect(page).toHaveURL('/blog/mine?page=2');

      // Out-of-range page with status filter preserves status
      await page.goto('/blog/mine?status=draft&page=99');
      await expect(page).toHaveURL('/blog/mine?status=draft');
      await expect(page.locator('main ul > li')).toHaveCount(5);

      // Switching filter from page 2 resets page to 1
      await page.goto('/blog/mine?page=2');
      await page
        .getByRole('navigation', { name: 'Filter posts by status' })
        .getByRole('link', { name: 'Published', exact: true })
        .click();
      await expect(page).toHaveURL('/blog/mine?status=published');
      await expect(page.locator('main ul > li')).toHaveCount(6);
    } finally {
      await deleteAllMine(request);
    }
  });

  test('supports cancel delete, single-call confirm delete, and page-2 to page-1 navigation', async ({
    page,
    api,
    request,
  }) => {
    test.setTimeout(60_000);
    await deleteAllMine(request);

    for (let i = 1; i <= 11; i++) {
      await api.createPost({
        title: `Delete target ${String(i).padStart(2, '0')}`,
        body: 'Body content.',
        status: 'draft',
      });
    }

    try {
      await page.goto('/blog/mine?page=2');
      await expect(page.locator('main ul > li')).toHaveCount(1);
      const soleTitle = await page
        .locator('main ul > li')
        .first()
        .locator('h2')
        .innerText();

      // Cancel delete keeps row
      await page
        .getByRole('button', { name: `Delete post: ${soleTitle}` })
        .click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(soleTitle);
      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByText(soleTitle)).toBeVisible();

      // Confirm delete removes row, sends DELETE once even on rapid double click, and lands on page 1
      let deleteCount = 0;
      await page.route('**/api/posts/*', async (route) => {
        if (route.request().method() === 'DELETE') {
          deleteCount += 1;
          await new Promise((r) => setTimeout(r, 150));
        }
        await route.continue();
      });

      await page
        .getByRole('button', { name: `Delete post: ${soleTitle}` })
        .click();
      const confirmBtn = page
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete post' });
      await confirmBtn.dblclick();

      await expect(page.getByText('Post deleted')).toBeVisible();
      await expect(page).toHaveURL('/blog/mine');
      await expect(page.getByText(soleTitle)).toHaveCount(0);
      expect(deleteCount).toBe(1);
    } finally {
      await deleteAllMine(request);
    }
  });

  test('keeps row and shows error toast when delete fails', async ({
    page,
    browser,
    api,
    request,
  }) => {
    await deleteAllMine(request);
    const post = await api.createPost({
      title: `Keep on failure ${crypto.randomUUID()}`,
      body: 'Body content.',
      status: 'draft',
    });

    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile('user'),
    });
    const errorPage = await context.newPage();

    try {
      await errorPage.route(`**/api/posts/${post._id}`, async (route) => {
        if (route.request().method() === 'DELETE') {
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({
              statusCode: 500,
              code: 'INTERNAL_ERROR',
              message: 'Could not delete post right now',
            }),
          });
          return;
        }
        await route.continue();
      });

      await errorPage.goto('/blog/mine');
      await errorPage
        .getByRole('button', { name: `Delete post: ${post.title}` })
        .click();
      await errorPage
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete post' })
        .click();

      await expect(
        errorPage.getByText('Could not delete post right now'),
      ).toBeVisible();
      await expect(errorPage.getByText(post.title)).toBeVisible();
      await checkPage(errorPage);

      // Satisfy fixture pageChecks on `page`
      await page.goto('/blog/mine');
    } finally {
      await context.close();
      await deleteAllMine(request);
    }
  });
});

test('guests are redirected to login with next and non-user roles get no-access', async ({
  browser,
  request,
  page,
}) => {
  const guest = await request.get('/blog/mine?status=draft&page=2', {
    maxRedirects: 0,
  });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/blog/mine?status=draft&page=2');

  for (const role of ['admin', 'airline_moderator', 'hotel_moderator'] as const) {
    const context = await browser.newContext({
      baseURL: 'http://localhost:3000',
      storageState: authFile(role),
    });
    try {
      const rolePage = await context.newPage();
      await rolePage.goto('/blog/mine');
      await expect(rolePage).toHaveURL(/\/no-access$/);
      await expect(
        rolePage.getByText('Manage your drafts and published travel stories.'),
      ).toHaveCount(0);
    } finally {
      await context.close();
    }
  }

  await page.goto('/');
});
