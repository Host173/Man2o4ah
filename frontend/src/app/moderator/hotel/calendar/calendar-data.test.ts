// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/api/server', () => ({ serverFetch: vi.fn() }));

import { serverFetch } from '@/lib/api/server';
import { loadRoomCalendar } from './calendar-data';

const fetchMock = vi.mocked(serverFetch);

beforeEach(() => {
  fetchMock.mockReset();
});

describe('loadRoomCalendar (FE-38)', () => {
  it('asks for one page of ten rooms over the inclusive range', async () => {
    const rooms = { items: [], page: 2, limit: 10, total: 12, totalPages: 2 };
    fetchMock.mockResolvedValue(rooms);

    const result = await loadRoomCalendar(
      'hotel 1',
      { from: '2027-03-10', to: '2027-03-12' },
      2,
    );

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith(
      '/hotels/hotel%201/availability?from=2027-03-10&to=2027-03-12&page=2&limit=10',
    );
    expect(result).toEqual({
      rooms,
      nights: ['2027-03-10', '2027-03-11', '2027-03-12'],
    });
  });
});
