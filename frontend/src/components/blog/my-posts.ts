import type { Schemas } from '@/lib/api/types';

export const PAGE_SIZE = 10;

export type PostStatusFilter = 'draft' | 'published';

export type MyPost = Schemas['PostResponseDto'];

const dateFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export function parseMyPostsQuery(
  searchParams: Record<string, string | string[] | undefined>,
): { status?: PostStatusFilter; page: number } {
  const rawStatus = searchParams.status;
  const status =
    rawStatus === 'draft' || rawStatus === 'published' ? rawStatus : undefined;

  const rawPage = searchParams.page;
  let page = 1;
  if (typeof rawPage === 'string' && /^[1-9]\d*$/.test(rawPage)) {
    const parsed = Number(rawPage);
    if (Number.isSafeInteger(parsed)) {
      page = parsed;
    }
  }

  return { status, page };
}

export function myPostsHref({
  status,
  page,
}: {
  status?: PostStatusFilter;
  page?: number;
}): string {
  const query = new URLSearchParams();
  if (status) {
    query.set('status', status);
  }
  if (page && page > 1) {
    query.set('page', String(page));
  }
  const qs = query.toString();
  return qs ? `/blog/mine?${qs}` : '/blog/mine';
}

export function formatPostDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

export function postDisplayDate(post: MyPost): { label: string; iso: string } {
  if (post.status === 'published') {
    return {
      label: 'Published',
      iso: post.publishedAt ?? post.updatedAt,
    };
  }
  return {
    label: 'Updated',
    iso: post.updatedAt,
  };
}
