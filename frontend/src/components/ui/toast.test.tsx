import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  TOAST_DURATION_MS,
  ToastProvider,
  useToast,
  type ToastApi,
} from './toast';

let toast: ToastApi;
const keepApi = (api: ToastApi) => {
  toast = api;
};

function Capture({ onReady }: { onReady: (api: ToastApi) => void }) {
  const api = useToast();
  useEffect(() => onReady(api), [api, onReady]);
  return null;
}

function renderProvider() {
  return render(
    <ToastProvider>
      <Capture onReady={keepApi} />
    </ToastProvider>,
  );
}

const politeRegion = () =>
  document.querySelector('[aria-live="polite"]') as HTMLElement;
const alertRegion = () => screen.getByRole('alert', { name: 'Errors' });

describe('ToastProvider', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders one polite region and one alert region', async () => {
    vi.useRealTimers();
    const { container } = renderProvider();
    expect(document.querySelectorAll('[aria-live="polite"]')).toHaveLength(1);
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('a success toast appears in the polite region and disappears after 4s', () => {
    renderProvider();
    act(() => toast.success('Trip saved'));
    expect(within(politeRegion()).getByText('Trip saved')).toBeInTheDocument();
    expect(
      within(alertRegion()).queryByText('Trip saved'),
    ).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS - 1));
    expect(screen.getByText('Trip saved')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Trip saved')).not.toBeInTheDocument();
  });

  it('info toasts use the polite region; error toasts use role="alert"', () => {
    renderProvider();
    act(() => {
      toast.info('Prices updated');
      toast.error('Could not save');
    });
    expect(
      within(politeRegion()).getByText('Prices updated'),
    ).toBeInTheDocument();
    expect(
      within(alertRegion()).getByText('Could not save'),
    ).toBeInTheDocument();
  });

  it('hover pauses the timer and leaving resumes it', () => {
    renderProvider();
    act(() => toast.success('Paused toast'));
    const item = screen.getByText('Paused toast').closest('li')!;
    act(() => vi.advanceTimersByTime(1000));
    fireEvent.mouseEnter(item);
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Paused toast')).toBeInTheDocument();
    fireEvent.mouseLeave(item);
    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS - 1000 - 1));
    expect(screen.getByText('Paused toast')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByText('Paused toast')).not.toBeInTheDocument();
  });

  it('focus inside the toast pauses the timer', () => {
    renderProvider();
    act(() => toast.info('Focused toast'));
    const close = screen.getByRole('button', { name: 'Dismiss notification' });
    act(() => close.focus());
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByText('Focused toast')).toBeInTheDocument();
  });

  it('the close button dismisses it', () => {
    renderProvider();
    act(() => toast.success('Closable'));
    fireEvent.click(
      screen.getByRole('button', { name: 'Dismiss notification' }),
    );
    expect(screen.queryByText('Closable')).not.toBeInTheDocument();
  });

  it('shows at most 3, newest last', () => {
    renderProvider();
    act(() => {
      toast.success('One');
      toast.success('Two');
      toast.success('Three');
      toast.success('Four');
    });
    const items = within(politeRegion()).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items.map((item) => item.textContent)).toEqual([
      'Two',
      'Three',
      'Four',
    ]);
  });

  it('useToast throws outside the provider', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Capture onReady={keepApi} />)).toThrow(
      /ToastProvider/,
    );
  });
});
