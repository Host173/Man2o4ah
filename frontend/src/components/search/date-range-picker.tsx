'use client';

import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import {
  addDays,
  addMonths,
  addYears,
  compareDates,
  endOfWeek,
  formatLong,
  formatMonthYear,
  formatShort,
  monthWeeks,
  startOfMonth,
  startOfWeek,
  todayLocal,
  WEEKDAY_NAMES,
} from './date-utils';
import styles from './date-range-picker.module.css';

export type DateRangeValue = { start?: string; end?: string };

export type DateRangePickerProps = {
  mode: 'range' | 'single';
  start?: string;
  end?: string;
  /** First selectable date (`YYYY-MM-DD`), usually `todayLocal()`. */
  min: string;
  onChange: (value: DateRangeValue) => void;
  /** Field names, e.g. `{ start: 'Depart', end: 'Return' }`. */
  labels: { start: string; end?: string };
  error?: string;
  id?: string;
  /** `bare` drops the field box (the hero search pill draws it). */
  appearance?: 'boxed' | 'bare';
  className?: string;
};

const WIDE_QUERY = '(min-width: 1000px)';
const VIEWPORT_GUTTER = 16;

function subscribeWide(onChange: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia(WIDE_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

function useIsWide(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia?.(WIDE_QUERY).matches ?? false,
    () => false,
  );
}

/** Shifts an open popover sideways so it never leaves the viewport (no horizontal scroll). */
export function useKeepInViewport(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  deps: unknown[] = [],
) {
  useLayoutEffect(() => {
    const node = ref.current;
    if (!open || !node) return;
    node.style.translate = '';
    const rect = node.getBoundingClientRect();
    const viewport = document.documentElement.clientWidth;
    let shift = 0;
    if (rect.right > viewport - VIEWPORT_GUTTER)
      shift = viewport - VIEWPORT_GUTTER - rect.right;
    if (rect.left + shift < VIEWPORT_GUTTER)
      shift = VIEWPORT_GUTTER - rect.left;
    if (shift) node.style.translate = `${Math.round(shift)}px 0`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, ref, ...deps]);
}

/** Closes a popover when a pointer goes down outside `root`. */
export function useOutsideClose(
  root: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
) {
  useEffect(() => {
    if (!open) return;
    const handle = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onClose();
    };
    document.addEventListener('pointerdown', handle);
    return () => document.removeEventListener('pointerdown', handle);
  }, [open, root, onClose]);
}

function clampMin(date: string, min: string): string {
  return compareDates(date, min) < 0 ? min : date;
}

/**
 * Date picker for a range (depart and return) or a single date (DESIGN.md section 15.1
 * `DateRangePicker`). A trigger button opens a non-modal dialog with month grids that follow
 * the WAI-ARIA date grid pattern.
 */
export function DateRangePicker({
  mode,
  start,
  end,
  min,
  onChange,
  labels,
  error,
  id,
  appearance = 'boxed',
  className,
}: DateRangePickerProps) {
  const autoId = useId();
  const baseId = id ?? `dates-${autoId}`;
  const labelId = `${baseId}-label`;
  const valueId = `${baseId}-value`;
  const dialogId = `${baseId}-dialog`;
  const errorId = `${baseId}-error`;

  const wide = useIsWide();
  const monthCount = wide ? 2 : 1;

  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(min);
  const [viewMonth, setViewMonth] = useState(startOfMonth(min));
  // Range mode: the start picked in this opening, waiting for an end.
  const [anchor, setAnchor] = useState<string | null>(null);
  const focusDayRef = useRef(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const today = todayLocal();
  const fieldLabel =
    mode === 'range' && labels.end
      ? `${labels.start} – ${labels.end}`
      : labels.start;

  let summary = 'Any date';
  if (start && mode === 'single') summary = formatShort(start);
  else if (start && end)
    summary = `${formatShort(start)} → ${formatShort(end)}`;
  else if (start) summary = `${formatShort(start)} → Add return`;

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false);
    setAnchor(null);
    if (returnFocus) triggerRef.current?.focus();
  }, []);

  const closeFromOutside = useCallback(() => close(false), [close]);
  useOutsideClose(rootRef, open, closeFromOutside);
  useKeepInViewport(dialogRef, open, [monthCount]);

  const openPicker = () => {
    const first = clampMin(start ?? min, min);
    setFocused(first);
    setViewMonth(startOfMonth(first));
    setAnchor(null);
    focusDayRef.current = true;
    setOpen(true);
  };

  // Move DOM focus to the roving day after keyboard moves and on open.
  useEffect(() => {
    if (!open || !focusDayRef.current) return;
    focusDayRef.current = false;
    dialogRef.current
      ?.querySelector<HTMLButtonElement>(`button[data-date="${focused}"]`)
      ?.focus();
  }, [open, focused, viewMonth]);

  const lastViewMonth = addMonths(viewMonth, monthCount - 1);

  const moveTo = (target: string, moveFocus = true) => {
    const next = clampMin(target, min);
    setFocused(next);
    if (compareDates(next, viewMonth) < 0) setViewMonth(startOfMonth(next));
    else if (compareDates(startOfMonth(next), lastViewMonth) > 0)
      setViewMonth(addMonths(startOfMonth(next), -(monthCount - 1)));
    focusDayRef.current = moveFocus;
  };

  const showMonth = (delta: number) => {
    const nextView = addMonths(viewMonth, delta);
    setViewMonth(nextView);
    setFocused(clampMin(addMonths(focused, delta), min));
  };

  const pick = (date: string) => {
    if (compareDates(date, min) < 0) return;
    if (mode === 'single') {
      onChange({ start: date });
      close(true);
      return;
    }
    if (anchor && compareDates(date, anchor) >= 0) {
      onChange({ start: anchor, end: date });
      close(true);
      return;
    }
    setAnchor(date);
    setFocused(date);
    onChange({ start: date });
  };

  const handleDayKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    date: string,
  ) => {
    let target: string | null = null;
    switch (event.key) {
      case 'ArrowLeft':
        target = addDays(date, -1);
        break;
      case 'ArrowRight':
        target = addDays(date, 1);
        break;
      case 'ArrowUp':
        target = addDays(date, -7);
        break;
      case 'ArrowDown':
        target = addDays(date, 7);
        break;
      case 'Home':
        target = startOfWeek(date);
        break;
      case 'End':
        target = endOfWeek(date);
        break;
      case 'PageUp':
        target = event.shiftKey ? addYears(date, -1) : addMonths(date, -1);
        break;
      case 'PageDown':
        target = event.shiftKey ? addYears(date, 1) : addMonths(date, 1);
        break;
      default:
        return;
    }
    event.preventDefault();
    moveTo(target);
  };

  const isEndpoint = (date: string) => date === start || date === end;
  const isBetween = (date: string) =>
    mode === 'range' &&
    start !== undefined &&
    end !== undefined &&
    compareDates(date, start) > 0 &&
    compareDates(date, end) < 0;

  const months = Array.from({ length: monthCount }, (_, i) =>
    addMonths(viewMonth, i),
  );

  let footer = 'No date chosen';
  if (mode === 'single' && start) footer = formatLong(start);
  else if (mode === 'range' && start && end)
    footer = `${formatShort(start)} → ${formatShort(end)}`;
  else if (mode === 'range' && start)
    footer = `${formatShort(start)}, now choose the ${labels.end?.toLowerCase() ?? 'end'} date`;

  return (
    <div
      ref={rootRef}
      className={[styles.field, appearance === 'bare' && styles.bare, className]
        .filter(Boolean)
        .join(' ')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          close(true);
        }
      }}
      onBlur={(event) => {
        // Tabbing out of the non-modal dialog closes it.
        if (open && !rootRef.current?.contains(event.relatedTarget as Node))
          close(false);
      }}
    >
      <span id={labelId} className={`${styles.label} type-label`}>
        {fieldLabel}
      </span>
      <button
        ref={triggerRef}
        type="button"
        id={baseId}
        className={styles.trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={error ? errorId : undefined}
        data-invalid={error ? '' : undefined}
        onClick={() => (open ? close(false) : openPicker())}
      >
        <Icon icon={Calendar} size={16} />
        <span id={valueId} className={`${styles.value} num`}>
          {summary}
        </span>
      </button>
      {error && (
        <p id={errorId} role="alert" className={`${styles.error} type-body-sm`}>
          {error}
        </p>
      )}
      {open && (
        <div
          ref={dialogRef}
          id={dialogId}
          role="dialog"
          aria-label={
            mode === 'range'
              ? `Choose ${labels.start.toLowerCase()} and ${labels.end?.toLowerCase() ?? 'end'} dates`
              : `Choose ${labels.start.toLowerCase()} date`
          }
          className={styles.popup}
        >
          <div className={styles.months}>
            {months.map((month, index) => {
              const headingId = `${dialogId}-month-${index}`;
              const isFirst = index === 0;
              const isLast = index === months.length - 1;
              return (
                <div key={month} className={styles.month}>
                  <div className={styles.monthHeader}>
                    {isFirst ? (
                      <IconButton
                        icon={ChevronLeft}
                        label="Previous month"
                        className={styles.nav}
                        disabled={compareDates(month, startOfMonth(min)) <= 0}
                        onClick={() => showMonth(-1)}
                      />
                    ) : (
                      <span className={styles.navSpacer} />
                    )}
                    <div
                      id={headingId}
                      className={`${styles.monthTitle} type-label`}
                      aria-live={isFirst ? 'polite' : undefined}
                    >
                      {formatMonthYear(month)}
                    </div>
                    {isLast ? (
                      <IconButton
                        icon={ChevronRight}
                        label="Next month"
                        className={styles.nav}
                        onClick={() => showMonth(1)}
                      />
                    ) : (
                      <span className={styles.navSpacer} />
                    )}
                  </div>
                  <table
                    role="grid"
                    aria-labelledby={headingId}
                    className={styles.grid}
                  >
                    <thead>
                      <tr>
                        {WEEKDAY_NAMES.map((day) => (
                          <th
                            key={day}
                            scope="col"
                            abbr={day}
                            className={`${styles.weekday} type-caption`}
                          >
                            {day.slice(0, 2)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {monthWeeks(month).map((week, row) => (
                        <tr key={row}>
                          {week.map((date, col) => {
                            if (!date)
                              return <td key={col} className={styles.blank} />;
                            const disabled = compareDates(date, min) < 0;
                            const selected = isEndpoint(date);
                            return (
                              <td
                                key={date}
                                aria-selected={selected}
                                className={styles.cell}
                                data-between={isBetween(date) ? '' : undefined}
                              >
                                <button
                                  type="button"
                                  data-date={date}
                                  className={`${styles.day} num`}
                                  tabIndex={date === focused ? 0 : -1}
                                  aria-label={formatLong(date)}
                                  aria-disabled={disabled || undefined}
                                  aria-current={
                                    date === today ? 'date' : undefined
                                  }
                                  data-selected={selected ? '' : undefined}
                                  onClick={() => pick(date)}
                                  onFocus={() => setFocused(date)}
                                  onKeyDown={(event) =>
                                    handleDayKeyDown(event, date)
                                  }
                                >
                                  {Number(date.slice(8))}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
          <div className={styles.footer}>
            <p className={`${styles.selection} type-body-sm num`}>{footer}</p>
            <button
              type="button"
              className={`${styles.clear} type-label`}
              onClick={() => {
                setAnchor(null);
                onChange({ start: undefined, end: undefined });
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
