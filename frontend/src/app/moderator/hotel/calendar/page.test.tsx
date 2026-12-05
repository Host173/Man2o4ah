import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomStatus } from './calendar-data';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth', () => ({ requireRole: vi.fn() }));
vi.mock('./calendar-data', () => ({ loadRoomCalendar: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => '/moderator/hotel/calendar',
}));

import { requireRole } from '@/lib/auth';
import { loadRoomCalendar } from './calendar-data';
import RoomCalendarPage from './page';

const nights = ['2027-03-10', '2027-03-11'];

function room(overrides: Partial<RoomStatus> = {}): RoomStatus {
  return {
    _id: 'room-1',
    name: 'Room 101',
    type: 'Double',
    isActive: true,
    nights: [
      {
        date: '2027-03-10',
        status: 'booked',
        reservationId: 'r1',
        reference: 'HRABC123',
      },
      { date: '2027-03-11', status: 'blocked', reason: 'blocked_range' },
    ],
    ...overrides,
  };
}

function calendar(items: RoomStatus[], page = 1, total = items.length) {
  vi.mocked(loadRoomCalendar).mockResolvedValue({
    rooms: {
      items,
      page,
      limit: 10,
      total,
      totalPages: Math.ceil(total / 10),
    },
    nights,
  });
}

async function renderPage(searchParams: Record<string, string | string[]>) {
  render(
    await RoomCalendarPage({ searchParams: Promise.resolve(searchParams) }),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(requireRole).mockResolvedValue({
    _id: 'moderator',
    name: 'Test Moderator',
    email: 'moderator@example.com',
    role: 'hotel_moderator',
    status: 'active',
    preferredCurrency: 'USD',
    mustChangePassword: false,
    moderatorOf: { providerType: 'hotel', providerId: 'hotel' },
  });
});

describe('room calendar page (FE-38 / HTL-08)', () => {
  it('shows a row per room with the reference on booked nights and why a night is blocked', async () => {
    calendar([room()]);
    await renderPage({ from: '2027-03-10', to: '2027-03-11' });

    expect(requireRole).toHaveBeenCalledWith('hotel_moderator');
    expect(loadRoomCalendar).toHaveBeenCalledWith(
      'hotel',
      { from: '2027-03-10', to: '2027-03-11' },
      1,
    );
    const table = screen.getByRole('table', { name: 'Room calendar' });
    expect(within(table).getAllByRole('columnheader')).toHaveLength(3);
    const row = within(table).getByRole('row', { name: /Room 101/ });
    expect(row).toHaveTextContent('Booked');
    expect(row).toHaveTextContent('HRABC123');
    expect(row).toHaveTextContent('Blocked dates');
  });

  it('keeps the date range in the pagination links', async () => {
    calendar([room()], 1, 11);
    await renderPage({ from: '2027-03-10', to: '2027-03-11' });

    const next = screen.getByRole('link', { name: 'Next' });
    expect(next).toHaveAttribute(
      'href',
      '/moderator/hotel/calendar?from=2027-03-10&to=2027-03-11&page=2',
    );
  });

  it('shows the next action when the hotel has no rooms', async () => {
    calendar([]);
    await renderPage({});

    expect(screen.getByRole('heading', { name: 'No rooms yet' })).toBeVisible();
    expect(
      screen.getAllByRole('link', { name: /Manage rooms/ }).length,
    ).toBeGreaterThan(0);
  });

  it('explains invalid dates without calling the API', async () => {
    await renderPage({ from: '2027-03-12', to: '2027-03-10' });

    expect(loadRoomCalendar).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'The end date must be on or after the start date.',
    );
  });

  it.each([['0'], ['abc']])('rejects page=%s with not found', async (page) => {
    await expect(
      RoomCalendarPage({ searchParams: Promise.resolve({ page }) }),
    ).rejects.toThrow('NOT_FOUND');
  });

  it('rejects a page after the last one with not found', async () => {
    calendar([], 3, 11);
    await expect(
      RoomCalendarPage({ searchParams: Promise.resolve({ page: '3' }) }),
    ).rejects.toThrow('NOT_FOUND');
  });
});
