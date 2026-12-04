// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { calendarRange, nightCell, nightsIn, pageNumber } from './calendar';

const date = '2027-03-10';

describe('nightCell (HTL-08 grid cell state mapping)', () => {
  it('shows an available night', () => {
    expect(nightCell({ date, status: 'available' })).toEqual({
      label: 'Available',
      tone: 'success',
    });
  });

  it('shows the booking reference on a confirmed booked night', () => {
    expect(
      nightCell({
        date,
        status: 'booked',
        reservationId: 'r1',
        reference: 'HTL-ABC123',
      }),
    ).toEqual({ label: 'Booked', tone: 'info', detail: 'HTL-ABC123' });
  });

  it('marks a booked night without a reference as an unpaid hold', () => {
    expect(nightCell({ date, status: 'booked', reservationId: 'r1' })).toEqual({
      label: 'Booked',
      tone: 'warning',
      detail: 'Unpaid hold',
    });
  });

  it.each([
    ['blocked_range', 'Blocked dates'],
    ['inactive_room', 'Room inactive'],
    ['outside_availability', 'Not open for booking'],
  ] as const)('explains a blocked night (%s)', (reason, detail) => {
    expect(nightCell({ date, status: 'blocked', reason })).toEqual({
      label: 'Blocked',
      tone: 'neutral',
      detail,
    });
  });

  it('shows a blocked night without a reason as just Blocked', () => {
    expect(nightCell({ date, status: 'blocked' })).toEqual({
      label: 'Blocked',
      tone: 'neutral',
    });
  });
});

describe('calendarRange (dates from the URL)', () => {
  // 23:30 in UTC-3 is already the next day in UTC: the calendar uses UTC days.
  const now = new Date('2026-12-31T23:30:00-03:00');

  it('defaults to today and the next 6 nights in UTC', () => {
    expect(calendarRange(undefined, undefined, now)).toEqual({
      ok: true,
      range: { from: '2027-01-01', to: '2027-01-07' },
    });
  });

  it('accepts a single night and a full 365-night range', () => {
    expect(calendarRange('2027-03-10', '2027-03-10', now)).toEqual({
      ok: true,
      range: { from: '2027-03-10', to: '2027-03-10' },
    });
    expect(calendarRange('2027-01-01', '2027-12-31', now).ok).toBe(true);
  });

  it('rejects an extreme range without enumerating its nights', () => {
    const enumerate = vi.spyOn(Array, 'from').mockImplementation(() => {
      throw new Error('Rejected ranges must not enumerate nights');
    });
    let result: ReturnType<typeof calendarRange>;
    try {
      result = calendarRange('0001-01-01', '9999-12-31', now);
    } finally {
      enumerate.mockRestore();
    }
    expect(result).toEqual({
      ok: false,
      message: 'Choose at most 365 nights.',
    });
  });

  it.each([
    ['2027-03-10', undefined, 'Choose both a start and an end date.'],
    [
      ['2027-03-10', '2027-03-11'],
      '2027-03-12',
      'Choose both a start and an end date.',
    ],
    ['2027-02-30', '2027-03-02', 'Dates must be real days (YYYY-MM-DD).'],
    ['10-03-2027', '2027-03-12', 'Dates must be real days (YYYY-MM-DD).'],
    [
      '2027-03-12',
      '2027-03-10',
      'The end date must be on or after the start date.',
    ],
    ['2027-01-01', '2028-01-01', 'Choose at most 365 nights.'],
  ])('rejects from=%s to=%s', (from, to, message) => {
    expect(calendarRange(from, to, now)).toEqual({ ok: false, message });
  });
});

describe('nightsIn', () => {
  it('lists every night, both ends included, across a month end', () => {
    expect(nightsIn({ from: '2027-02-27', to: '2027-03-01' })).toEqual([
      '2027-02-27',
      '2027-02-28',
      '2027-03-01',
    ]);
  });
});

describe('pageNumber', () => {
  it('defaults to page 1 and reads whole numbers', () => {
    expect(pageNumber(undefined)).toBe(1);
    expect(pageNumber('3')).toBe(3);
  });

  it.each([
    ['0'],
    ['-1'],
    ['1.5'],
    ['abc'],
    [['1', '2']],
    ['99999999999999999999'],
  ])('rejects %s', (page) => {
    expect(pageNumber(page)).toBeNull();
  });
});
