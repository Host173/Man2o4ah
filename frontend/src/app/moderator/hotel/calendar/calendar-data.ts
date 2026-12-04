import 'server-only';
import { serverFetch } from '@/lib/api/server';
import { withQuery } from '@/lib/api/query';
import type { Schemas } from '@/lib/api/types';
import { nightsIn, type CalendarRange } from './calendar';

export type RoomStatus = Schemas['ModeratorRoomStatusDto'];

/** GEN-05: ten rooms per page. */
export const ROOMS_PER_PAGE = 10;

/**
 * FE-38 / HTL-08: one page of rooms, each with a status for every night in the range.
 * `nights` are the grid's columns, so the header exists even when a page has no rooms.
 */
export async function loadRoomCalendar(
  hotelId: string,
  range: CalendarRange,
  page: number,
) {
  const rooms = await serverFetch<Schemas['ModeratorAvailabilityPageDto']>(
    withQuery(`/hotels/${encodeURIComponent(hotelId)}/availability`, {
      from: range.from,
      to: range.to,
      page,
      limit: ROOMS_PER_PAGE,
    }),
  );
  return { rooms, nights: nightsIn(range) };
}
