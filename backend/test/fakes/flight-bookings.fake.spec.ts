import type { FlightBookingAdminView } from '../../src/modules/flight-bookings/flight-bookings.types.js';
import { FakeFlightBookingsService } from './flight-bookings.fake.js';

function booking(
  bookingId: string,
  createdAt: string,
  status: FlightBookingAdminView['status'] = 'confirmed',
): FlightBookingAdminView {
  return {
    bookingType: 'flight',
    bookingId,
    reference: status === 'pending_payment' ? undefined : 'FBABC123',
    userId: 'user-1',
    providerId: 'airline-1',
    startAt: new Date('2026-12-01T08:00:00.000Z'),
    endAt: new Date('2026-12-08T08:00:00.000Z'),
    totalMinor: 25000,
    currency: 'USD',
    status,
    createdAt: new Date(createdAt),
  };
}

const seed = [
  booking('b-1', '2026-11-01T10:00:00.000Z'),
  booking('b-2', '2026-11-02T10:00:00.000Z', 'cancelled'),
  booking('b-3', '2026-11-03T10:00:00.000Z', 'pending_payment'),
];

const ids = (items: FlightBookingAdminView[]) =>
  items.map((item) => item.bookingId);

describe('FakeFlightBookingsService.listForAdmin', () => {
  it('returns an empty page when nothing is seeded', async () => {
    const bookings = new FakeFlightBookingsService();
    await expect(
      bookings.listForAdmin({ page: 1, limit: 10 }),
    ).resolves.toEqual({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    });
  });

  it('lists every booking, newest createdAt first', async () => {
    const bookings = new FakeFlightBookingsService(seed);
    const page = await bookings.listForAdmin({ page: 1, limit: 10 });
    expect(ids(page.items)).toEqual(['b-3', 'b-2', 'b-1']);
    expect(page.total).toBe(3);
  });

  it('filters by status', async () => {
    const bookings = new FakeFlightBookingsService(seed);
    const page = await bookings.listForAdmin({
      status: 'cancelled',
      page: 1,
      limit: 10,
    });
    expect(ids(page.items)).toEqual(['b-2']);
    expect(page.total).toBe(1);
  });

  it('includes bookings created exactly at from and to', async () => {
    const bookings = new FakeFlightBookingsService(seed);
    const page = await bookings.listForAdmin({
      from: new Date('2026-11-01T10:00:00.000Z'),
      to: new Date('2026-11-02T10:00:00.000Z'),
      page: 1,
      limit: 10,
    });
    expect(ids(page.items)).toEqual(['b-2', 'b-1']);
  });

  it('excludes bookings one millisecond outside the range', async () => {
    const bookings = new FakeFlightBookingsService(seed);
    const page = await bookings.listForAdmin({
      from: new Date('2026-11-01T10:00:00.001Z'),
      to: new Date('2026-11-03T09:59:59.999Z'),
      page: 1,
      limit: 10,
    });
    expect(ids(page.items)).toEqual(['b-2']);
  });

  it('orders equal-createdAt bookings by newest id, independent of seed order', async () => {
    const tied = '2026-11-05T10:00:00.000Z';
    const bookings = new FakeFlightBookingsService([
      booking('b-1', tied),
      booking('b-3', tied),
      booking('b-2', tied),
    ]);
    expect(
      ids((await bookings.listForAdmin({ page: 1, limit: 10 })).items),
    ).toEqual(['b-3', 'b-2', 'b-1']);
  });

  it('paginates and keeps the total', async () => {
    const bookings = new FakeFlightBookingsService(seed);
    const second = await bookings.listForAdmin({ page: 2, limit: 2 });
    expect(ids(second.items)).toEqual(['b-1']);
    expect(second).toMatchObject({
      page: 2,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });

  it('returns no items past the last page', async () => {
    const bookings = new FakeFlightBookingsService(seed);
    const page = await bookings.listForAdmin({ page: 3, limit: 2 });
    expect(page.items).toEqual([]);
    expect(page.total).toBe(3);
  });

  it('copies its data, so callers and fixtures cannot change each other', async () => {
    const fixtures = [booking('b-1', '2026-11-01T10:00:00.000Z')];
    const bookings = new FakeFlightBookingsService(fixtures);
    fixtures[0].status = 'cancelled';
    const first = await bookings.listForAdmin({ page: 1, limit: 10 });
    first.items[0].totalMinor = 0;
    const second = await bookings.listForAdmin({ page: 1, limit: 10 });
    expect(second.items[0]).toMatchObject({
      status: 'confirmed',
      totalMinor: 25000,
    });
  });

  describe('summarizeByProvider (BON-01)', () => {
    it('groups by providerId and status, filters statuses and date bounds, and sums integer minor units', async () => {
      const bookings = new FakeFlightBookingsService([
        {
          ...booking('b-1', '2026-11-01T00:00:00.000Z', 'confirmed'),
          providerId: 'a-2',
          totalMinor: 10050,
        },
        {
          ...booking('b-2', '2026-11-02T23:59:59.999Z', 'confirmed'),
          providerId: 'a-2',
          totalMinor: 20025,
        },
        {
          ...booking('b-3', '2026-11-02T12:00:00.000Z', 'cancelled'),
          providerId: 'a-1',
          totalMinor: 99999,
        },
        {
          ...booking('b-4', '2026-11-02T12:00:00.000Z', 'pending_payment'),
          providerId: 'a-2',
          totalMinor: 50000,
        },
        {
          ...booking('b-5', '2026-10-31T23:59:59.999Z', 'confirmed'),
          providerId: 'a-2',
          totalMinor: 77777,
        },
        {
          ...booking('b-6', '2026-11-03T00:00:00.000Z', 'completed'),
          providerId: 'a-2',
          totalMinor: 77777,
        },
      ]);

      const rows = await bookings.summarizeByProvider({
        statuses: ['confirmed', 'completed', 'cancelled'],
        from: new Date('2026-11-01T00:00:00.000Z'),
        to: new Date('2026-11-02T23:59:59.999Z'),
      });

      expect(rows).toEqual([
        {
          providerId: 'a-1',
          status: 'cancelled',
          count: 1,
          totalMinor: 99999,
        },
        {
          providerId: 'a-2',
          status: 'confirmed',
          count: 2,
          totalMinor: 30075,
        },
      ]);
    });

    it('returns [] for empty statuses or an empty period', async () => {
      const bookings = new FakeFlightBookingsService(seed);
      await expect(
        bookings.summarizeByProvider({ statuses: [] }),
      ).resolves.toEqual([]);
      await expect(
        bookings.summarizeByProvider({
          statuses: ['confirmed'],
          from: new Date('2026-12-01T00:00:00.000Z'),
          to: new Date('2026-12-02T00:00:00.000Z'),
        }),
      ).resolves.toEqual([]);
    });
  });
});
