import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { DateRangePicker, type DateRange } from './date-range-picker';

function Example({
  initial = { start: '', end: '' },
}: {
  initial?: DateRange;
}) {
  const [value, setValue] = useState(initial);
  return (
    <DateRangePicker
      label="Stay dates"
      minDate="2030-01-15"
      maxDate="2030-03-05"
      value={value}
      onChange={setValue}
    />
  );
}

describe('DateRangePicker', () => {
  it('selects date-only endpoints by keyboard, announces the range and returns focus', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', {
      name: 'Stay dates Choose dates',
    });
    await user.click(trigger);
    expect(
      screen.getByRole('button', { name: 'Tuesday, January 15, 2030' }),
    ).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'Monday, January 14, 2030' }),
    ).toBeDisabled();
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations();
    await user.keyboard('{Enter}{ArrowRight}{Enter}');
    expect(trigger).toHaveTextContent('2030-01-15 / 2030-01-16');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    await user.click(trigger);
    const grid = screen.getByRole('grid');
    expect(
      within(grid).getAllByRole('gridcell', { selected: true }),
    ).toHaveLength(2);
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
  });

  it('restarts on a same/earlier day, then accepts only an end after the new start', async () => {
    const user = userEvent.setup();
    render(<Example initial={{ start: '2030-01-20', end: '' }} />);
    await user.click(screen.getByRole('button', { name: /Stay dates/ }));
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog')).toBeVisible();
    await user.keyboard('{ArrowLeft}{Enter}');
    expect(
      screen.getByRole('button', { name: /Stay dates/ }),
    ).toHaveTextContent('2030-01-19 / Choose end date');
    await user.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    expect(
      screen.getByRole('button', { name: /Stay dates/ }),
    ).toHaveTextContent('2030-01-19 / 2030-01-21');
  });

  it('navigates month ends and leap days without local time-zone drift, bounded at both ends', async () => {
    const user = userEvent.setup();
    render(
      <DateRangePicker
        label="Leap dates"
        minDate="2028-01-31"
        maxDate="2028-03-01"
        value={{ start: '', end: '' }}
        onChange={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Leap dates/ }));
    await user.keyboard('{PageDown}');
    expect(
      screen.getByRole('button', { name: 'Tuesday, February 29, 2028' }),
    ).toHaveFocus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(
      screen.getByRole('button', { name: 'Wednesday, March 1, 2028' }),
    ).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'Thursday, March 2, 2028' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next month' })).toBeDisabled();
    await user.keyboard('{PageUp}{PageUp}{ArrowLeft}{Home}');
    expect(
      screen.getByRole('button', { name: 'Monday, January 31, 2028' }),
    ).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'Previous month' }),
    ).toBeDisabled();
  });

  it('closes on outside interaction or tabbing away, without stealing focus', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Example />
        <button>Other control</button>
      </>,
    );
    const trigger = screen.getByRole('button', { name: /Stay dates/ });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Other control' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Other control' })).toHaveFocus();
    await user.click(trigger);
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Close calendar' }),
    ).toHaveFocus();
    await user.tab();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('ties errors to the trigger and blocks a disabled picker', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <DateRangePicker
        label="Dates"
        minDate="2030-01-15"
        value={{ start: '', end: '' }}
        onChange={onChange}
        error="Choose your travel dates."
      />,
    );
    expect(
      screen.getByRole('button', { name: /Dates/ }),
    ).toHaveAccessibleDescription('Choose your travel dates.');
    expect(screen.getByRole('button', { name: /Dates/ })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    rerender(
      <DateRangePicker
        label="Dates"
        minDate="2030-01-15"
        value={{ start: '', end: '' }}
        onChange={onChange}
        disabled
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Dates/ }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('rejects impossible dates instead of normalizing February into March', () => {
    expect(() =>
      render(
        <DateRangePicker
          label="Dates"
          minDate="2030-02-30"
          value={{ start: '', end: '' }}
          onChange={vi.fn()}
        />,
      ),
    ).toThrow(/Invalid calendar date/);
  });
});
