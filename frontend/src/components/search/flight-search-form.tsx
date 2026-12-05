'use client';

import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { SelectField } from '@/components/ui/select-field';
import { AirportCombobox } from './airport-combobox';
import { todayLocal } from './date-utils';
import { DateRangePicker } from './date-range-picker';
import {
  buildFlightSearchUrl,
  CABIN_CLASSES,
  CABIN_LABELS,
  FLIGHT_SEARCH_MESSAGES,
  validateFlightSearch,
  type CabinClass,
  type FlightSearch,
  type FlightSearchErrors,
  type FlightSearchField,
} from './flight-search';
import { saveRecentSearch } from './recent-searches';
import { DEFAULT_TRAVELERS, type TravelerCounts } from './travelers';
import { TravelersPicker } from './travelers-picker';
import styles from './flight-search-form.module.css';

export type FlightSearchFormProps = {
  initial?: Partial<FlightSearch>;
  variant: 'hero' | 'compact';
};

type TripType = 'round' | 'oneway';

const TRIP_OPTIONS = [
  { value: 'round', label: 'Round trip' },
  { value: 'oneway', label: 'One way' },
];

const CABIN_OPTIONS = [
  { value: '', label: 'Any cabin' },
  ...CABIN_CLASSES.map((cabin) => ({
    value: cabin,
    label: CABIN_LABELS[cabin],
  })),
];

const FIELD_ORDER: FlightSearchField[] = [
  'from',
  'to',
  'depart',
  'return',
  'travelers',
];

/**
 * The flight search form (FLT-11, FLT-12). It only ever produces a valid search: errors show
 * under their fields and focus moves to the first one. A valid search is saved to recent
 * searches and pushed as a URL (GEN-14), which the results page reads.
 */
export function FlightSearchForm({
  initial = {},
  variant,
}: FlightSearchFormProps) {
  const router = useRouter();
  const formId = useId();
  const ids = {
    from: `${formId}-from`,
    to: `${formId}-to`,
    trip: `${formId}-trip`,
    dates: `${formId}-dates`,
    travelers: `${formId}-travelers`,
    cabin: `${formId}-cabin`,
  };

  const [from, setFrom] = useState<string | null>(initial.from ?? null);
  const [to, setTo] = useState<string | null>(initial.to ?? null);
  const [tripType, setTripType] = useState<TripType>(
    initial.depart && !initial.return ? 'oneway' : 'round',
  );
  const [depart, setDepart] = useState<string | undefined>(initial.depart);
  const [ret, setRet] = useState<string | undefined>(initial.return);
  const [travelers, setTravelers] = useState<TravelerCounts>({
    adults: initial.adults ?? DEFAULT_TRAVELERS.adults,
    children: initial.children ?? DEFAULT_TRAVELERS.children,
    infants: initial.infants ?? DEFAULT_TRAVELERS.infants,
  });
  const [cabin, setCabin] = useState<CabinClass | ''>(initial.cabin ?? '');
  const [errors, setErrors] = useState<FlightSearchErrors>({});
  // Text typed into an airport field without choosing an airport.
  const typed = useRef({ from: '', to: '' });

  const roundTrip = tripType === 'round';
  const hero = variant === 'hero';
  const appearance = hero ? 'bare' : 'boxed';

  const clearErrors = (...fields: FlightSearchField[]) =>
    setErrors((current) => {
      if (!fields.some((field) => current[field])) return current;
      const next = { ...current };
      for (const field of fields) delete next[field];
      return next;
    });

  const airportBlur =
    (field: 'from' | 'to') =>
    ({ text, value }: { text: string; value: string | null }) => {
      if (value === null && text.trim())
        setErrors((current) => ({
          ...current,
          [field]: FLIGHT_SEARCH_MESSAGES.notFromList,
        }));
    };

  const focusField = (field: FlightSearchField) => {
    const target =
      field === 'depart' || field === 'return' ? ids.dates : ids[field];
    document.getElementById(target)?.focus();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const search: Partial<FlightSearch> = {
      from: from ?? undefined,
      to: to ?? undefined,
      depart,
      return: roundTrip ? ret : undefined,
      ...travelers,
      cabin: cabin || undefined,
    };
    const found = validateFlightSearch(search, todayLocal(), { roundTrip });
    if (!from && typed.current.from.trim())
      found.from = FLIGHT_SEARCH_MESSAGES.notFromList;
    if (!to && typed.current.to.trim())
      found.to = FLIGHT_SEARCH_MESSAGES.notFromList;
    setErrors(found);
    const firstInvalid = FIELD_ORDER.find((field) => found[field]);
    if (firstInvalid) {
      focusField(firstInvalid);
      return;
    }
    const valid = search as FlightSearch;
    saveRecentSearch(valid);
    router.push(buildFlightSearchUrl(valid));
  };

  const swap = () => {
    setFrom(to);
    setTo(from);
    clearErrors('from', 'to');
  };

  return (
    <form
      className={[styles.form, hero ? styles.hero : styles.compact].join(' ')}
      aria-label="Search flights"
      noValidate
      onSubmit={handleSubmit}
    >
      <AirportCombobox
        id={ids.from}
        label="From"
        placeholder="City or airport"
        value={from}
        appearance={appearance}
        className={`${styles.segment} ${styles.from}`}
        error={errors.from}
        onChange={(code) => {
          setFrom(code);
          if (code) clearErrors('from', 'to');
        }}
        onTextChange={(text) => {
          typed.current.from = text;
        }}
        onBlur={airportBlur('from')}
      />
      <div className={styles.swap}>
        <IconButton
          icon={ArrowLeftRight}
          label="Swap departure and arrival"
          className={styles.swapButton}
          onClick={swap}
        />
      </div>
      <AirportCombobox
        id={ids.to}
        label="To"
        placeholder="City or airport"
        value={to}
        appearance={appearance}
        className={`${styles.segment} ${styles.to}`}
        error={errors.to}
        onChange={(code) => {
          setTo(code);
          if (code) clearErrors('to');
        }}
        onTextChange={(text) => {
          typed.current.to = text;
        }}
        onBlur={airportBlur('to')}
      />
      <SelectField
        id={ids.trip}
        label="Trip"
        className={`${styles.segment} ${styles.trip}`}
        options={TRIP_OPTIONS}
        value={tripType}
        onChange={(event) => {
          const next = event.target.value as TripType;
          setTripType(next);
          if (next === 'oneway') {
            setRet(undefined);
            clearErrors('return');
          }
        }}
      />
      <DateRangePicker
        id={ids.dates}
        mode={roundTrip ? 'range' : 'single'}
        start={depart}
        end={roundTrip ? ret : undefined}
        min={todayLocal()}
        labels={
          roundTrip ? { start: 'Depart', end: 'Return' } : { start: 'Depart' }
        }
        appearance={appearance}
        className={`${styles.segment} ${styles.dates}`}
        error={errors.depart ?? errors.return}
        onChange={({ start, end }) => {
          setDepart(start);
          setRet(end);
          clearErrors('depart', 'return');
        }}
      />
      <TravelersPicker
        id={ids.travelers}
        value={travelers}
        appearance={appearance}
        className={`${styles.segment} ${styles.travelers}`}
        error={errors.travelers}
        onChange={(next) => {
          setTravelers(next);
          clearErrors('travelers');
        }}
      />
      <SelectField
        id={ids.cabin}
        label="Cabin"
        className={`${styles.segment} ${styles.cabin}`}
        options={CABIN_OPTIONS}
        value={cabin}
        onChange={(event) => setCabin(event.target.value as CabinClass | '')}
      />
      <div className={styles.submit}>
        {hero ? (
          <button type="submit" className={styles.goButton}>
            <span className={styles.goLabel}>Search flights</span>
            <Icon icon={ArrowRight} size={20} />
          </button>
        ) : (
          <Button type="submit" variant="primary" fullWidth>
            Search
          </Button>
        )}
      </div>
    </form>
  );
}
