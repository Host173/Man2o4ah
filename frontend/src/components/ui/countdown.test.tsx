import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from './countdown';

const initialNow = '2030-06-15T12:00:00.000Z';

describe('Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(initialNow);
  });
  afterEach(() => vi.useRealTimers());

  it('rounds a partial second up, expires exactly at the deadline and notifies once', () => {
    const onExpire = vi.fn();
    const { rerender } = render(
      <Countdown
        initialNow={initialNow}
        holdExpiresAt="2030-06-15T12:00:01.000Z"
        onExpire={onExpire}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('00:01');
    act(() => {
      vi.advanceTimersByTime(999);
      window.dispatchEvent(new Event('focus'));
    });
    expect(screen.getByRole('status')).toHaveTextContent('00:01');
    expect(onExpire).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole('status')).toHaveTextContent('Your hold expired');
    expect(onExpire).toHaveBeenCalledTimes(1);
    rerender(
      <Countdown
        initialNow={initialNow}
        holdExpiresAt="2030-06-15T12:00:01.000Z"
        onExpire={() => onExpire()}
      />,
    );
    act(() => vi.advanceTimersByTime(10_000));
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('uses the absolute deadline after a suspended tab, and supports a replacement hold', () => {
    const { rerender, unmount } = render(
      <Countdown
        initialNow={initialNow}
        holdExpiresAt="2030-06-15T12:10:00.000Z"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('10:00');
    act(() => {
      vi.setSystemTime('2030-06-15T12:11:00.000Z');
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Your hold expired');
    rerender(
      <Countdown
        initialNow={initialNow}
        holdExpiresAt="2030-06-15T12:20:00.000Z"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('09:00');
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('renders an already expired hold without negative time or starting a timer', () => {
    render(
      <Countdown
        initialNow={initialNow}
        holdExpiresAt="2030-06-15T11:59:59.000Z"
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Your hold expired');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rejects invalid deadlines rather than displaying NaN', () => {
    expect(() =>
      render(<Countdown initialNow={initialNow} holdExpiresAt="invalid" />),
    ).toThrow(/valid/);
  });
});
