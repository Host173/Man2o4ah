// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  addYears,
  compareDates,
  daysInMonth,
  endOfWeek,
  formatLong,
  formatMonthYear,
  formatShort,
  isIsoDate,
  monthWeeks,
  parseIsoDate,
  startOfMonth,
  startOfWeek,
  todayLocal,
  weekdayIndex,
} from './date-utils';

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  process.env.TZ = ORIGINAL_TZ;
});

describe('date-utils', () => {
  it('parses only real YYYY-MM-DD dates', () => {
    expect(parseIsoDate('2027-01-12')).toEqual({
      year: 2027,
      month: 1,
      day: 12,
    });
    expect(isIsoDate('2027-02-30')).toBe(false);
    expect(isIsoDate('2027-13-01')).toBe(false);
    expect(isIsoDate('2027-1-12')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });

  it('adds days across month, year and leap-day boundaries', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
    expect(addDays('2027-01-12', 7)).toBe('2027-01-19');
  });

  it('adds months and years, clamping the day', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2027-12-15', 1)).toBe('2028-01-15');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(addYears('2028-02-29', 1)).toBe('2029-02-28');
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
  });

  it('compares and finds the start of a month', () => {
    expect(compareDates('2027-01-12', '2027-01-19')).toBeLessThan(0);
    expect(compareDates('2027-01-19', '2027-01-12')).toBeGreaterThan(0);
    expect(compareDates('2027-01-12', '2027-01-12')).toBe(0);
    expect(startOfMonth('2027-01-19')).toBe('2027-01-01');
  });

  it('starts weeks on Monday', () => {
    // 2027-01-11 is a Monday, 2027-01-17 a Sunday.
    expect(weekdayIndex('2027-01-11')).toBe(0);
    expect(weekdayIndex('2027-01-17')).toBe(6);
    expect(startOfWeek('2027-01-14')).toBe('2027-01-11');
    expect(endOfWeek('2027-01-14')).toBe('2027-01-17');
    const weeks = monthWeeks('2027-02-01');
    // February 2027 starts on a Monday and has exactly four weeks.
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe('2027-02-01');
    // January 2027 starts on a Friday: four blanks first.
    expect(monthWeeks('2027-01-01')[0]).toEqual([
      null,
      null,
      null,
      null,
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('formats dates for the trigger, cells and headings', () => {
    expect(formatShort('2027-01-12')).toBe('Tue 12 Jan');
    expect(formatLong('2027-01-12')).toBe('Tuesday 12 January 2027');
    expect(formatMonthYear('2027-01-12')).toBe('January 2027');
  });

  it("reads today's local date from the Date getters", () => {
    expect(todayLocal(new Date(2027, 0, 12, 23, 59))).toBe('2027-01-12');
    expect(todayLocal(new Date(2027, 0, 12, 0, 0))).toBe('2027-01-12');
  });

  it('gives identical results in far-apart time zones', () => {
    const run = () => [
      addDays('2028-02-28', 1),
      addDays('2027-03-27', 2),
      addDays('2027-10-30', 2),
      addMonths('2027-01-31', 1),
      weekdayIndex('2027-01-11'),
      formatLong('2027-03-28'),
      monthWeeks('2027-03-01'),
      todayLocal(new Date(2027, 2, 28, 0, 30)),
    ];
    process.env.TZ = 'Pacific/Kiritimati';
    const kiritimati = run();
    process.env.TZ = 'America/Los_Angeles';
    const losAngeles = run();
    expect(losAngeles).toEqual(kiritimati);
    expect(kiritimati[0]).toBe('2028-02-29');
  });
});
