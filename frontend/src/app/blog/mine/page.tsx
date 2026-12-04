import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FileText, PenSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { MyPostsList } from '@/components/blog/my-posts-list';
import {
  myPostsHref,
  parseMyPostsQuery,
  type PostStatusFilter,
} from '@/components/blog/my-posts';
import styles from '@/components/blog/my-posts.module.css';
import { requireRole } from '@/lib/auth';
import { loadMyPosts } from './data';

export const metadata: Metadata = {
  title: 'My posts | Voyara',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

const FILTER_OPTIONS: ReadonlyArray<{
  label: string;
  status?: PostStatusFilter;
}> = [
  { label: 'All' },
  { label: 'Drafts', status: 'draft' },
  { label: 'Published', status: 'published' },
];

export default async function MyPostsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole('user');
  const query = await searchParams;
  const { status, page } = parseMyPostsQuery(query);
  const data = await loadMyPosts({ status, page });

  if (data.total > 0 && page > data.totalPages) {
    redirect(myPostsHref({ status, page: data.totalPages }));
  }
  if (data.total === 0 && page > 1) {
    redirect(myPostsHref({ status, page: 1 }));
  }

  const showHeaderAction = data.items.length > 0 || Boolean(status);

  return (
    <main id="main" className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">My posts</h1>
          <p className={`${styles.subtitle} type-body-sm`}>
            Manage your drafts and published travel stories.
          </p>
        </div>
        {showHeaderAction && (
          <Button
            variant="primary"
            iconStart={PenSquare}
            href="/blog/new"
            prefetch={false}
          >
            Write a post
          </Button>
        )}
      </header>

      <nav aria-label="Filter posts by status" className={styles.filters}>
        {FILTER_OPTIONS.map((option) => {
          const active = status === option.status;
          return (
            <Link
              key={option.label}
              href={myPostsHref({ status: option.status })}
              prefetch={false}
              className={styles.filterLink}
              aria-current={active ? 'page' : undefined}
            >
              {option.label}
            </Link>
          );
        })}
      </nav>

      {data.items.length > 0 ? (
        <>
          <MyPostsList posts={data.items} page={page} status={status} />
          <div className={styles.paginationWrap}>
            <Pagination
              page={page}
              totalPages={data.totalPages}
              hrefFor={(nextPage) => myPostsHref({ status, page: nextPage })}
            />
          </div>
        </>
      ) : status ? (
        <EmptyState
          icon={FileText}
          title={status === 'draft' ? 'No draft posts' : 'No published posts'}
          description={
            status === 'draft'
              ? 'You have no saved drafts right now.'
              : 'None of your posts have been published yet.'
          }
          action={
            <Button variant="secondary" href="/blog/mine" prefetch={false}>
              Show all
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={PenSquare}
          title="No posts yet"
          description="Share a travel story or start a draft to come back to later."
          action={
            <Button variant="primary" href="/blog/new" prefetch={false}>
              Write your first post
            </Button>
          }
        />
      )}
    </main>
  );
}
