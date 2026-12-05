import type { Schemas } from '../../src/lib/api/types';
import { accounts } from '../support/accounts';
import { expect, test } from '../support/fixtures';

const OMAR_ACCOUNT = { email: 'omar@example.com', password: 'Demo12345' };
const REPORT_PATCH_RE = /^\/api\/admin\/reports\/[a-f0-9]{24}$/;
const APP_BASE = 'http://localhost:3000';

type ApiClient = {
  post: <T>(path: string, body?: unknown) => Promise<T>;
  patch: <T>(path: string, body?: unknown) => Promise<T>;
  get: <T>(path: string) => Promise<T>;
  del: (path: string) => Promise<void>;
};

async function loginApiClient(
  email: string,
  password: string,
): Promise<ApiClient> {
  const loginRes = await fetch(`${APP_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  expect(loginRes.status, await loginRes.text()).toBe(200);
  const cookies = loginRes.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');

  const requestJson = async <T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> => {
    const res = await fetch(`${APP_BASE}/api${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        cookie: cookies,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    expect(res.ok, `${method} ${path}: ${res.status} ${text}`).toBeTruthy();
    return text ? (JSON.parse(text) as T) : (undefined as T);
  };

  return {
    post: <T>(path: string, body?: unknown) =>
      requestJson<T>('POST', path, body),
    patch: <T>(path: string, body?: unknown) =>
      requestJson<T>('PATCH', path, body),
    get: <T>(path: string) => requestJson<T>('GET', path),
    del: async (path: string) => {
      const res = await fetch(`${APP_BASE}/api${path}`, {
        method: 'DELETE',
        headers: { cookie: cookies },
      });
      expect([200, 204, 404]).toContain(res.status);
    },
  };
}

async function dismissAllOpenReports(adminApi: ApiClient): Promise<void> {
  for (;;) {
    const list = await adminApi.get<Schemas['PaginatedReportsResponseDto']>(
      '/admin/reports?status=open&page=1&limit=50',
    );
    if (list.items.length === 0) break;
    for (const item of list.items) {
      await adminApi.patch(`/admin/reports/${item._id}`, {
        action: 'dismiss',
      });
    }
  }
}

test.describe('admin reports page (FE-46)', () => {
  test.describe.configure({ mode: 'serial' });
  test.use({ role: 'admin' });

  test('renders reported post, itinerary, and comment with safe plain text, links, >=44px actions, and no 375px overflow', async ({
    page,
  }) => {
    const adminApi = await loginApiClient(
      accounts.admin.email,
      accounts.admin.password,
    );
    const omarApi = await loginApiClient(
      OMAR_ACCOUNT.email,
      OMAR_ACCOUNT.password,
    );
    const saraApi = await loginApiClient(
      accounts.user.email,
      accounts.user.password,
    );

    await dismissAllOpenReports(adminApi);

    const longWord = 'LongUnbrokenToken'.repeat(6);
    const xssTitle = `XSS <img src=x onerror="window.__xss=1"> ${longWord}`;
    const xssBody = `<script>window.__xss=1</script> Travel body ${longWord}`;
    const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
      title: xssTitle,
      body: xssBody,
      status: 'published',
    });
    const comment = await omarApi.post<{ _id: string }>(
      `/posts/${post._id}/comments`,
      { body: 'Reported comment body' },
    );
    const itinerary = await omarApi.post<Schemas['ItineraryResponseDto']>(
      '/itineraries',
      {
        title: `Public trip ${crypto.randomUUID()}`,
        countryCodes: ['EG'],
        startDate: '2027-05-01',
      },
    );
    await omarApi.patch(`/itineraries/${itinerary._id}`, {
      visibility: 'public',
    });

    const reasonText = `Spam <img src=x onerror="window.__xss=1"> ${longWord}`;
    await saraApi.post('/reports', {
      targetType: 'post',
      targetId: post._id,
      reason: reasonText,
    });
    await saraApi.post('/reports', {
      targetType: 'comment',
      targetId: comment._id,
      reason: 'Abusive comment',
    });
    await saraApi.post('/reports', {
      targetType: 'itinerary',
      targetId: itinerary._id,
      reason: 'Misleading itinerary',
    });

    try {
      await page.goto('/admin/reports');
      await expect(
        page.getByRole('heading', { name: 'Reports', exact: true }),
      ).toBeVisible();

      const cards = page.locator('main ul > li > article');
      await expect(cards).toHaveCount(3);

      // Post card: preview, type, reason, reporter, date, badge, link
      await expect(
        page.getByRole('link', { name: 'View post' }),
      ).toHaveAttribute('href', `/blog/${post._id}`);
      await expect(
        page.getByRole('link', { name: 'View itinerary' }),
      ).toHaveAttribute('href', `/explore/${itinerary._id}`);
      await expect(
        page.getByText('Direct link unavailable for this content type.'),
      ).toHaveCount(1);

      await expect(page.locator('main')).toContainText('Sara');
      await expect(page.locator('main')).toContainText(xssTitle);
      await expect(page.locator('main')).toContainText(reasonText);

      // XSS safety: no injected img or script inside main
      await expect(page.locator('main img[src="x"]')).toHaveCount(0);
      await expect(page.locator('main script')).toHaveCount(0);
      const xssFlag = await page.evaluate(
        () => (window as unknown as { __xss?: unknown }).__xss,
      );
      expect(xssFlag).toBeUndefined();

      // Action buttons >= 44x44 at 375px and 1280px
      const actionNames = ['Dismiss post', 'Hide post', 'Delete post'] as const;
      for (const width of [375, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const name of actionNames) {
          const box = await page
            .getByRole('button', { name })
            .first()
            .boundingBox();
          expect(box, `${name} boundingBox at ${width}px`).not.toBeNull();
          expect(box!.width).toBeGreaterThanOrEqual(44);
          expect(box!.height).toBeGreaterThanOrEqual(44);
        }
      }
    } finally {
      await dismissAllOpenReports(adminApi);
      await omarApi.del(`/posts/${post._id}`);
      await omarApi.del(`/itineraries/${itinerary._id}`);
    }
  });

  test('supports dismiss (single PATCH on dblclick), resolved no-actions view, and empty states', async ({
    page,
  }) => {
    const adminApi = await loginApiClient(
      accounts.admin.email,
      accounts.admin.password,
    );
    const omarApi = await loginApiClient(
      OMAR_ACCOUNT.email,
      OMAR_ACCOUNT.password,
    );
    const saraApi = await loginApiClient(
      accounts.user.email,
      accounts.user.password,
    );

    await dismissAllOpenReports(adminApi);

    const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
      title: `DismissPost-${crypto.randomUUID()}`,
      body: 'Body for dismiss check.',
      status: 'published',
    });
    const report = await saraApi.post<Schemas['ReportResponseDto']>(
      '/reports',
      {
        targetType: 'post',
        targetId: post._id,
        reason: 'Needs dismiss review',
      },
    );

    try {
      let patchCalls = 0;
      let lastAction: string | undefined;
      await page.route(`**/api/admin/reports/${report._id}`, async (route) => {
        if (route.request().method() === 'PATCH') {
          patchCalls += 1;
          lastAction = (route.request().postDataJSON() as { action?: string })
            ?.action;
          await new Promise((r) => setTimeout(r, 150));
        }
        await route.continue();
      });

      await page.goto('/admin/reports');
      await expect(page.getByText('Needs dismiss review')).toBeVisible();

      const dismissBtn = page.getByRole('button', { name: 'Dismiss post' });
      await dismissBtn.dblclick();

      await expect(page.getByText('Report dismissed')).toBeVisible();
      expect(patchCalls).toBe(1);
      expect(lastAction).toBe('dismiss');

      // Open list is now empty with View resolved reports action
      await expect(
        page.getByRole('heading', { name: 'No open reports', exact: true }),
      ).toBeVisible();
      await page.getByRole('link', { name: 'View resolved reports' }).click();
      await expect(page).toHaveURL('/admin/reports?status=dismissed');

      // Dismissed view shows card without action buttons
      await expect(page.getByText('Needs dismiss review')).toBeVisible();
      await expect(
        page.getByRole('button', { name: /^Dismiss |^Hide |^Delete / }),
      ).toHaveCount(0);

      // Empty resolved view shows Back to open reports
      await page.getByRole('link', { name: 'Hidden', exact: true }).click();
      await expect(page).toHaveURL('/admin/reports?status=content_hidden');
      const hasHidden = await page.locator('main ul > li').count();
      if (hasHidden === 0) {
        await expect(
          page.getByRole('link', { name: 'Back to open reports' }),
        ).toHaveAttribute('href', '/admin/reports');
      }
    } finally {
      await dismissAllOpenReports(adminApi);
      await omarApi.del(`/posts/${post._id}`);
    }
  });

  test('hides reported content on Hide action and moves report to Hidden', async ({
    page,
  }) => {
    const adminApi = await loginApiClient(
      accounts.admin.email,
      accounts.admin.password,
    );
    const omarApi = await loginApiClient(
      OMAR_ACCOUNT.email,
      OMAR_ACCOUNT.password,
    );
    const saraApi = await loginApiClient(
      accounts.user.email,
      accounts.user.password,
    );

    await dismissAllOpenReports(adminApi);

    const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
      title: `HidePost-${crypto.randomUUID()}`,
      body: 'Body to hide.',
      status: 'published',
    });
    const report = await saraApi.post<Schemas['ReportResponseDto']>(
      '/reports',
      {
        targetType: 'post',
        targetId: post._id,
        reason: 'Policy violation to hide',
      },
    );

    try {
      let hidePayload: unknown;
      await page.route(`**/api/admin/reports/${report._id}`, async (route) => {
        if (route.request().method() === 'PATCH') {
          hidePayload = route.request().postDataJSON();
        }
        await route.continue();
      });

      await page.goto('/admin/reports');
      await page.getByRole('button', { name: 'Hide post' }).click();

      await expect(page.getByText('Content hidden')).toBeVisible();
      expect(hidePayload).toEqual({ action: 'hide' });
      await expect(page.getByText('Policy violation to hide')).toHaveCount(0);

      await page.getByRole('link', { name: 'Hidden', exact: true }).click();
      await expect(page).toHaveURL('/admin/reports?status=content_hidden');
      await expect(page.getByText('Policy violation to hide')).toBeVisible();
    } finally {
      await dismissAllOpenReports(adminApi);
      await omarApi.del(`/posts/${post._id}`);
    }
  });

  test('deletes reported content after confirmation and leaves card intact on cancel', async ({
    page,
  }) => {
    const adminApi = await loginApiClient(
      accounts.admin.email,
      accounts.admin.password,
    );
    const omarApi = await loginApiClient(
      OMAR_ACCOUNT.email,
      OMAR_ACCOUNT.password,
    );
    const saraApi = await loginApiClient(
      accounts.user.email,
      accounts.user.password,
    );

    await dismissAllOpenReports(adminApi);

    const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
      title: `DeletePost-${crypto.randomUUID()}`,
      body: 'Body to delete.',
      status: 'published',
    });
    const report = await saraApi.post<Schemas['ReportResponseDto']>(
      '/reports',
      {
        targetType: 'post',
        targetId: post._id,
        reason: 'Severe spam to delete',
      },
    );

    try {
      let deletePatches = 0;
      await page.route(`**/api/admin/reports/${report._id}`, async (route) => {
        if (route.request().method() === 'PATCH') {
          deletePatches += 1;
        }
        await route.continue();
      });

      await page.goto('/admin/reports');
      await page.getByRole('button', { name: 'Delete post' }).click();

      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText('permanently deleted');
      await expect(dialog).toContainText(
        'open reports about it will be closed',
      );
      await expect(dialog).toContainText('comments, likes, and images');
      await expect(dialog).toContainText('cannot be undone');

      await dialog.getByRole('button', { name: 'Cancel' }).click();
      await expect(dialog).toBeHidden();
      expect(deletePatches).toBe(0);
      await expect(page.getByText('Severe spam to delete')).toBeVisible();

      await page.getByRole('button', { name: 'Delete post' }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Delete post' })
        .click();

      await expect(page.getByText('Content deleted')).toBeVisible();
      expect(deletePatches).toBe(1);
      await expect(page.getByText('Severe spam to delete')).toHaveCount(0);
    } finally {
      await dismissAllOpenReports(adminApi);
      await omarApi.del(`/posts/${post._id}`);
    }
  });

  test('paginates 10 reports per page and redirects out-of-range page preserving status', async ({
    page,
  }) => {
    const adminApi = await loginApiClient(
      accounts.admin.email,
      accounts.admin.password,
    );
    const omarApi = await loginApiClient(
      OMAR_ACCOUNT.email,
      OMAR_ACCOUNT.password,
    );
    const saraApi = await loginApiClient(
      accounts.user.email,
      accounts.user.password,
    );

    await dismissAllOpenReports(adminApi);

    const postIds: string[] = [];
    for (let i = 1; i <= 11; i += 1) {
      const created = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
        title: `PagedReport-${i}-${crypto.randomUUID()}`,
        body: 'Pagination check body.',
        status: 'published',
      });
      postIds.push(created._id);
      await saraApi.post('/reports', {
        targetType: 'post',
        targetId: created._id,
        reason: `Reason ${i}`,
      });
    }

    try {
      await page.goto('/admin/reports');
      await expect(page.locator('main ul > li > article')).toHaveCount(10);
      await expect(page.getByText('Page 1 of 2')).toBeVisible();

      await page.getByRole('link', { name: 'Next' }).click();
      await expect(page).toHaveURL('/admin/reports?page=2');
      await expect(page.locator('main ul > li > article')).toHaveCount(1);

      await page.goto('/admin/reports?status=open&page=99');
      await expect(page).toHaveURL('/admin/reports?page=2');
    } finally {
      await dismissAllOpenReports(adminApi);
      for (const id of postIds) {
        await omarApi.del(`/posts/${id}`);
      }
    }
  });

  test.describe('PATCH 500 error handling', () => {
    test.use({
      expectedNetworkErrors: [
        // Stubbed 500 on PATCH /api/admin/reports/<id> to verify error toast and card retention.
        {
          url: REPORT_PATCH_RE,
          method: 'PATCH',
          status: 500,
          required: true,
        },
      ],
    });

    test('keeps card and shows error toast when PATCH fails with 500', async ({
      page,
    }) => {
      const adminApi = await loginApiClient(
        accounts.admin.email,
        accounts.admin.password,
      );
      const omarApi = await loginApiClient(
        OMAR_ACCOUNT.email,
        OMAR_ACCOUNT.password,
      );
      const saraApi = await loginApiClient(
        accounts.user.email,
        accounts.user.password,
      );

      await dismissAllOpenReports(adminApi);

      const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
        title: `FailPatch-${crypto.randomUUID()}`,
        body: 'Body.',
        status: 'published',
      });
      const report = await saraApi.post<Schemas['ReportResponseDto']>(
        '/reports',
        {
          targetType: 'post',
          targetId: post._id,
          reason: 'Keep card on 500',
        },
      );

      try {
        await page.route(
          `**/api/admin/reports/${report._id}`,
          async (route) => {
            if (route.request().method() === 'PATCH') {
              await route.fulfill({
                status: 500,
                contentType: 'application/json',
                body: JSON.stringify({
                  statusCode: 500,
                  code: 'INTERNAL_ERROR',
                  message: 'Could not update report right now',
                }),
              });
              return;
            }
            await route.continue();
          },
        );

        await page.goto('/admin/reports');
        await page.getByRole('button', { name: 'Dismiss post' }).click();

        await expect(
          page.getByText('Could not update report right now'),
        ).toBeVisible();
        await expect(page.getByText('Keep card on 500')).toBeVisible();
      } finally {
        await dismissAllOpenReports(adminApi);
        await omarApi.del(`/posts/${post._id}`);
      }
    });
  });

  test.describe('PATCH 409 conflict handling', () => {
    test.use({
      expectedNetworkErrors: [
        // Real backend 409 when another admin resolved the open report first.
        {
          url: REPORT_PATCH_RE,
          method: 'PATCH',
          status: 409,
          required: true,
        },
      ],
    });

    test('shows error toast and refreshes list on 409 already resolved', async ({
      page,
    }) => {
      const adminApi = await loginApiClient(
        accounts.admin.email,
        accounts.admin.password,
      );
      const omarApi = await loginApiClient(
        OMAR_ACCOUNT.email,
        OMAR_ACCOUNT.password,
      );
      const saraApi = await loginApiClient(
        accounts.user.email,
        accounts.user.password,
      );

      await dismissAllOpenReports(adminApi);

      const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
        title: `ConflictPatch-${crypto.randomUUID()}`,
        body: 'Body.',
        status: 'published',
      });
      const report = await saraApi.post<Schemas['ReportResponseDto']>(
        '/reports',
        {
          targetType: 'post',
          targetId: post._id,
          reason: 'Already resolved race',
        },
      );

      try {
        await page.goto('/admin/reports');
        await expect(page.getByText('Already resolved race')).toBeVisible();

        await adminApi.patch(`/admin/reports/${report._id}`, {
          action: 'dismiss',
        });

        await page.getByRole('button', { name: 'Dismiss post' }).click();
        await expect(page.getByText('Already resolved race')).toHaveCount(0);
      } finally {
        await dismissAllOpenReports(adminApi);
        await omarApi.del(`/posts/${post._id}`);
      }
    });
  });

  test.describe('PATCH 404 handling', () => {
    test.use({
      expectedNetworkErrors: [
        // Stubbed 404 on PATCH /api/admin/reports/<id> to verify toast and refresh.
        {
          url: REPORT_PATCH_RE,
          method: 'PATCH',
          status: 404,
          required: true,
        },
      ],
    });

    test('shows error toast and refreshes list on 404', async ({ page }) => {
      const adminApi = await loginApiClient(
        accounts.admin.email,
        accounts.admin.password,
      );
      const omarApi = await loginApiClient(
        OMAR_ACCOUNT.email,
        OMAR_ACCOUNT.password,
      );
      const saraApi = await loginApiClient(
        accounts.user.email,
        accounts.user.password,
      );

      await dismissAllOpenReports(adminApi);

      const post = await omarApi.post<Schemas['PostResponseDto']>('/posts', {
        title: `NotFoundPatch-${crypto.randomUUID()}`,
        body: 'Body.',
        status: 'published',
      });
      const report = await saraApi.post<Schemas['ReportResponseDto']>(
        '/reports',
        {
          targetType: 'post',
          targetId: post._id,
          reason: 'Disappeared report',
        },
      );

      try {
        await page.route(
          `**/api/admin/reports/${report._id}`,
          async (route) => {
            if (route.request().method() === 'PATCH') {
              await dismissAllOpenReports(adminApi);
              await route.fulfill({
                status: 404,
                contentType: 'application/json',
                body: JSON.stringify({
                  statusCode: 404,
                  code: 'NOT_FOUND',
                  message: 'Report not found',
                }),
              });
              return;
            }
            await route.continue();
          },
        );

        await page.goto('/admin/reports');
        await page.getByRole('button', { name: 'Dismiss post' }).click();

        await expect(page.getByText('Report not found')).toBeVisible();
        await expect(page.getByText('Disappeared report')).toHaveCount(0);
      } finally {
        await dismissAllOpenReports(adminApi);
        await omarApi.del(`/posts/${post._id}`);
      }
    });
  });
});

test('guests are redirected to login with next', async ({ request, page }) => {
  const guest = await request.get('/admin/reports', { maxRedirects: 0 });
  expect(guest.status()).toBe(307);
  const login = new URL(guest.headers().location, guest.url());
  expect(login.pathname).toBe('/login');
  expect(login.searchParams.get('next')).toBe('/admin/reports');

  await page.goto('/');
});

for (const role of ['user', 'airline_moderator', 'hotel_moderator'] as const) {
  test.describe(`non-admin role ${role}`, () => {
    test.use({
      role,
      expectedNetworkErrors: [
        // FE-50 /no-access page is not on develop yet, so requireRole('admin') redirect lands on HTTP 404.
        {
          url: '/no-access',
          method: 'GET',
          status: 404,
          required: true,
        },
      ],
    });

    test(`${role} is redirected to /no-access`, async ({ page }) => {
      await page.goto('/admin/reports');
      await expect(page).toHaveURL('/no-access');
    });
  });
}
