import { toPage } from '../../src/common/pagination/paginated.js';
import type { Paginated } from '../../src/common/pagination/paginated.js';
import type { HotelBookingsService } from '../../src/modules/hotel-bookings/hotel-bookings.service.js';
import type {
  AdminHotelReservationQuery,
  HotelProviderSummaryQuery,
  HotelProviderSummaryRow,
  HotelReservationAdminView,
} from '../../src/modules/hotel-bookings/hotel-bookings.types.js';
import type { PublicApi } from './public-api.js';

/** A working `HotelBookingsService` for other modules' tests: seeded reservations, kept in memory. */
export class FakeHotelBookingsService implements PublicApi<HotelBookingsService> {
  readonly bookings: HotelReservationAdminView[];

  constructor(bookings: HotelReservationAdminView[] = []) {
    // A deep copy, so a test that changes its fixtures can't affect another test.
    this.bookings = structuredClone(bookings);
  }

  listForAdmin(
    query: AdminHotelReservationQuery,
  ): Promise<Paginated<HotelReservationAdminView>> {
    const { status, from, to, page, limit } = query;
    const matching = this.bookings
      .filter((booking) => status === undefined || booking.status === status)
      .filter((booking) => from === undefined || booking.createdAt >= from)
      .filter((booking) => to === undefined || booking.createdAt <= to)
      // Same deterministic order as the real service: newest createdAt, then
      // newest id (bookingId is the _id hex) so ties never depend on seed order.
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() ||
          b.bookingId.localeCompare(a.bookingId),
      );
    const items = matching.slice((page - 1) * limit, page * limit);
    return Promise.resolve(
      toPage(structuredClone(items), matching.length, page, limit),
    );
  }

  summarizeByProvider(
    query: HotelProviderSummaryQuery,
  ): Promise<HotelProviderSummaryRow[]> {
    if (query.statuses.length === 0) return Promise.resolve([]);

    const statusSet = new Set(query.statuses);
    const grouped = new Map<string, HotelProviderSummaryRow>();

    for (const booking of this.bookings) {
      if (!statusSet.has(booking.status)) continue;
      if (query.from !== undefined && booking.createdAt < query.from) continue;
      if (query.to !== undefined && booking.createdAt > query.to) continue;

      const key = `${booking.providerId}:${booking.status}`;
      let row = grouped.get(key);
      if (!row) {
        row = {
          providerId: booking.providerId,
          status: booking.status,
          count: 0,
          totalMinor: 0,
        };
        grouped.set(key, row);
      }
      row.count += 1;
      row.totalMinor += booking.totalMinor;
    }

    const rows = [...grouped.values()].sort((a, b) =>
      a.providerId < b.providerId
        ? -1
        : a.providerId > b.providerId
          ? 1
          : a.status < b.status
            ? -1
            : a.status > b.status
              ? 1
              : 0,
    );
    return Promise.resolve(rows);
  }
}
