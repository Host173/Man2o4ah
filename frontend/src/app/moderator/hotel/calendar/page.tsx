import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BedDouble } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Pagination } from '@/components/ui/pagination';
import { StatusBadge } from '@/components/ui/status-badge';
import { TextLink } from '@/components/ui/text-link';
import { requireRole } from '@/lib/auth';
import { isApiError } from '@/lib/api/errors';
import type { Paginated } from '@/lib/api/types';
import {
  calendarRange,
  defaultRange,
  nightCell,
  pageNumber,
  type CalendarRange,
  type RoomNight,
} from './calendar';
import { loadRoomCalendar, type RoomStatus } from './calendar-data';
import { CalendarRangeForm } from './calendar-range-form';
import { HotelNavigation } from '../hotel-navigation';
import frame from '../dashboard.module.css';
import styles from './calendar.module.css';

export const metadata: Metadata = {
  title: 'Room calendar | Voyara',
  robots: { index: false, follow: false },
};

type SearchParams = Record<string, string | string[] | undefined>;

const nightHeader = new Intl.DateTimeFormat('en', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const longDate = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

function formatDate(date: string, format = longDate) {
  return format.format(new Date(`${date}T00:00:00Z`));
}

function NightStatus({ night }: { night: RoomNight | undefined }) {
  if (!night) return null;
  const cell = nightCell(night);
  return (
    <span className={styles.cell}>
      <StatusBadge tone={cell.tone} label={cell.label} />
      {cell.detail && (
        <span className={`type-caption ${night.reference ? 'num' : ''}`}>
          {cell.detail}
        </span>
      )}
    </span>
  );
}

/** One row per room, one column per night. */
function gridColumns(nights: string[]): DataTableColumn<RoomStatus>[] {
  return [
    {
      key: 'room',
      header: 'Room',
      render: (room) => (
        <span className={styles.room}>
          <span className="type-label">{room.name}</span>
          <span className="type-caption">{room.type}</span>
        </span>
      ),
    },
    ...nights.map((date): DataTableColumn<RoomStatus> => ({
      key: date,
      header: formatDate(date, nightHeader),
      render: (room) => (
        <NightStatus night={room.nights.find((n) => n.date === date)} />
      ),
    })),
  ];
}

function Legend() {
  return (
    <ul className={styles.legend} aria-label="What the statuses mean">
      <li>
        <StatusBadge tone="success" label="Available" />
        <span className="type-body-sm">Open for booking</span>
      </li>
      <li>
        <StatusBadge tone="info" label="Booked" />
        <span className="type-body-sm">
          Paid, with its reservation reference
        </span>
      </li>
      <li>
        <StatusBadge tone="warning" label="Booked" />
        <span className="type-body-sm">Unpaid hold, no reference yet</span>
      </li>
      <li>
        <StatusBadge tone="neutral" label="Blocked" />
        <span className="type-body-sm">
          Blocked dates, inactive room or outside the room&apos;s availability
        </span>
      </li>
    </ul>
  );
}

function RoomGrid({
  rooms,
  nights,
  range,
}: {
  rooms: Paginated<RoomStatus>;
  nights: string[];
  range: CalendarRange;
}) {
  if (rooms.total === 0) {
    return (
      <EmptyState
        icon={BedDouble}
        title="No rooms yet"
        description="Add a room and set its availability to see it here."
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
    );
  }
  return (
    <>
      <p className={frame.description}>
        <span className="num">{nights.length}</span>{' '}
        {nights.length === 1 ? 'night' : 'nights'} from{' '}
        <time dateTime={range.from}>{formatDate(range.from)}</time> to{' '}
        <time dateTime={range.to}>{formatDate(range.to)}</time> (UTC).
      </p>
      <Legend />
      <DataTable
        caption="Room calendar"
        columns={gridColumns(nights)}
        rows={rooms.items}
        rowKey={(room) => room._id}
        footer={
          <Pagination
            page={rooms.page}
            totalPages={rooms.totalPages}
            hrefFor={(page) =>
              `/moderator/hotel/calendar?${new URLSearchParams({ ...range, page: String(page) })}`
            }
            aria-label="Rooms pagination"
          />
        }
      />
    </>
  );
}

/** FE-38 / HTL-08: every room's status per night for a date range chosen in the URL. */
export default async function RoomCalendarPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const me = await requireRole('hotel_moderator');
  if (me.moderatorOf?.providerType !== 'hotel') notFound();
  const query = await searchParams;
  const page = pageNumber(query.page);
  if (page === null) notFound();

  const now = new Date();
  const result = calendarRange(query.from, query.to, now);

  // Invalid dates load nothing: the picker shows the message instead.
  let data: Awaited<ReturnType<typeof loadRoomCalendar>> | null = null;
  if (result.ok) {
    try {
      data = await loadRoomCalendar(
        me.moderatorOf.providerId,
        result.range,
        page,
      );
    } catch (error) {
      if (isApiError(error) && error.statusCode === 404) notFound();
      throw error; // calendar/error.tsx shows "Try again" on the same URL
    }
    if (data.rooms.total > 0 && page > data.rooms.totalPages) notFound();
  }

  return (
    <div className={frame.frame}>
      <HotelNavigation />
      <main id="main" className={frame.main}>
        <header className={frame.topBar}>
          <div>
            <p className="type-label">Hotel moderator</p>
            <h1 className="type-page-title">Room calendar</h1>
          </div>
          <Avatar name={me.name} />
        </header>
        <div className={styles.toolbar}>
          <CalendarRangeForm
            key={`${query.from}:${query.to}`}
            range={result.ok ? result.range : defaultRange(now)}
            today={now.toISOString().slice(0, 10)}
            error={result.ok ? undefined : result.message}
          />
          <div className={styles.links}>
            <TextLink href="/moderator/hotel/rooms" prefetch={false} arrow>
              Manage rooms
            </TextLink>
            <TextLink
              href="/moderator/hotel/reservations"
              prefetch={false}
              arrow
            >
              View reservations
            </TextLink>
          </div>
        </div>
        {result.ok && data && (
          <section aria-label="Rooms by night" className={frame.section}>
            <RoomGrid
              rooms={data.rooms}
              nights={data.nights}
              range={result.range}
            />
          </section>
        )}
      </main>
    </div>
  );
}
