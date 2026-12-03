import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Reservation } from './dashboard';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/auth', () => ({ requireRole: vi.fn() }));
vi.mock('./dashboard', () => ({ loadHotelDashboard: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND');
  },
}));

import { requireRole } from '@/lib/auth';
import { loadHotelDashboard } from './dashboard';
import HotelDashboardPage from './page';

const today = '2026-12-03';

function reservations(prefix: string, count: number): Reservation[] {
  return Array.from({ length: count }, (_, index) => ({
    _id: `${prefix}-${index + 1}`,
    reference: `${prefix}-${index + 1}`,
    guest: { _id: 'guest', name: 'Test Guest' },
    checkInDate: today,
    checkOutDate: '2026-12-04',
    status: 'confirmed',
  }));
}

function dashboard(count: number) {
  vi.mocked(loadHotelDashboard).mockResolvedValue({
    hotel: {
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
    },
    today,
    days: [today],
    rooms: [],
    availability: [],
    arrivals: reservations('arrival', count),
    departures: reservations('departure', count),
    latest: [],
  });
}

async function renderPage(
  searchParams: Record<string, string | string[] | undefined> = {},
) {
  render(
    await HotelDashboardPage({ searchParams: Promise.resolve(searchParams) }),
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

describe('daily reservation pagination (FE-33 / GEN-05)', () => {
  it.each([10, 11])(
    'shows at most ten rows per daily table with %i reservations, retaining full stat totals',
    async (count) => {
      dashboard(count);
      await renderPage();

      for (const name of ["Today's check-ins", "Today's check-outs"]) {
        expect(
          within(screen.getByRole('table', { name })).getAllByRole('row'),
        ).toHaveLength(11);
        const label = screen.getByText(name, { selector: 'dt' });
        expect(label.nextElementSibling).toHaveTextContent(String(count));
        const navigation = screen.queryByRole('navigation', {
          name: `${name} pagination`,
        });
        if (count > 10) expect(navigation).toBeInTheDocument();
        else expect(navigation).not.toBeInTheDocument();
      }
    },
  );

  it.each([
    ['arrivalsPage', "Today's check-ins", "Today's check-outs", 'arrival-11'],
    [
      'departuresPage',
      "Today's check-outs",
      "Today's check-ins",
      'departure-11',
    ],
  ])(
    'uses %s independently while preserving the other page and repeated URL criteria',
    async (key, selectedTable, otherTable, lastReference) => {
      dashboard(11);
      await renderPage({
        arrivalsPage: '1',
        departuresPage: '1',
        tag: ['one', 'two'],
        [key]: '2',
      });

      const selected = screen.getByRole('table', { name: selectedTable });
      expect(within(selected).getAllByRole('row')).toHaveLength(2);
      expect(within(selected).getByText(lastReference)).toBeInTheDocument();
      expect(
        within(screen.getByRole('table', { name: otherTable })).getAllByRole(
          'row',
        ),
      ).toHaveLength(11);

      const otherNavigation = screen.getByRole('navigation', {
        name: `${otherTable} pagination`,
      });
      const next = new URL(
        within(otherNavigation)
          .getByRole('link', { name: 'Next' })
          .getAttribute('href')!,
        'http://localhost',
      );
      expect(next.pathname).toBe('/moderator/hotel');
      expect(next.searchParams.get('arrivalsPage')).toBe('2');
      expect(next.searchParams.get('departuresPage')).toBe('2');
      expect(next.searchParams.getAll('tag')).toEqual(['one', 'two']);

      const previous = screen.getByRole('navigation', {
        name: `${selectedTable} pagination`,
      });
      expect(
        within(previous).getByRole('link', { name: 'Previous' }),
      ).toHaveAttribute('href', expect.stringContaining(`${key}=1`));
    },
  );

  it.each(['0', 'invalid', '3'])(
    'rejects invalid or unavailable daily pages (%s) with not found',
    async (page) => {
      dashboard(11);
      await expect(
        HotelDashboardPage({
          searchParams: Promise.resolve({ arrivalsPage: page }),
        }),
      ).rejects.toThrow('NOT_FOUND');
    },
  );
});
