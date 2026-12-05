'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  DateRangePicker,
  type DateRange,
} from '@/components/ui/date-range-picker';
import { addDays, MAX_NIGHTS, type CalendarRange } from './calendar';

type CalendarRangeFormProps = {
  /** The range on screen now (both nights inclusive). */
  range: CalendarRange;
  /** Today's UTC date from the server, so server and browser agree. */
  today: string;
  /** A problem with the dates in the URL. */
  error?: string;
};

/**
 * HTL-08: choose the first and last night; the new range goes into the URL at once
 * (DESIGN.md section 11), which reloads the server page from page 1.
 */
export function CalendarRangeForm({
  range,
  today,
  error,
}: CalendarRangeFormProps) {
  const router = useRouter();
  // The picker needs the end strictly after the start, so a one-night range shows only its start.
  const [value, setValue] = useState<DateRange>({
    start: range.from,
    end: range.to > range.from ? range.to : '',
  });

  // Past nights are useful history: allow a year back, or further if the URL already goes there.
  const yearAgo = addDays(today, -MAX_NIGHTS);
  const minDate = range.from < yearAgo ? range.from : yearAgo;
  // While the end is being chosen, stop at the backend's 365-night limit.
  const maxDate =
    value.start && !value.end
      ? addDays(value.start, MAX_NIGHTS - 1)
      : undefined;

  function change(next: DateRange) {
    setValue(next);
    if (next.start && next.end) {
      const query = new URLSearchParams({ from: next.start, to: next.end });
      router.push(`/moderator/hotel/calendar?${query}`);
    }
  }

  return (
    <DateRangePicker
      label="Nights to show"
      value={value}
      onChange={change}
      minDate={minDate}
      maxDate={maxDate}
      error={error}
    />
  );
}
