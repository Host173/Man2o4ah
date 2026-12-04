/**
 * Calendar dates as `YYYY-MM-DD` strings. All arithmetic runs on UTC `Date`s built from the
 * string, so no time zone can ever move a date. Only `todayLocal()` reads the user's clock.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export type DateParts = { year: number; month: number; day: number };

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** `2027-01-12` → `{ year: 2027, month: 1, day: 12 }`; `null` for anything that isn't a real date. */
export function parseIsoDate(value: unknown): DateParts | null {
  if (typeof value !== 'string') return null;
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month))
    return null;
  return { year, month, day };
}

export function isIsoDate(value: unknown): value is string {
  return parseIsoDate(value) !== null;
}

export function formatIsoDate({ year, month, day }: DateParts): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

/** Days in a month (`month` 1–12), leap years included. */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function toUtc(date: string): Date {
  const parts = parseIsoDate(date);
  if (!parts) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

function fromUtc(d: Date): string {
  return formatIsoDate({
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  });
}

export function addDays(date: string, days: number): string {
  return fromUtc(new Date(toUtc(date).getTime() + days * DAY_MS));
}

/** Adds months and clamps the day to the target month (`2027-01-31` + 1 → `2027-02-28`). */
export function addMonths(date: string, months: number): string {
  const { year, month, day } = parseIsoDate(date) ?? fail(date);
  const index = year * 12 + (month - 1) + months;
  const y = Math.floor(index / 12);
  const m = index - y * 12 + 1;
  return formatIsoDate({
    year: y,
    month: m,
    day: Math.min(day, daysInMonth(y, m)),
  });
}

export function addYears(date: string, years: number): string {
  return addMonths(date, years * 12);
}

/** Negative when `a` is before `b`, 0 when equal, positive when after. */
export function compareDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function startOfMonth(date: string): string {
  const { year, month } = parseIsoDate(date) ?? fail(date);
  return formatIsoDate({ year, month, day: 1 });
}

/** 0 = Monday … 6 = Sunday (weeks start on Monday). */
export function weekdayIndex(date: string): number {
  return (toUtc(date).getUTCDay() + 6) % 7;
}

export function startOfWeek(date: string): string {
  return addDays(date, -weekdayIndex(date));
}

export function endOfWeek(date: string): string {
  return addDays(date, 6 - weekdayIndex(date));
}

/**
 * The weeks of a month grid, Monday first. Days outside the month are `null`.
 */
export function monthWeeks(monthStart: string): (string | null)[][] {
  const { year, month } = parseIsoDate(monthStart) ?? fail(monthStart);
  const first = formatIsoDate({ year, month, day: 1 });
  const total = daysInMonth(year, month);
  const cells: (string | null)[] = Array.from(
    { length: weekdayIndex(first) },
    () => null,
  );
  for (let day = 1; day <= total; day += 1)
    cells.push(formatIsoDate({ year, month, day }));
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The user's local calendar date, from the `Date` getters (not UTC). */
export function todayLocal(now: Date = new Date()): string {
  return formatIsoDate({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  });
}

/** `Tue 12 Jan` */
export function formatShort(date: string): string {
  const { month, day } = parseIsoDate(date) ?? fail(date);
  return `${WEEKDAY_NAMES[weekdayIndex(date)].slice(0, 3)} ${day} ${MONTH_NAMES[month - 1].slice(0, 3)}`;
}

/** `12 Jan` */
export function formatDayMonth(date: string): string {
  const { month, day } = parseIsoDate(date) ?? fail(date);
  return `${day} ${MONTH_NAMES[month - 1].slice(0, 3)}`;
}

/** `Tuesday 12 January 2027` (a day cell's accessible name). */
export function formatLong(date: string): string {
  const { year, month, day } = parseIsoDate(date) ?? fail(date);
  return `${WEEKDAY_NAMES[weekdayIndex(date)]} ${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

/** `January 2027` */
export function formatMonthYear(date: string): string {
  const { year, month } = parseIsoDate(date) ?? fail(date);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function fail(date: string): never {
  throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
}
