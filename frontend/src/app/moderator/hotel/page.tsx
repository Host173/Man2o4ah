import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BedDouble, CalendarDays, CircleAlert } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { Pagination, type PaginationProps } from '@/components/ui/pagination';
import { StatusBadge, type StatusTone } from '@/components/ui/status-badge';
import { TextLink } from '@/components/ui/text-link';
import { requireRole } from '@/lib/auth';
import { isApiError } from '@/lib/api/errors';
import { loadHotelDashboard, type Reservation } from './dashboard';
import { HotelNavigation } from './hotel-navigation';
import styles from './dashboard.module.css';

export const metadata: Metadata = {
  title: 'Hotel dashboard | Voyara',
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function calendarDate(date: string) {
  return (
    <time dateTime={date}>
      {dateFormat.format(new Date(`${date}T00:00:00Z`))}
    </time>
  );
}

const statuses: Record<
  Reservation['status'],
  { label: string; tone: StatusTone }
> = {
  pending_payment: { label: 'Pending payment', tone: 'warning' },
  confirmed: { label: 'Confirmed', tone: 'success' },
  completed: { label: 'Completed', tone: 'neutral' },
  expired: { label: 'Expired', tone: 'neutral' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

const reservationColumns: DataTableColumn<Reservation>[] = [
  {
    key: 'reference',
    header: 'Reference',
    render: (row) => (
      <span className="num">{row.reference ?? 'Not assigned'}</span>
    ),
  },
  {
    key: 'guest',
    header: 'Guest',
    render: (row) => row.guest.name ?? 'Deleted user',
  },
  {
    key: 'checkInDate',
    header: 'Check-in',
    render: (row) => calendarDate(row.checkInDate),
  },
  {
    key: 'checkOutDate',
    header: 'Check-out',
    render: (row) => calendarDate(row.checkOutDate),
  },
  {
    key: 'status',
    header: 'Status',
    render: (row) => <StatusBadge {...statuses[row.status]} />,
  },
];

type SearchParams = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 10;

/** GEN-05: each daily list has its own URL page; other criteria remain untouched. */
function reservationPagination(
  total: number,
  key: 'arrivalsPage' | 'departuresPage',
  searchParams: SearchParams,
): PaginationProps {
  const requested = searchParams[key] ?? '1';
  if (typeof requested !== 'string' || !/^[1-9]\d*$/.test(requested))
    notFound();
  const page = Number(requested);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (!Number.isSafeInteger(page) || page > totalPages) notFound();

  return {
    page,
    totalPages,
    hrefFor: (nextPage) => {
      const query = new URLSearchParams();
      for (const [name, value] of Object.entries(searchParams)) {
        if (value === undefined) continue;
        for (const item of Array.isArray(value) ? value : [value]) {
          query.append(name, item);
        }
      }
      query.set(key, String(nextPage));
      return `/moderator/hotel?${query}`;
    },
  };
}

function ReservationTable({
  rows,
  caption,
  emptyTitle,
  pagination,
}: {
  rows: Reservation[];
  caption: string;
  emptyTitle: string;
  pagination?: PaginationProps;
}) {
  if (!rows.length) {
    return (
      <EmptyState
        icon={CalendarDays}
        headingLevel={3}
        title={emptyTitle}
        description="Open your reservations to see planned stays."
        action={
          <Button
            href="/moderator/hotel/reservations"
            prefetch={false}
            variant="primary"
          >
            View reservations
          </Button>
        }
      />
    );
  }
  return (
    <DataTable
      caption={caption}
      columns={reservationColumns}
      rows={
        pagination
          ? rows.slice(
              (pagination.page - 1) * PAGE_SIZE,
              pagination.page * PAGE_SIZE,
            )
          : rows
      }
      rowKey={(row) => row._id}
      footer={
        pagination && (
          <Pagination {...pagination} aria-label={`${caption} pagination`} />
        )
      }
    />
  );
}

export default async function HotelDashboardPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const me = await requireRole('hotel_moderator');
  if (me.moderatorOf?.providerType !== 'hotel') notFound();
  const query = await searchParams;

  let data: Awaited<ReturnType<typeof loadHotelDashboard>>;
  try {
    data = await loadHotelDashboard(me.moderatorOf.providerId);
  } catch (error) {
    if (isApiError(error) && error.statusCode === 404) notFound();
    throw error;
  }
  const { hotel, today, arrivals, departures, latest, rooms, availability } =
    data;
  const missingPhotos = hotel.photos.length === 0;
  const missingPolicies = hotel.cancellationPolicy.tiers.length === 0;

  return (
    <div className={styles.frame}>
      <HotelNavigation />
      <main id="main" className={styles.main}>
        <header className={styles.topBar}>
          <div>
            <p className="type-label">Hotel moderator</p>
            <h1 className="type-page-title">Hotel dashboard</h1>
            <p className={styles.hotelName}>{hotel.name}</p>
          </div>
          <Avatar name={me.name} />
        </header>
        <p className={styles.description}>
          {calendarDate(today)} (UTC) · Check-in {hotel.checkInTime} · Check-out{' '}
          {hotel.checkOutTime}
        </p>

        {(missingPhotos || missingPolicies) && (
          <section aria-labelledby="setup-title" className={styles.warning}>
            <div className={styles.warningTitle}>
              <Icon icon={CircleAlert} />
              <h2 id="setup-title" className="type-label">
                Finish setting up your hotel
              </h2>
            </div>
            <ul>
              {missingPhotos && (
                <li>
                  No hotel photos yet.{' '}
                  <TextLink href="/moderator/hotel/profile" prefetch={false}>
                    Add photos
                  </TextLink>
                </li>
              )}
              {missingPolicies && (
                <li>
                  No cancellation tiers configured.{' '}
                  <TextLink href="/moderator/hotel/policies" prefetch={false}>
                    Review policies
                  </TextLink>
                </li>
              )}
            </ul>
          </section>
        )}

        <dl className={styles.stats}>
          {[
            ["Today's check-ins", arrivals.length],
            ["Today's check-outs", departures.length],
            ['Rooms', rooms.length],
          ].map(([label, count]) => (
            <div key={label} className={styles.stat}>
              <dt className="type-label">{label}</dt>
              <dd className="type-price-lg num">{count}</dd>
            </div>
          ))}
        </dl>

        <section aria-labelledby="arrivals-title" className={styles.section}>
          <h2 id="arrivals-title" className="type-section-title">
            Today&apos;s check-ins
          </h2>
          <ReservationTable
            caption="Today's check-ins"
            rows={arrivals}
            emptyTitle="No check-ins today"
            pagination={reservationPagination(
              arrivals.length,
              'arrivalsPage',
              query,
            )}
          />
        </section>
        <section aria-labelledby="departures-title" className={styles.section}>
          <h2 id="departures-title" className="type-section-title">
            Today&apos;s check-outs
          </h2>
          <ReservationTable
            caption="Today's check-outs"
            rows={departures}
            emptyTitle="No check-outs today"
            pagination={reservationPagination(
              departures.length,
              'departuresPage',
              query,
            )}
          />
        </section>
        <section
          aria-labelledby="availability-title"
          className={styles.section}
        >
          <div className={styles.sectionHeader}>
            <h2 id="availability-title" className="type-section-title">
              Rooms over the next 7 days
            </h2>
            <TextLink href="/moderator/hotel/calendar" prefetch={false} arrow>
              View room calendar
            </TextLink>
          </div>
          <p className={styles.description}>
            Booked includes unpaid holds. Blocked includes inactive rooms and
            nights outside availability.
          </p>
          {rooms.length ? (
            <DataTable
              caption="Daily room availability"
              columns={[
                {
                  key: 'date',
                  header: 'Night (UTC)',
                  render: (row) => calendarDate(row.date),
                },
                { key: 'available', header: 'Free', numeric: true },
                { key: 'booked', header: 'Booked', numeric: true },
                { key: 'blocked', header: 'Blocked', numeric: true },
              ]}
              rows={availability}
              rowKey={(row) => row.date}
            />
          ) : (
            <EmptyState
              icon={BedDouble}
              headingLevel={3}
              title="No rooms yet"
              description="Add a room and set its availability to welcome guests."
              action={
                <Button
                  href="/moderator/hotel/rooms"
                  prefetch={false}
                  variant="primary"
                >
                  Manage rooms
                </Button>
              }
            />
          )}
        </section>
        <section aria-labelledby="latest-title" className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 id="latest-title" className="type-section-title">
              Latest reservations
            </h2>
            <TextLink
              href="/moderator/hotel/reservations"
              prefetch={false}
              arrow
            >
              View all reservations
            </TextLink>
          </div>
          <p className={styles.description}>
            Most recent check-in dates first.
          </p>
          <ReservationTable
            caption="Latest reservations"
            rows={latest}
            emptyTitle="No reservations yet"
          />
        </section>
      </main>
    </div>
  );
}
