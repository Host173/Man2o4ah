import type { StatusTone } from '@/components/ui/status-badge';
import type { Schemas } from '@/lib/api/types';

export type RoomNight = Schemas['RoomNightStatusDto'];

type SearchParam = string | string[] | undefined;

const DAY_MS = 86_400_000;
/** Nights shown when the URL has no range: today and the next 6, like the dashboard. */
export const DEFAULT_NIGHTS = 7;
/** The backend's limit for one request (HTL-08 / HTL-06). */
export const MAX_NIGHTS = 365;

/** A range of nights, both ends inclusive, as `YYYY-MM-DD` UTC calendar dates. */
export type CalendarRange = { from: string; to: string };

export type RangeResult =
  { ok: true; range: CalendarRange } | { ok: false; message: string };

/** `YYYY-MM-DD` that is a real day (rejects 2027-02-30). */
function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

function nightCount({ from, to }: CalendarRange): number {
  return (Date.parse(to) - Date.parse(from)) / DAY_MS + 1;
}

/** Every night from `from` through `to`: the grid's columns. */
export function nightsIn(range: CalendarRange): string[] {
  const count = nightCount(range);
  return Array.from({ length: count }, (_, index) =>
    addDays(range.from, index),
  );
}

/** Today and the next 6 nights, in UTC days like the backend. */
export function defaultRange(now = new Date()): CalendarRange {
  const today = now.toISOString().slice(0, 10);
  return { from: today, to: addDays(today, DEFAULT_NIGHTS - 1) };
}

/**
 * Reads `from` and `to` from the URL. Neither → today plus the next 6 nights (UTC).
 * Anything else invalid → a message for the page; the backend checks the range again.
 * Oversized ranges are rejected before allocating grid columns.
 */
export function calendarRange(
  from: SearchParam,
  to: SearchParam,
  now = new Date(),
): RangeResult {
  if (from === undefined && to === undefined) {
    return { ok: true, range: defaultRange(now) };
  }
  if (typeof from !== 'string' || typeof to !== 'string') {
    return { ok: false, message: 'Choose both a start and an end date.' };
  }
  if (!isCalendarDate(from) || !isCalendarDate(to)) {
    return { ok: false, message: 'Dates must be real days (YYYY-MM-DD).' };
  }
  if (to < from) {
    return {
      ok: false,
      message: 'The end date must be on or after the start date.',
    };
  }
  if (nightCount({ from, to }) > MAX_NIGHTS) {
    return { ok: false, message: `Choose at most ${MAX_NIGHTS} nights.` };
  }
  return { ok: true, range: { from, to } };
}

/** GEN-05: `page` from the URL; `null` when it is not a whole number from 1 up. */
export function pageNumber(page: SearchParam): number | null {
  if (page === undefined) return 1;
  if (typeof page !== 'string' || !/^[1-9]\d*$/.test(page)) return null;
  const value = Number(page);
  return Number.isSafeInteger(value) ? value : null;
}

/** What one grid cell shows: a status word, its badge tone and an optional second line. */
export type NightCell = { label: string; tone: StatusTone; detail?: string };

const blockedReasons: Record<NonNullable<RoomNight['reason']>, string> = {
  blocked_range: 'Blocked dates',
  inactive_room: 'Room inactive',
  outside_availability: 'Not open for booking',
};

/** HTL-08: Available, Booked (with the reservation reference) or Blocked (with why). */
export function nightCell(night: RoomNight): NightCell {
  switch (night.status) {
    case 'available':
      return { label: 'Available', tone: 'success' };
    case 'booked':
      // A hold gets its reference only once it is paid (HTL-17).
      return night.reference
        ? { label: 'Booked', tone: 'info', detail: night.reference }
        : { label: 'Booked', tone: 'warning', detail: 'Unpaid hold' };
    case 'blocked':
      return night.reason
        ? {
            label: 'Blocked',
            tone: 'neutral',
            detail: blockedReasons[night.reason],
          }
        : { label: 'Blocked', tone: 'neutral' };
  }
}
