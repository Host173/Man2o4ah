import { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import { FakeFlightBookingsService } from '../../../test/fakes/flight-bookings.fake.js';
import { FakeHotelBookingsService } from '../../../test/fakes/hotel-bookings.fake.js';
import { BookingType } from '../../common/database/booking-type.js';
import { ProviderType } from '../accounts/schemas/user.schema.js';
import type { FlightBookingAdminView } from '../flight-bookings/flight-bookings.types.js';
import type { HotelReservationAdminView } from '../hotel-bookings/hotel-bookings.types.js';
import { AnalyticsService } from './analytics.service.js';
import type { ProviderAnalyticsQueryDto } from './dto/provider-analytics-query.dto.js';

function makeId(prefix: string, index: number): string {
  return `${prefix}${String(index).padStart(23, '0')}`.slice(0, 24);
}

function makeQuery(
  overrides: Partial<ProviderAnalyticsQueryDto> = {},
): ProviderAnalyticsQueryDto {
  return {
    from: '2026-11-10',
    to: '2026-11-15',
    page: 1,
    limit: 10,
    ...overrides,
  };
}

function makeFlightBooking(
  index: number,
  providerId: string,
  status: FlightBookingAdminView['status'],
  totalMinor: number,
  createdAt: Date,
): FlightBookingAdminView {
  return {
    bookingType: BookingType.FLIGHT,
    bookingId: makeId('f', index),
    reference: `FB-${index}`,
    userId: makeId('u', index),
    providerId,
    startAt: new Date('2026-12-01T10:00:00.000Z'),
    endAt: new Date('2026-12-01T14:00:00.000Z'),
    totalMinor,
    currency: 'USD',
    status,
    createdAt,
  };
}

function makeHotelBooking(
  index: number,
  providerId: string,
  status: HotelReservationAdminView['status'],
  totalMinor: number,
  createdAt: Date,
): HotelReservationAdminView {
  return {
    bookingType: BookingType.HOTEL,
    bookingId: makeId('h', index),
    reference: `HB-${index}`,
    userId: makeId('v', index),
    providerId,
    startAt: new Date('2026-12-05T15:00:00.000Z'),
    endAt: new Date('2026-12-08T11:00:00.000Z'),
    totalMinor,
    currency: 'USD',
    status,
    createdAt,
  };
}

function createService(
  flightSeed: FlightBookingAdminView[],
  hotelSeed: HotelReservationAdminView[],
  currency = 'USD',
) {
  const flights = new FakeFlightBookingsService(flightSeed);
  const hotels = new FakeHotelBookingsService(hotelSeed);
  const config = {
    get: vi.fn((key: string) =>
      key === 'PLATFORM_CURRENCY' ? currency : undefined,
    ),
  } as unknown as ConfigService;

  return {
    service: new AnalyticsService(flights as never, hotels as never, config),
    flights,
    hotels,
  };
}

describe('AnalyticsService (BON-01)', () => {
  it('groups across airlines and hotels, counts statuses properly, sums integer minor units, and excludes pending/expired and out-of-range dates', async () => {
    const a1 = makeId('a', 1);
    const a2 = makeId('a', 2);
    const h1 = makeId('b', 1);
    const hCancelledOnly = makeId('b', 2);
    const hPendingOnly = makeId('b', 3);

    const flightsSeed: FlightBookingAdminView[] = [
      // On exact start boundary (Nov 10 00:00:00.000Z)
      makeFlightBooking(
        1,
        a1,
        'confirmed',
        10050,
        new Date('2026-11-10T00:00:00.000Z'),
      ),
      // On exact end boundary (Nov 15 23:59:59.999Z)
      makeFlightBooking(
        2,
        a1,
        'completed',
        20025,
        new Date('2026-11-15T23:59:59.999Z'),
      ),
      // Cancelled adds 0 revenue but counts toward bookings
      makeFlightBooking(
        3,
        a1,
        'cancelled',
        99999,
        new Date('2026-11-12T12:00:00.000Z'),
      ),
      // Pending and expired never count and add no revenue
      makeFlightBooking(
        4,
        a1,
        'pending_payment',
        50000,
        new Date('2026-11-12T12:00:00.000Z'),
      ),
      makeFlightBooking(
        5,
        a1,
        'expired',
        50000,
        new Date('2026-11-12T12:00:00.000Z'),
      ),
      // Outside range (1ms before Nov 10 and 1ms after Nov 15)
      makeFlightBooking(
        6,
        a1,
        'confirmed',
        88888,
        new Date('2026-11-09T23:59:59.999Z'),
      ),
      makeFlightBooking(
        7,
        a1,
        'completed',
        88888,
        new Date('2026-11-16T00:00:00.000Z'),
      ),
      makeFlightBooking(
        8,
        a2,
        'confirmed',
        15000,
        new Date('2026-11-11T10:00:00.000Z'),
      ),
    ];

    const hotelsSeed: HotelReservationAdminView[] = [
      makeHotelBooking(
        1,
        h1,
        'completed',
        45000,
        new Date('2026-11-14T08:00:00.000Z'),
      ),
      makeHotelBooking(
        2,
        hCancelledOnly,
        'cancelled',
        32000,
        new Date('2026-11-13T08:00:00.000Z'),
      ),
      makeHotelBooking(
        3,
        hPendingOnly,
        'pending_payment',
        25000,
        new Date('2026-11-13T08:00:00.000Z'),
      ),
    ];

    const { service } = createService(flightsSeed, hotelsSeed);

    const res = await service.getProviderAnalytics(makeQuery());

    expect(res).toEqual({
      items: [
        {
          providerType: ProviderType.HOTEL,
          providerId: h1,
          confirmed: 0,
          completed: 1,
          cancelled: 0,
          bookings: 1,
          revenueMinor: 45000,
        },
        {
          providerType: ProviderType.AIRLINE,
          providerId: a1,
          confirmed: 1,
          completed: 1,
          cancelled: 1,
          bookings: 3,
          revenueMinor: 30075,
        },
        {
          providerType: ProviderType.AIRLINE,
          providerId: a2,
          confirmed: 1,
          completed: 0,
          cancelled: 0,
          bookings: 1,
          revenueMinor: 15000,
        },
        {
          providerType: ProviderType.HOTEL,
          providerId: hCancelledOnly,
          confirmed: 0,
          completed: 0,
          cancelled: 1,
          bookings: 1,
          revenueMinor: 0,
        },
      ],
      page: 1,
      limit: 10,
      total: 4,
      totalPages: 1,
      summary: {
        from: '2026-11-10',
        to: '2026-11-15',
        currency: 'USD',
        bookings: 6,
        revenueMinor: 90075,
      },
    });
  });

  it('returns empty items and zero summary totals for an empty period', async () => {
    const { service } = createService([], []);

    const res = await service.getProviderAnalytics(makeQuery());

    expect(res).toEqual({
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      summary: {
        from: '2026-11-10',
        to: '2026-11-15',
        currency: 'USD',
        bookings: 0,
        revenueMinor: 0,
      },
    });
  });

  it('aggregates datasets larger than 50 bookings in one call without duplicates or gaps', async () => {
    const p1 = makeId('a', 1);
    const p2 = makeId('a', 2);
    const flightsSeed: FlightBookingAdminView[] = Array.from(
      { length: 120 },
      (_, idx) =>
        makeFlightBooking(
          idx + 1,
          idx % 2 === 0 ? p1 : p2,
          'confirmed',
          1000,
          new Date(Date.UTC(2026, 10, 11, 0, idx, 0)),
        ),
    );

    const { service, flights } = createService(flightsSeed, []);
    const listSpy = vi.spyOn(flights, 'listForAdmin');
    const summarySpy = vi.spyOn(flights, 'summarizeByProvider');

    const res = await service.getProviderAnalytics(makeQuery());

    expect(listSpy).not.toHaveBeenCalled();
    expect(summarySpy).toHaveBeenCalledTimes(1);
    expect(res.summary).toEqual({
      from: '2026-11-10',
      to: '2026-11-15',
      currency: 'USD',
      bookings: 120,
      revenueMinor: 120000,
    });
    expect(res.items).toHaveLength(2);
    expect(res.items[0]).toMatchObject({
      providerId: p1,
      bookings: 60,
      revenueMinor: 60000,
    });
    expect(res.items[1]).toMatchObject({
      providerId: p2,
      bookings: 60,
      revenueMinor: 60000,
    });
  });

  it('does not double-count confirmed bookings when a pending hold arrives during aggregation', async () => {
    const p1 = makeId('a', 1);
    const flightsSeed: FlightBookingAdminView[] = Array.from(
      { length: 120 },
      (_, idx) =>
        makeFlightBooking(
          idx + 1,
          p1,
          'confirmed',
          1000,
          new Date(Date.UTC(2026, 10, 11, 0, idx, 0)),
        ),
    );

    const { service, flights, hotels } = createService(flightsSeed, []);
    const originalList = flights.listForAdmin.bind(flights);
    let injected = false;
    const flightListSpy = vi
      .spyOn(flights, 'listForAdmin')
      .mockImplementation(async (query) => {
        const result = await originalList(query);
        if (!injected && query.page === 1) {
          injected = true;
          flights.bookings.push(
            makeFlightBooking(
              999,
              p1,
              'pending_payment',
              9999,
              new Date('2026-11-15T12:00:00.000Z'),
            ),
          );
        }
        return result;
      });
    const hotelListSpy = vi.spyOn(hotels, 'listForAdmin');
    const summarySpy = vi.spyOn(flights, 'summarizeByProvider');

    const res = await service.getProviderAnalytics(makeQuery());

    expect(flightListSpy).not.toHaveBeenCalled();
    expect(hotelListSpy).not.toHaveBeenCalled();
    expect(summarySpy).toHaveBeenCalledTimes(1);
    expect(res.summary.bookings).toBe(120);
    expect(res.summary.revenueMinor).toBe(120000);
  });

  it('calls only the requested type service and keeps summary period-wide across pages', async () => {
    const a1 = makeId('a', 1);
    const a2 = makeId('a', 2);
    const h1 = makeId('b', 1);
    const { service, flights, hotels } = createService(
      [
        makeFlightBooking(
          1,
          a1,
          'confirmed',
          5000,
          new Date('2026-11-11T10:00:00.000Z'),
        ),
        makeFlightBooking(
          2,
          a2,
          'completed',
          3000,
          new Date('2026-11-12T10:00:00.000Z'),
        ),
      ],
      [
        makeHotelBooking(
          1,
          h1,
          'confirmed',
          7000,
          new Date('2026-11-12T10:00:00.000Z'),
        ),
      ],
    );
    const flightSpy = vi.spyOn(flights, 'summarizeByProvider');
    const hotelSpy = vi.spyOn(hotels, 'summarizeByProvider');

    const airlinePage2 = await service.getProviderAnalytics(
      makeQuery({ type: ProviderType.AIRLINE, page: 2, limit: 1 }),
    );
    expect(hotelSpy).not.toHaveBeenCalled();
    expect(flightSpy).toHaveBeenCalledTimes(1);
    expect(airlinePage2.items).toEqual([
      {
        providerType: ProviderType.AIRLINE,
        providerId: a2,
        confirmed: 0,
        completed: 1,
        cancelled: 0,
        bookings: 1,
        revenueMinor: 3000,
      },
    ]);
    expect(airlinePage2.summary).toEqual({
      from: '2026-11-10',
      to: '2026-11-15',
      currency: 'USD',
      bookings: 2,
      revenueMinor: 8000,
    });

    flightSpy.mockClear();
    const hotelOnly = await service.getProviderAnalytics(
      makeQuery({ type: ProviderType.HOTEL }),
    );
    expect(flightSpy).not.toHaveBeenCalled();
    expect(hotelSpy).toHaveBeenCalledTimes(1);
    expect(hotelOnly.summary.revenueMinor).toBe(7000);
  });
});
