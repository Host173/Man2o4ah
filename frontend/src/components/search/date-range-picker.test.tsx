import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { DateRangePicker, type DateRangeValue } from './date-range-picker';

// Sunday 10 January 2027. jsdom's matchMedia never matches, so one month grid shows.
const MIN = '2027-01-10';

function Harness({
  mode = 'range',
  initial = {},
  onChange,
}: {
  mode?: 'range' | 'single';
  initial?: DateRangeValue;
  onChange?: (value: DateRangeValue) => void;
}) {
  const [value, setValue] = useState<DateRangeValue>(initial);
  return (
    <DateRangePicker
      mode={mode}
      start={value.start}
      end={value.end}
      min={MIN}
      labels={
        mode === 'range'
          ? { start: 'Depart', end: 'Return' }
          : { start: 'Depart' }
      }
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const day = (name: string) => screen.getByRole('button', { name });

function setup(props: Parameters<typeof Harness>[0] = {}) {
  const user = userEvent.setup();
  render(<Harness {...props} />);
  const trigger = screen.getByRole('button', { name: /Depart/ });
  return { user, trigger };
}

describe('DateRangePicker', () => {
  it('opens a dialog from a labelled trigger, focused on the first allowed day', async () => {
    const { user, trigger } = setup();
    expect(trigger).toHaveAccessibleName('Depart – Return Any date');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByRole('dialog', { name: 'Choose depart and return dates' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('grid', { name: 'January 2027' }),
    ).toBeInTheDocument();
    expect(day('Sunday 10 January 2027')).toHaveFocus();
    // Roving tabindex: one day in the tab order.
    expect(
      screen
        .getAllByRole('button')
        .filter((b) => b.dataset.date && b.tabIndex === 0),
    ).toHaveLength(1);
  });

  it('disables days before min', async () => {
    const onChange = vi.fn();
    const { user, trigger } = setup({ onChange });
    await user.click(trigger);
    expect(day('Saturday 9 January 2027')).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(day('Sunday 10 January 2027')).not.toHaveAttribute('aria-disabled');
    await user.click(day('Saturday 9 January 2027'));
    expect(onChange).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Previous month' }),
    ).toBeDisabled();
  });

  it('moves focus with arrows, Home/End and PageDown across a month boundary', async () => {
    const { user, trigger } = setup({ initial: { start: '2027-01-30' } });
    await user.click(trigger);
    expect(day('Saturday 30 January 2027')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(day('Sunday 31 January 2027')).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('grid', { name: 'February 2027' }),
    ).toBeInTheDocument();
    expect(day('Monday 1 February 2027')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(day('Sunday 31 January 2027')).toHaveFocus();
    await user.keyboard('{PageDown}');
    expect(day('Sunday 28 February 2027')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(day('Monday 22 February 2027')).toHaveFocus();
    await user.keyboard('{End}');
    expect(day('Sunday 28 February 2027')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(day('Sunday 7 March 2027')).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(day('Sunday 21 February 2027')).toHaveFocus();
    await user.keyboard('{Shift>}{PageDown}{/Shift}');
    expect(day('Monday 21 February 2028')).toHaveFocus();
    await user.keyboard('{Shift>}{PageUp}{PageUp}{/Shift}');
    // A year back would be before min: focus stops on the first allowed day.
    expect(day('Sunday 10 January 2027')).toHaveFocus();
  });

  it('picks a range: start, then an end that closes the picker', async () => {
    const onChange = vi.fn();
    const { user, trigger } = setup({ onChange });
    await user.click(trigger);
    await user.click(day('Tuesday 12 January 2027'));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2027-01-12' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(day('Tuesday 12 January 2027').closest('td')).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{ArrowRight>7/}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({
      start: '2027-01-12',
      end: '2027-01-19',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAccessibleName(
      'Depart – Return Tue 12 Jan → Tue 19 Jan',
    );
  });

  it('restarts the range when the second pick is before the first', async () => {
    const onChange = vi.fn();
    const { user, trigger } = setup({ onChange });
    await user.click(trigger);
    await user.click(day('Friday 15 January 2027'));
    await user.click(day('Tuesday 12 January 2027'));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2027-01-12' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(day('Tuesday 12 January 2027'));
    // The same day is a valid end (return on the departure day).
    expect(onChange).toHaveBeenLastCalledWith({
      start: '2027-01-12',
      end: '2027-01-12',
    });
  });

  it('closes after one pick in single mode', async () => {
    const onChange = vi.fn();
    const { user, trigger } = setup({ mode: 'single', onChange });
    await user.click(trigger);
    expect(
      screen.getByRole('dialog', { name: 'Choose depart date' }),
    ).toBeInTheDocument();
    await user.click(day('Tuesday 12 January 2027'));
    expect(onChange).toHaveBeenLastCalledWith({ start: '2027-01-12' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveAccessibleName('Depart Tue 12 Jan');
  });

  it('clears the selection', async () => {
    const onChange = vi.fn();
    const { user, trigger } = setup({
      initial: { start: '2027-01-12', end: '2027-01-19' },
      onChange,
    });
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onChange).toHaveBeenLastCalledWith({
      start: undefined,
      end: undefined,
    });
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const { user, trigger } = setup();
    await user.click(trigger);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it('closes on a click outside', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Harness />
        <p>Outside</p>
      </>,
    );
    await user.click(screen.getByRole('button', { name: /Depart/ }));
    await user.click(screen.getByText('Outside'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('has no axe violations, closed and open with a range', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <Harness initial={{ start: '2027-01-12', end: '2027-01-19' }} />,
    );
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole('button', { name: /Depart/ }));
    expect(await axe(container)).toHaveNoViolations();
  });
});
