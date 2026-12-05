import { Flag } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ReportCard } from '@/components/admin/report-card';
import {
  parseReportsQuery,
  REPORT_FILTER_OPTIONS,
  reportsHref,
} from '@/components/admin/reports';
import styles from '@/components/admin/reports.module.css';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { requireRole } from '@/lib/auth';
import { loadReports } from './data';

export const metadata: Metadata = {
  title: 'Reports | Voyara',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole('admin');
  const query = await searchParams;
  const { status, page } = parseReportsQuery(query);
  const data = await loadReports({ status, page });

  if (data.total > 0 && page > data.totalPages) {
    redirect(reportsHref({ status, page: data.totalPages }));
  }
  if (data.total === 0 && page > 1) {
    redirect(reportsHref({ status, page: 1 }));
  }

  return (
    <main id="main" className={styles.page}>
      <header className={styles.header}>
        <h1 className="type-page-title">Reports</h1>
        <p className={`${styles.subtitle} type-body-sm`}>
          Review reported community content and take moderation action.
        </p>
      </header>

      <nav aria-label="Filter reports by status" className={styles.filters}>
        {REPORT_FILTER_OPTIONS.map((option) => {
          const active = status === option.status;
          return (
            <Link
              key={option.status}
              href={reportsHref({ status: option.status })}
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
          <ul className={styles.list}>
            {data.items.map((report) => (
              <li key={report._id}>
                <ReportCard report={report} />
              </li>
            ))}
          </ul>
          <div className={styles.paginationWrap}>
            <Pagination
              page={page}
              totalPages={data.totalPages}
              hrefFor={(nextPage) => reportsHref({ status, page: nextPage })}
            />
          </div>
        </>
      ) : status === 'open' ? (
        <EmptyState
          icon={Flag}
          title="No open reports"
          description="There are no open reports waiting for review right now."
          action={
            <Button
              variant="secondary"
              href="/admin/reports?status=dismissed"
              prefetch={false}
            >
              View resolved reports
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={Flag}
          title="No reports in this view"
          description="No reports match this status filter."
          action={
            <Button variant="secondary" href="/admin/reports" prefetch={false}>
              Back to open reports
            </Button>
          }
        />
      )}
    </main>
  );
}
