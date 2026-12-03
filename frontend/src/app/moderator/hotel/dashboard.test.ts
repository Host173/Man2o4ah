// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Schemas } from '@/lib/api/types';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/api/server', () => ({ serverFetch: vi.fn() }));

import { serverFetch } from '@/lib/api/server';
import { loadHotelDashboard } from './dashboard';

const fetchMock = vi.mocked(serverFetch);
const now = new Date('2026-12-31T23:30:00-03:00');
const hotel: Schemas['HotelProfileResponseDto'] = {
  _id: 'hotel',
  name: 'Test Hotel',
  address: 'Test address',
  cityId: 'cairo',
  countryCode: 'EG',
  photos: [],
  amenities: [],
  checkInTime: '14:00',
  checkOutTime: '12:00',
  cancellationPolicy: { tiers: [] },
  isActive: true,
  ratingSummary: { average: null, count: 0 },
};

function reservation(
  _id: string,
  overrides: Partial<Schemas['ModeratorReservationDto']> = {},
): Schemas['ModeratorReservationDto'] {
  return {
    _id,
    guest: { _id: 'guest', name: 'Test Guest' },
    checkInDate: '2027-01-01',
    checkOutDate: '2027-01-02',
    status: 'confirmed',
    ...overrides,
  };
}

function page<T>(items: T[], page = 1, total = items.length) {
  return { items, page, total, limit: 50, totalPages: Math.ceil(total / 50) };
}

beforeEach(() => {
  fetchMock.mockReset();
});

describe('hotel dashboard (FE-33)', () => {
  it('uses UTC today, seven inclusive nights and confirmed arrivals/departures only', async () => {
    fetchMock.mockImplementation(async (path) => {
      if (path === '/hotels/hotel') return hotel;
      if (path.startsWith('/hotels/hotel/reservations')) {
        return page([
          reservation('arrival'),
          reservation('departure', {
            checkInDate: '2026-12-31',
            checkOutDate: '2027-01-01',
          }),
          reservation('completed-departure', {
            checkInDate: '2026-12-30',
            checkOutDate: '2027-01-01',
            status: 'completed',
          }),
          reservation('pending', { status: 'pending_payment' }),
          reservation('cancelled', { status: 'cancelled' }),
          reservation('expired', { status: 'expired' }),
        ]);
      }
      return page([
        {
          _id: 'room',
          name: '101',
          type: 'Double',
          isActive: true,
          nights: [
            { date: '2027-01-01', status: 'booked', reservationId: 'pending' },
            { date: '2027-01-02', status: 'blocked' },
            { date: '2027-01-03', status: 'available' },
          ],
        },
      ]);
    });

    const data = await loadHotelDashboard('hotel', now);
    expect(data.today).toBe('2027-01-01');
    expect(data.days).toHaveLength(7);
    expect(data.days.at(-1)).toBe('2027-01-07');
    expect(data.arrivals.map((item) => item._id)).toEqual(['arrival']);
    expect(data.departures.map((item) => item._id)).toEqual([
      'departure',
      'completed-departure',
    ]);
    expect(data.availability.slice(0, 3)).toEqual([
      { date: '2027-01-01', available: 0, booked: 1, blocked: 0 },
      { date: '2027-01-02', available: 0, booked: 0, blocked: 1 },
      { date: '2027-01-03', available: 1, booked: 0, blocked: 0 },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      '/hotels/hotel/availability?from=2027-01-01&to=2027-01-07&page=1&limit=50',
    );
  });

  it('includes later pages in totals and orders the latest ten by check-in date', async () => {
    const earlier = Array.from({ length: 50 }, (_, index) =>
      reservation(`old-${index}`, {
        checkInDate: '2026-12-01',
        checkOutDate: '2026-12-02',
        status: 'completed',
      }),
    );
    const rooms = Array.from({ length: 50 }, (_, index) => ({
      _id: `room-${index}`,
      name: `${index}`,
      type: 'Double',
      isActive: true,
      nights: [{ date: '2027-01-01', status: 'available' as const }],
    }));
    fetchMock.mockImplementation(async (path) => {
      if (path === '/hotels/hotel') return hotel;
      if (path.includes('/reservations')) {
        return path.includes('page=2')
          ? page([reservation('today')], 2, 51)
          : page(earlier, 1, 51);
      }
      return path.includes('page=2')
        ? page(
            [
              {
                ...rooms[0],
                _id: 'last-room',
                nights: [{ date: '2027-01-01', status: 'blocked' }],
              },
            ],
            2,
            51,
          )
        : page(rooms, 1, 51);
    });

    const data = await loadHotelDashboard('hotel', now);
    expect(data.arrivals).toHaveLength(1);
    expect(data.rooms).toHaveLength(51);
    expect(data.availability[0]).toEqual({
      date: '2027-01-01',
      available: 50,
      booked: 0,
      blocked: 1,
    });
    expect(data.latest).toHaveLength(10);
    expect(data.latest[0]._id).toBe('today');
  });

  it('keeps empty data empty and propagates API failures rather than showing zero totals', async () => {
    fetchMock.mockImplementation(async (path) =>
      path === '/hotels/hotel' ? hotel : page([]),
    );
    const empty = await loadHotelDashboard('hotel', now);
    expect(empty.latest).toEqual([]);
    expect(empty.rooms).toEqual([]);
    const failure = new Error('Backend unavailable');
    fetchMock.mockRejectedValue(failure);
    await expect(loadHotelDashboard('hotel', now)).rejects.toBe(failure);
  });
});
