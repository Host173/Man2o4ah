import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { apiFetch } from '@/lib/api/client';
import { addDays, todayLocal } from './date-utils';
import type { FlightSearch } from './flight-search';
import { FlightSearchForm } from './flight-search-form';
import { RECENT_SEARCHES_KEY } from './recent-searches';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));

/**
 * Node 25+ has its own `localStorage` global, which hides jsdom's and is undefined without
 * `--localstorage-file`. Each test gets a fresh in-memory Storage so it doesn't depend on Node.
 */
class MemoryStorage implements Storage {
  private items = new Map<string, string>();
  get length() {
    return this.items.size;
  }
  clear() {
    this.items.clear();
  }
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  key(index: number) {
    return [...this.items.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
  setItem(key: string, value: string) {
    this.items.set(key, String(value));
  }
}

const AIRPORTS: Record<string, string> = {
  CAI: 'Cairo International Airport',
  DXB: 'Dubai International Airport',
};

beforeEach(() => {
  push.mockReset();
  Object.defineProperty(window, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
    writable: true,
  });
  vi.mocked(apiFetch).mockImplementation(async (path: string) => {
    const q = new URLSearchParams(path.split('?')[1]).get('q') ?? '';
    const items = Object.entries(AIRPORTS)
      .filter(
        ([code, name]) =>
          code.toLowerCase().includes(q.toLowerCase()) ||
          name.toLowerCase().includes(q.toLowerCase()),
      )
      .map(([code, name]) => ({
        _id: code,
        name,
        cityId: code.toLowerCase(),
        countryCode: 'EG',
        timeZone: 'Africa/Cairo',
      }));
    return (
      path.startsWith('/cities')
        ? { items: [], page: 1, limit: 3, total: 0, totalPages: 0 }
        : { items, page: 1, limit: 8, total: items.length, totalPages: 1 }
    ) as never;
  });
});

const today = todayLocal();
const depart = addDays(today, 14);
const ret = addDays(today, 21);

const full: Partial<FlightSearch> = {
  from: 'CAI',
  to: 'DXB',
  depart,
  return: ret,
  adults: 2,
  children: 1,
  infants: 0,
};

function setup(initial?: Partial<FlightSearch>) {
  const user = userEvent.setup();
  const utils = render(<FlightSearchForm variant="hero" initial={initial} />);
  return { user, ...utils };
}

const submit = () => screen.getByRole('button', { name: 'Search flights' });

describe('FlightSearchForm', () => {
  it('pushes the exact URL for a valid round trip', async () => {
    const { user } = setup(full);
    await user.click(submit());
    expect(push).toHaveBeenCalledWith(
      `/flights?from=CAI&to=DXB&depart=${depart}&return=${ret}&adults=2&children=1&infants=0`,
    );
  });

  it('drops the return date for a one-way search and adds a chosen cabin', async () => {
    const { user } = setup(full);
    await user.selectOptions(screen.getByLabelText('Trip'), 'One way');
    await user.selectOptions(screen.getByLabelText('Cabin'), 'Business');
    expect(
      screen.getByRole('button', { name: /^Depart / }),
    ).toHaveAccessibleName(
      expect.stringMatching(/^Depart \w{3} \d{1,2} \w{3}$/),
    );
    await user.click(submit());
    expect(push).toHaveBeenCalledWith(
      `/flights?from=CAI&to=DXB&depart=${depart}&adults=2&children=1&infants=0&cabin=business`,
    );
  });

  it('builds a search from typing and picking', async () => {
    const { user } = setup();
    await user.type(screen.getByRole('combobox', { name: 'From' }), 'cai');
    await user.click(await screen.findByRole('option', { name: /CAI/ }));
    await user.type(screen.getByRole('combobox', { name: 'To' }), 'dx');
    await user.click(await screen.findByRole('option', { name: /DXB/ }));
    await user.click(screen.getByRole('button', { name: /Depart – Return/ }));
    // Focus starts on today; arrows pick 14 and 21 days ahead.
    await user.keyboard('{ArrowDown>2/}{Enter}{ArrowDown}{Enter}');
    await user.click(screen.getByRole('button', { name: /Travellers/ }));
    await user.click(screen.getByRole('button', { name: 'Add an adult' }));
    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(submit());
    expect(push).toHaveBeenCalledWith(
      `/flights?from=CAI&to=DXB&depart=${depart}&return=${ret}&adults=2&children=0&infants=0`,
    );
  });

  it('shows every problem under its field and focuses the first', async () => {
    const { user } = setup();
    await user.click(submit());
    expect(push).not.toHaveBeenCalled();
    const from = screen.getByRole('combobox', { name: 'From' });
    expect(from).toHaveFocus();
    expect(from).toHaveAccessibleDescription('Choose a departure airport');
    expect(
      screen.getByRole('combobox', { name: 'To' }),
    ).toHaveAccessibleDescription('Choose an arrival airport');
    expect(
      screen.getByRole('button', { name: /Depart – Return/ }),
    ).toHaveAccessibleDescription('Choose a departure date');
    expect(screen.getAllByRole('alert')).toHaveLength(3);
  });

  it('rejects the same airport twice and focuses To', async () => {
    const { user } = setup({ ...full, to: 'CAI' });
    await user.click(submit());
    expect(push).not.toHaveBeenCalled();
    const to = screen.getByRole('combobox', { name: 'To' });
    expect(to).toHaveFocus();
    expect(to).toHaveAccessibleDescription(
      'Departure and arrival must be different airports',
    );
  });

  it('asks for an airport from the list when text was typed but not chosen', async () => {
    const { user } = setup({ ...full, from: undefined });
    await user.type(screen.getByRole('combobox', { name: 'From' }), 'zzz');
    await user.tab();
    expect(
      screen.getByRole('combobox', { name: 'From' }),
    ).toHaveAccessibleDescription('Choose an airport from the list');
    await user.click(submit());
    expect(
      screen.getByRole('combobox', { name: 'From' }),
    ).toHaveAccessibleDescription('Choose an airport from the list');
  });

  it('asks for a return date on a round trip without one', async () => {
    const { user } = setup({ ...full, return: undefined });
    await user.selectOptions(screen.getByLabelText('Trip'), 'Round trip');
    await user.click(submit());
    const dates = screen.getByRole('button', { name: /Depart – Return/ });
    expect(dates).toHaveFocus();
    expect(dates).toHaveAccessibleDescription('Choose a return date');
  });

  it('swaps departure and arrival', async () => {
    const { user } = setup(full);
    expect(
      await screen.findByDisplayValue('Cairo International Airport (CAI)'),
    ).toBe(screen.getByRole('combobox', { name: 'From' }));
    await screen.findByDisplayValue('Dubai International Airport (DXB)');
    await user.click(
      screen.getByRole('button', { name: 'Swap departure and arrival' }),
    );
    expect(screen.getByRole('combobox', { name: 'From' })).toHaveValue(
      'Dubai International Airport (DXB)',
    );
    expect(screen.getByRole('combobox', { name: 'To' })).toHaveValue(
      'Cairo International Airport (CAI)',
    );
    await user.click(submit());
    expect(push).toHaveBeenCalledWith(
      expect.stringMatching(/^\/flights\?from=DXB&to=CAI&/),
    );
  });

  it('saves a valid search to recent searches', async () => {
    const { user } = setup(full);
    await user.click(submit());
    expect(
      JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY)!),
    ).toEqual([
      `/flights?from=CAI&to=DXB&depart=${depart}&return=${ret}&adults=2&children=1&infants=0`,
    ]);
  });

  it('uses a "Search" button in the compact variant', async () => {
    const user = userEvent.setup();
    render(<FlightSearchForm variant="compact" initial={full} />);
    const form = screen.getByRole('form', { name: 'Search flights' });
    await user.click(within(form).getByRole('button', { name: 'Search' }));
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('has no axe violations, with errors shown', async () => {
    const { user, container } = setup();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(submit());
    expect(await axe(container)).toHaveNoViolations();
  });
});
