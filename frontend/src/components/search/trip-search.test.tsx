import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { apiFetch } from '@/lib/api/client';
import { addDays, todayLocal } from './date-utils';
import type { FlightSearch } from './flight-search';
import { TripSearch } from './trip-search';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));

const NAMES: Record<string, string> = {
  CAI: 'Cairo International Airport',
  DXB: 'Dubai International Airport',
  LHR: 'London Heathrow Airport',
};

beforeEach(() => {
  push.mockReset();
  vi.mocked(apiFetch).mockImplementation(async (path: string) => {
    const q = new URLSearchParams(path.split('?')[1]).get('q') ?? '';
    const items = Object.entries(NAMES)
      .filter(([code]) => code === q.toUpperCase())
      .map(([code, name]) => ({
        _id: code,
        name,
        cityId: code.toLowerCase(),
        countryCode: 'GB',
        timeZone: 'UTC',
      }));
    return {
      items,
      page: 1,
      limit: 8,
      total: items.length,
      totalPages: 1,
    } as never;
  });
});

const depart = addDays(todayLocal(), 14);
const ret = addDays(todayLocal(), 21);

const first: Partial<FlightSearch> = {
  from: 'CAI',
  to: 'DXB',
  depart,
  return: ret,
  adults: 1,
  children: 0,
  infants: 0,
};
const second: Partial<FlightSearch> = {
  ...first,
  from: 'LHR',
  adults: 2,
  cabin: 'business',
};

describe('TripSearch', () => {
  it('shows only the flights form, without tabs, when there is no hotels tab', () => {
    render(<TripSearch variant="hero" />);
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(
      screen.getByRole('form', { name: 'Search flights' }),
    ).toBeInTheDocument();
  });

  it('shows Flights/Hotels tabs when a hotels tab is passed', async () => {
    const user = userEvent.setup();
    render(<TripSearch variant="hero" hotelsTab={<p>Hotel search</p>} />);
    expect(screen.getByRole('tab', { name: 'Flights' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(screen.getByRole('tab', { name: 'Hotels' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Hotel search');
  });

  it('collapses the compact form behind an "Edit search" disclosure', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <TripSearch variant="compact" initialFlights={first} />,
    );
    const edit = screen.getByRole('button', { name: 'Edit search' });
    expect(edit).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('form', { name: 'Search flights' }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/^CAI → DXB · .+ – .+ · 1 traveller · Any cabin$/),
    ).toBeInTheDocument();
    await user.click(edit);
    expect(edit).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('form', { name: 'Search flights' })).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('follows new URL criteria: summary and form both show the new search (GEN-14)', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <TripSearch variant="compact" initialFlights={first} />,
    );
    // Same-page navigation (a new search, or Back) re-renders with new criteria.
    rerender(<TripSearch variant="compact" initialFlights={second} />);
    expect(
      screen.getByText(/^LHR → DXB · .+ · 2 travellers · Business$/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Edit search' }));
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(push).toHaveBeenCalledWith(
      `/flights?from=LHR&to=DXB&depart=${depart}&return=${ret}&adults=2&children=0&infants=0&cabin=business`,
    );
  });
});
