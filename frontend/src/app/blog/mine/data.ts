import 'server-only';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import {
  PAGE_SIZE,
  type MyPost,
  type PostStatusFilter,
} from '@/components/blog/my-posts';

const MAX_BACKEND_LIMIT = 50;

/**
 * Loads the signed-in user's posts for `/blog/mine`.
 * When `status` is omitted, delegates directly to `GET /api/posts/mine?page&limit=10`.
 * Because `GET /api/posts/mine` on develop does not yet accept a `status` query parameter,
 * filtered views walk `limit=50` pages on the server, filter by status, and paginate.
 */
export async function loadMyPosts({
  status,
  page,
}: {
  status?: PostStatusFilter;
  page: number;
}): Promise<Schemas['PaginatedPostResponseDto']> {
  if (!status) {
    return serverFetch<Schemas['PaginatedPostResponseDto']>(
      `/posts/mine?page=${page}&limit=${PAGE_SIZE}`,
    );
  }

  const matched: MyPost[] = [];
  let currentPage = 1;
  let totalPagesFromBackend = 1;

  do {
    const res = await serverFetch<Schemas['PaginatedPostResponseDto']>(
      `/posts/mine?page=${currentPage}&limit=${MAX_BACKEND_LIMIT}`,
    );
    totalPagesFromBackend = res.totalPages;
    for (const item of res.items) {
      if (item.status === status) {
        matched.push(item);
      }
    }
    if (res.items.length === 0) break;
    currentPage += 1;
  } while (currentPage <= totalPagesFromBackend);

  const total = matched.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;

  return {
    items: matched.slice(start, start + PAGE_SIZE),
    page: safePage,
    limit: PAGE_SIZE,
    total,
    totalPages,
  };
}
