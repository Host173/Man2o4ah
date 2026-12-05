import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Building2, Plane, SearchX } from 'lucide-react';
import { ProvidersFilters } from '@/components/admin/providers-filters';
import { ProvidersTable } from '@/components/admin/providers-table';
import {
  parseProvidersQuery,
  providersApiPath,
  providersHref,
} from '@/components/admin/providers';
import styles from '@/components/admin/providers.module.css';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { serverFetch } from '@/lib/api/server';
import type { Schemas } from '@/lib/api/types';
import { requireRole } from '@/lib/auth';

export const metadata: Metadata = {
  title: 'Providers | Voyara',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function AdminProvidersPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireRole('admin');
  const rawQuery = await searchParams;
  const query = parseProvidersQuery(rawQuery);
  const data = await serverFetch<Schemas['PaginatedAdminProvidersResponseDto']>(
    providersApiPath(query),
  );

  if (data.total > 0 && query.page > data.totalPages) {
    redirect(providersHref({ ...query, page: data.totalPages }));
  }
  if (data.total === 0 && query.page > 1) {
    redirect(providersHref({ ...query, page: 1 }));
  }

  const hasFilters = Boolean(query.type || query.status || query.q);
  const showHeaderCreate = data.items.length > 0 || hasFilters;

  return (
    <main id="main" className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">Providers</h1>
          <p className={`${styles.subtitle} type-body-sm`}>
            Manage airlines, hotels, their active status, and assigned
            moderators.
          </p>
        </div>
        {showHeaderCreate && (
          <div className={styles.headerActions}>
            <Button
              variant="primary"
              iconStart={Plane}
              href="/admin/providers/new?type=airline"
              prefetch={false}
            >
              New airline
            </Button>
            <Button
              variant="secondary"
              iconStart={Building2}
              href="/admin/providers/new?type=hotel"
              prefetch={false}
            >
              New hotel
            </Button>
          </div>
        )}
      </header>

      <ProvidersFilters
        key={`${query.type ?? ''}:${query.status ?? ''}:${query.q ?? ''}`}
        type={query.type}
        status={query.status}
        q={query.q}
      />

      {data.items.length > 0 ? (
        <ProvidersTable
          providers={data.items}
          page={query.page}
          totalPages={data.totalPages}
          type={query.type}
          status={query.status}
          q={query.q}
        />
      ) : hasFilters ? (
        <EmptyState
          icon={SearchX}
          title="No matching providers"
          description="No airlines or hotels match the current filters."
          action={
            <Button
              variant="secondary"
              href="/admin/providers"
              prefetch={false}
            >
              Clear filters
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={Building2}
          title="No providers yet"
          description="Create an airline or hotel to begin onboarding moderators."
          action={
            <div className={styles.emptyActions}>
              <Button
                variant="primary"
                iconStart={Plane}
                href="/admin/providers/new?type=airline"
                prefetch={false}
              >
                New airline
              </Button>
              <Button
                variant="secondary"
                iconStart={Building2}
                href="/admin/providers/new?type=hotel"
                prefetch={false}
              >
                New hotel
              </Button>
            </div>
          }
        />
      )}
    </main>
  );
}
