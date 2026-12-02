'use client';

import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from './button';
import { IconButton } from './icon-button';
import styles from './date-range-picker.module.css';

export type DateRange = { start: string; end: string };

export type DateRangePickerProps = {
  label: string;
  /** Calendar dates stay YYYY-MM-DD strings. Empty strings represent unselected endpoints. */
  value: DateRange;
  onChange: (value: DateRange) => void;
  /** Earliest allowed date; booking/search callers pass today's UTC date. */
  minDate: string;
  maxDate?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
};

const DAY_MS = 86_400_000;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const monthFormat = new Intl.DateTimeFormat('en', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const dayFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'full',
  timeZone: 'UTC',
});

function parseDate(value: string): Date {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new RangeError(`Invalid calendar date: ${value}`);
  }
  return date;
}

function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function moveMonth(date: Date, amount: number): Date {
  const moved = new Date(date);
  moved.setUTCDate(1);
  moved.setUTCMonth(moved.getUTCMonth() + amount);
  const last = new Date(moved);
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  moved.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()));
  return moved;
}

/** Date-only range calendar (X02): end is strictly after start; backend validation remains authoritative. */
export function DateRangePicker({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  disabled = false,
  error,
  className,
}: DateRangePickerProps) {
  parseDate(minDate);
  if (maxDate) parseDate(maxDate);
  if (value.start) parseDate(value.start);
  if (value.end) parseDate(value.end);
  if (
    (maxDate && maxDate < minDate) ||
    (value.end && (!value.start || value.end <= value.start))
  ) {
    throw new RangeError(
      'DateRangePicker needs ordered date bounds and an end after start.',
    );
  }

  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const days = useRef(new Map<string, HTMLButtonElement>());
  const [open, setOpen] = useState(false);
  const [focusedDate, setFocusedDate] = useState(minDate);
  if (disabled && open) setOpen(false);
  const active = parseDate(focusedDate);
  const first = new Date(active);
  first.setUTCDate(1);
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  const heading = monthFormat.format(active);
  const count = last.getUTCDate();
  const cells = Array.from(
    { length: Math.ceil((first.getUTCDay() + count) / 7) * 7 },
    (_, index) => {
      const day = index - first.getUTCDay() + 1;
      return day > 0 && day <= count
        ? `${focusedDate.slice(0, 7)}-${String(day).padStart(2, '0')}`
        : null;
    },
  );
  const allowed = (date: string) =>
    date >= minDate && (!maxDate || date <= maxDate);
  const clamp = (date: string) =>
    date < minDate ? minDate : maxDate && date > maxDate ? maxDate : date;

  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open || disabled) return;
    const place = () => {
      if (!popup.current || !trigger.current) return;
      const rect = trigger.current.getBoundingClientRect();
      const { width, height } = popup.current.getBoundingClientRect();
      popup.current.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
      const top =
        rect.bottom + height + 8 <= window.innerHeight
          ? rect.bottom + 8
          : rect.top - height - 8;
      popup.current.style.top = `${Math.max(8, top)}px`;
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, disabled, heading]);

  useEffect(() => {
    if (!open || disabled) return;
    days.current.get(focusedDate)?.focus();
  }, [open, disabled, focusedDate]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target) &&
        !popup.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function handleDayKey(event: KeyboardEvent<HTMLButtonElement>) {
    let next = new Date(active);
    switch (event.key) {
      case 'ArrowLeft':
        next = new Date(+active - DAY_MS);
        break;
      case 'ArrowRight':
        next = new Date(+active + DAY_MS);
        break;
      case 'ArrowUp':
        next = new Date(+active - 7 * DAY_MS);
        break;
      case 'ArrowDown':
        next = new Date(+active + 7 * DAY_MS);
        break;
      case 'Home':
        next = new Date(+active - active.getUTCDay() * DAY_MS);
        break;
      case 'End':
        next = new Date(+active + (6 - active.getUTCDay()) * DAY_MS);
        break;
      case 'PageUp':
        next = moveMonth(active, -1);
        break;
      case 'PageDown':
        next = moveMonth(active, 1);
        break;
      default:
        return;
    }
    event.preventDefault();
    setFocusedDate(clamp(dateOnly(next)));
  }

  function choose(date: string) {
    if (!value.start || value.end || date <= value.start) {
      onChange({ start: date, end: '' });
      setFocusedDate(date);
    } else {
      onChange({ start: value.start, end: date });
      close();
    }
  }

  return (
    <div
      ref={root}
      className={[styles.field, className].filter(Boolean).join(' ')}
    >
      <span id={`${id}-label`} className="type-label">
        {label}
      </span>
      <Button
        ref={trigger}
        iconStart={Calendar}
        disabled={disabled}
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="dialog"
        aria-expanded={open && !disabled}
        aria-controls={open && !disabled ? `${id}-popup` : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onClick={() => {
          setFocusedDate(clamp(value.start || minDate));
          setOpen(!open);
        }}
        className={error ? styles.invalid : undefined}
      >
        <span id={`${id}-value`}>
          {value.start
            ? `${value.start} / ${value.end || 'Choose end date'}`
            : 'Choose dates'}
        </span>
      </Button>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className={`${styles.error} type-body-sm`}
        >
          {error}
        </p>
      )}
      {open &&
        !disabled &&
        createPortal(
          <div
            ref={popup}
            id={`${id}-popup`}
            role="dialog"
            aria-label={`${label} calendar`}
            aria-describedby={`${id}-help`}
            className={styles.popover}
            onBlur={(event) => {
              const next = event.relatedTarget;
              if (
                !(next instanceof Node) ||
                (!popup.current?.contains(next) &&
                  !root.current?.contains(next))
              )
                setOpen(false);
            }}
          >
            <div className={styles.header}>
              <IconButton
                icon={ChevronLeft}
                label="Previous month"
                disabled={focusedDate.slice(0, 7) <= minDate.slice(0, 7)}
                onClick={() =>
                  setFocusedDate(clamp(dateOnly(moveMonth(active, -1))))
                }
              />
              <span
                id={`${id}-month`}
                aria-live="polite"
                className="type-label"
              >
                {heading}
              </span>
              <IconButton
                icon={ChevronRight}
                label="Next month"
                disabled={
                  !!maxDate && focusedDate.slice(0, 7) >= maxDate.slice(0, 7)
                }
                onClick={() =>
                  setFocusedDate(clamp(dateOnly(moveMonth(active, 1))))
                }
              />
            </div>
            <p id={`${id}-help`} className={`${styles.help} type-caption`}>
              {value.start && !value.end
                ? 'Choose an end date after the start.'
                : 'Choose a start date.'}{' '}
              Use arrow keys for days and Page Up/Down for months.
            </p>
            <table
              role="grid"
              aria-labelledby={`${id}-month`}
              aria-multiselectable="true"
              className={styles.grid}
            >
              <thead>
                <tr>
                  {weekdays.map((day) => (
                    <th key={day} scope="col" className="type-caption">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: cells.length / 7 }, (_, row) => (
                  <tr key={row}>
                    {cells.slice(row * 7, row * 7 + 7).map((date, column) => {
                      const selected =
                        !!date &&
                        !!value.start &&
                        date >= value.start &&
                        date <= (value.end || value.start);
                      return (
                        <td
                          key={column}
                          role="gridcell"
                          aria-selected={date ? selected : undefined}
                        >
                          {date && (
                            <button
                              ref={(node) => {
                                if (node) days.current.set(date, node);
                                else days.current.delete(date);
                              }}
                              type="button"
                              aria-label={dayFormat.format(parseDate(date))}
                              disabled={!allowed(date)}
                              tabIndex={date === focusedDate ? 0 : -1}
                              data-endpoint={
                                date === value.start || date === value.end
                              }
                              data-in-range={selected}
                              className={`${styles.day} num type-body-sm`}
                              onFocus={() => setFocusedDate(date)}
                              onKeyDown={handleDayKey}
                              onClick={() => choose(date)}
                            >
                              {parseDate(date).getUTCDate()}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <Button size="compact" onClick={close}>
              Close calendar
            </Button>
          </div>,
          document.body,
        )}
    </div>
  );
}
