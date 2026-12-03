import 'server-only';
import { serverFetch } from '@/lib/api/server';
import { withQuery } from '@/lib/api/query';
import type { Paginated, Schemas } from '@/lib/api/types';

export type Reservation = Schemas['ModeratorReservationDto'];

async function allPages<T>(
  path: string,
  query: Record<string, string> = {},
): Promise<T[]> {
  const getPage = (page: number) =>
    serverFetch<Paginated<T>>(withQuery(path, { ...query, page, limit: 50 }));
  const first = await getPage(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
      getPage(index + 2),
    ),
  );
  return [...first.items, ...rest.flatMap((page) => page.items)];
}

/** FE-33 / HTL-08 / HTL-22: aggregate every API page, not just the first ten rooms or stays. */
export async function loadHotelDashboard(hotelId: string, now = new Date()) {
  const midnight = new Date(now);
  midnight.setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(midnight.getTime() + index * 86_400_000)
      .toISOString()
      .slice(0, 10),
  );
  const today = days[0];
  const base = `/hotels/${encodeURIComponent(hotelId)}`;
  const [hotel, reservations, rooms] = await Promise.all([
    serverFetch<Schemas['HotelProfileResponseDto']>(base),
    allPages<Reservation>(`${base}/reservations`),
    allPages<Schemas['ModeratorRoomStatusDto']>(`${base}/availability`, {
      from: today,
      to: days[6],
    }),
  ]);
  return {
    hotel,
    today,
    days,
    rooms,
    arrivals: reservations.filter(
      (item) => item.status === 'confirmed' && item.checkInDate === today,
    ),
    departures: reservations.filter(
      (item) =>
        (item.status === 'confirmed' || item.status === 'completed') &&
        item.checkOutDate === today,
    ),
    latest: [...reservations]
      .sort(
        (a, b) =>
          b.checkInDate.localeCompare(a.checkInDate) ||
          a._id.localeCompare(b._id),
      )
      .slice(0, 10),
    availability: days.map((date) => {
      const counts = { date, available: 0, booked: 0, blocked: 0 };
      for (const room of rooms) {
        const night = room.nights.find((night) => night.date === date);
        if (night) counts[night.status]++;
      }
      return counts;
    }),
  };
}
