import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { apiFetch } from '@/lib/api/client';
import { AirportCombobox } from './airport-combobox';

vi.mock('@/lib/api/client', () => ({ apiFetch: vi.fn() }));

const mockFetch = vi.mocked(apiFetch);

type Airport = {
  _id: string;
  name: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
};

const airport = (
  code: string,
  name: string,
  cityId: string,
  countryCode = 'EG',
): Airport => ({
  _id: code,
  name,
  cityId,
  countryCode,
  timeZone: 'Africa/Cairo',
});

const CAI = airport('CAI', 'Cairo International Airport', 'cairo');
const SPX = airport('SPX', 'Sphinx International Airport', 'cairo');
const CAN = airport(
  'CAN',
  'Guangzhou Baiyun International Airport',
  'guangzhou',
  'CN',
);

const page = <T,>(items: T[]) => ({
  items,
  page: 1,
  limit: 8,
  total: items.length,
  totalPages: 1,
});

type Handler = (path: string) => unknown;

/** Answers every call from `handler`, which can return a value, a promise or throw. */
function serve(handler: Handler) {
  mockFetch.mockImplementation(async (path: string) => handler(path) as never);
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function Harness({ onChange }: { onChange?: (code: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <AirportCombobox
      id="from"
      label="From"
      value={value}
      onChange={(code) => {
        setValue(code);
        onChange?.(code);
      }}
    />
  );
}

const pause = () =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(250);
  });

function setup(ui = <Harness />) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const utils = render(ui);
  const input = screen.getByRole('combobox', { name: 'From' });
  return { user, input, ...utils };
}

beforeEach(() => {
  // The clock also follows real time, so Testing Library's polling still runs.
  vi.useFakeTimers({ shouldAdvanceTime: true });
  mockFetch.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AirportCombobox', () => {
  it('is a labelled combobox with a listbox popup', () => {
    const { input } = setup();
    expect(input).toHaveAttribute('aria-autocomplete', 'list');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(
      document.getElementById(input.getAttribute('aria-controls')!),
    ).toHaveAttribute('role', 'listbox');
  });

  it('sends one request batch per typing pause, from two characters', async () => {
    serve((path) => (path.startsWith('/cities') ? page([]) : page([CAI])));
    const { user, input } = setup();
    await user.type(input, 'c');
    await pause();
    expect(mockFetch).not.toHaveBeenCalled();
    await user.type(input, 'ai');
    expect(mockFetch).not.toHaveBeenCalled();
    expect(screen.getByText('Searching…')).toBeInTheDocument();
    await pause();
    expect(mockFetch.mock.calls.map(([path]) => path)).toEqual([
      '/airports?q=cai&limit=8',
      '/cities?q=cai&limit=3',
    ]);
    expect(
      await screen.findByRole('option', { name: /CAI/ }),
    ).toBeInTheDocument();
  });

  it('ignores an older response that resolves after a newer one', async () => {
    const older = deferred<unknown>();
    const newer = deferred<unknown>();
    serve((path) => {
      if (path.startsWith('/cities')) return page([]);
      return path.includes('q=ca&') ? older.promise : newer.promise;
    });
    const { user, input } = setup();
    await user.type(input, 'ca');
    await pause();
    await user.type(input, 'i');
    await pause();
    await act(async () => {
      newer.resolve(page([CAI]));
    });
    await act(async () => {
      older.resolve(page([CAN]));
    });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    expect(screen.getByRole('option', { name: /CAI/ })).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: /CAN/ }),
    ).not.toBeInTheDocument();
  });

  it("adds a matched city's airports after the direct matches, with the city and country", async () => {
    serve((path) => {
      if (path.startsWith('/cities'))
        return page([{ _id: 'cairo', name: 'Cairo', countryCode: 'EG' }]);
      if (path.includes('cityId=cairo')) return page([CAI, SPX]);
      return page([CAI]);
    });
    const { user, input } = setup();
    await user.type(input, 'cairo');
    await pause();
    const options = await screen.findAllByRole('option');
    expect(mockFetch).toHaveBeenCalledWith(
      '/airports?cityId=cairo&limit=8',
      expect.anything(),
    );
    expect(options.map((o) => o.textContent)).toEqual([
      'CAI · Cairo International AirportCairo, Egypt',
      'SPX · Sphinx International AirportCairo, Egypt',
    ]);
    // The typed text is highlighted.
    expect(options[0].querySelector('mark')).toHaveTextContent('Cairo');
  });

  it('selects with the keyboard; the highlight drives aria-activedescendant', async () => {
    serve((path) => (path.startsWith('/cities') ? page([]) : page([CAI, SPX])));
    const onChange = vi.fn();
    const { user, input } = setup(<Harness onChange={onChange} />);
    await user.type(input, 'ai');
    await pause();
    const options = await screen.findAllByRole('option');
    expect(input).toHaveAttribute('aria-expanded', 'true');
    expect(input).not.toHaveAttribute('aria-activedescendant');

    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id);
    await user.keyboard('{ArrowDown}');
    expect(input).toHaveAttribute('aria-activedescendant', options[0].id);
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveAttribute('aria-activedescendant', options[1].id);

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('SPX');
    expect(input).toHaveValue('Sphinx International Airport (SPX)');
    expect(input).toHaveAttribute('aria-expanded', 'false');

    // Editing the text clears the value.
    await user.type(input, 'x');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('closes on Escape and clears on a second Escape; Tab selects nothing', async () => {
    serve((path) => (path.startsWith('/cities') ? page([]) : page([CAI])));
    const onChange = vi.fn();
    const { user, input } = setup(<Harness onChange={onChange} />);
    await user.type(input, 'ca');
    await pause();
    await screen.findByRole('option');
    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveValue('ca');
    await user.keyboard('{Escape}');
    expect(input).toHaveValue('');

    await user.type(input, 'ca');
    await pause();
    await screen.findByRole('option');
    await user.keyboard('{ArrowDown}{Tab}');
    expect(onChange).not.toHaveBeenCalledWith('CAI');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('selects with the mouse', async () => {
    serve((path) => (path.startsWith('/cities') ? page([]) : page([CAI])));
    const { user, input } = setup();
    await user.type(input, 'ca');
    await pause();
    await user.click(await screen.findByRole('option', { name: /CAI/ }));
    expect(input).toHaveValue('Cairo International Airport (CAI)');
  });

  it('says when nothing matches', async () => {
    serve(() => page([]));
    const { user, input } = setup();
    await user.type(input, 'zz');
    await pause();
    expect(
      await screen.findByText('No airports match "zz"'),
    ).toBeInTheDocument();
  });

  it('shows an error with Retry, and Retry searches again', async () => {
    let fail = true;
    serve((path) => {
      if (fail) throw new Error('offline');
      return path.startsWith('/cities') ? page([]) : page([CAI]);
    });
    const { user, input } = setup();
    await user.type(input, 'ca');
    await pause();
    expect(
      await screen.findByText("Couldn't load airports"),
    ).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByRole('option', { name: /CAI/ }),
    ).toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it('shows the name of a code it was given', async () => {
    serve(() =>
      page([airport('LHR', 'London Heathrow Airport', 'london', 'GB')]),
    );
    render(
      <AirportCombobox id="to" label="To" value="LHR" onChange={() => {}} />,
    );
    expect(
      await screen.findByDisplayValue('London Heathrow Airport (LHR)'),
    ).toBeInTheDocument();
  });

  it('shows the error under the field', () => {
    render(
      <AirportCombobox
        id="to"
        label="To"
        value={null}
        onChange={() => {}}
        error="Choose an airport from the list"
      />,
    );
    const input = screen.getByRole('combobox', { name: 'To' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Choose an airport from the list',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose an airport from the list',
    );
  });

  it('has no axe violations, closed and open', async () => {
    serve((path) => (path.startsWith('/cities') ? page([]) : page([CAI])));
    const { user, input, container } = setup();
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await user.type(input, 'ca');
    await pause();
    await screen.findByRole('option');
    await user.keyboard('{ArrowDown}');
    vi.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });
});
