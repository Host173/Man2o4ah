import type { Schemas } from '@/lib/api/types';
import { compareDates, formatDayMonth, isIsoDate } from './date-utils';
import { DEFAULT_TRAVELERS, MAX_SEATED_TRAVELERS } from './travelers';

/** The cabin classes the backend knows (generated API types). */
export type CabinClass = Schemas['AddFlightCabinDto']['cabinClass'];

export const CABIN_LABELS: Record<CabinClass, string> = {
  economy: 'Economy',
  premium_economy: 'Premium economy',
  business: 'Business',
  first: 'First',
};

/** Every cabin class, in the order the cabin select lists them (complete: `CABIN_LABELS` is a full record). */
export const CABIN_CLASSES = Object.keys(CABIN_LABELS) as CabinClass[];

/**
 * Every criterion of a flight search. It lives in the URL (GEN-14):
 * `/flights?from=CAI&to=DXB&depart=YYYY-MM-DD[&return=YYYY-MM-DD]&adults=N&children=N&infants=N[&cabin=…]`.
 * `return` is present only for round trips, `cabin` only when one was chosen.
 */
export type FlightSearch = {
  /** IATA code of the departure airport. */
  from: string;
  /** IATA code of the arrival airport. */
  to: string;
  depart: string;
  return?: string;
  adults: number;
  children: number;
  infants: number;
  cabin?: CabinClass;
};

export type FlightSearchField =
  'from' | 'to' | 'depart' | 'return' | 'travelers';
export type FlightSearchErrors = Partial<Record<FlightSearchField, string>>;

export const FLIGHT_SEARCH_PATH = '/flights';

export const FLIGHT_SEARCH_MESSAGES = {
  fromMissing: 'Choose a departure airport',
  toMissing: 'Choose an arrival airport',
  notFromList: 'Choose an airport from the list',
  sameAirport: 'Departure and arrival must be different airports',
  departMissing: 'Choose a departure date',
  departPast: 'Choose a date from today on',
  returnMissing: 'Choose a return date',
  returnBeforeDepart: "Return can't be before departure",
  noAdult: 'At least one adult is needed',
  infantsOverAdults: 'Each infant needs an adult',
  tooMany: `At most ${MAX_SEATED_TRAVELERS} travellers (adults and children)`,
} as const;

const IATA = /^[A-Z]{3}$/;
const COUNT = /^\d{1,2}$/;

/** The flight results URL for a search (params always in contract order). */
export function buildFlightSearchUrl(s: FlightSearch): string {
  const params = new URLSearchParams();
  params.set('from', s.from);
  params.set('to', s.to);
  params.set('depart', s.depart);
  if (s.return) params.set('return', s.return);
  params.set('adults', String(s.adults));
  params.set('children', String(s.children));
  params.set('infants', String(s.infants));
  if (s.cabin) params.set('cabin', s.cabin);
  return `${FLIGHT_SEARCH_PATH}?${params.toString()}`;
}

type ParamSource =
  URLSearchParams | Record<string, string | string[] | undefined>;

function read(source: ParamSource, key: string): string | undefined {
  if (source instanceof URLSearchParams) return source.get(key) ?? undefined;
  const value = source[key];
  return Array.isArray(value) ? value[0] : value;
}

function readCount(
  source: ParamSource,
  key: string,
  min: number,
  fallback: number,
): number {
  const raw = read(source, key);
  if (raw === undefined || !COUNT.test(raw)) return fallback;
  const n = Number(raw);
  return n >= min && n <= MAX_SEATED_TRAVELERS ? n : fallback;
}

function isCabinClass(value: unknown): value is CabinClass {
  return (CABIN_CLASSES as readonly unknown[]).includes(value);
}

/**
 * Reads a search from a URL (page `searchParams` or `URLSearchParams`). Malformed values are
 * dropped; counts fall back to 1 adult, 0 children, 0 infants. Rules that combine fields
 * (dates in order, infants per adult) are left to `validateFlightSearch`.
 */
export function parseFlightSearch(source: ParamSource): Partial<FlightSearch> {
  const out: Partial<FlightSearch> = {};
  const from = read(source, 'from')?.toUpperCase();
  if (from && IATA.test(from)) out.from = from;
  const to = read(source, 'to')?.toUpperCase();
  if (to && IATA.test(to)) out.to = to;
  const depart = read(source, 'depart');
  if (isIsoDate(depart)) out.depart = depart;
  const ret = read(source, 'return');
  if (isIsoDate(ret)) out.return = ret;
  out.adults = readCount(source, 'adults', 1, DEFAULT_TRAVELERS.adults);
  out.children = readCount(source, 'children', 0, DEFAULT_TRAVELERS.children);
  out.infants = readCount(source, 'infants', 0, DEFAULT_TRAVELERS.infants);
  const cabin = read(source, 'cabin');
  if (isCabinClass(cabin)) out.cabin = cabin;
  return out;
}

/**
 * FLT-11/FLT-12 rules plus the UI limits. `today` is the user's local date (`todayLocal()`).
 * A round trip (the default when `return` is set) needs a return date.
 * Returns one plain message per invalid field; empty when the search can run.
 */
export function validateFlightSearch(
  s: Partial<FlightSearch>,
  today: string,
  { roundTrip = s.return !== undefined }: { roundTrip?: boolean } = {},
): FlightSearchErrors {
  const errors: FlightSearchErrors = {};
  const m = FLIGHT_SEARCH_MESSAGES;

  if (!s.from) errors.from = m.fromMissing;
  if (!s.to) errors.to = m.toMissing;
  else if (s.from && s.from === s.to) errors.to = m.sameAirport;

  if (!s.depart) errors.depart = m.departMissing;
  else if (compareDates(s.depart, today) < 0) errors.depart = m.departPast;

  if (roundTrip) {
    if (!s.return) errors.return = m.returnMissing;
    else if (s.depart && compareDates(s.return, s.depart) < 0)
      errors.return = m.returnBeforeDepart;
  }

  const adults = s.adults ?? DEFAULT_TRAVELERS.adults;
  const children = s.children ?? DEFAULT_TRAVELERS.children;
  const infants = s.infants ?? DEFAULT_TRAVELERS.infants;
  if (adults < 1) errors.travelers = m.noAdult;
  else if (infants > adults) errors.travelers = m.infantsOverAdults;
  else if (adults + children > MAX_SEATED_TRAVELERS)
    errors.travelers = m.tooMany;

  return errors;
}

/** `CAI → DXB · 12 Jan` (a recent-search link). */
export function shortSearchLabel(s: FlightSearch): string {
  return `${s.from} → ${s.to} · ${formatDayMonth(s.depart)}`;
}
