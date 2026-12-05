/**
 * Traveller counts for a flight search (FLT-11, FLT-12): at least one adult, no more infants
 * than adults (each sits on an adult's lap), and at most nine travellers in total, infants
 * included (docs/DECISIONS.md: a booking has at most 9 passengers, enforced by the backend's
 * `MAX_PASSENGERS_PER_BOOKING`). Children are 2–11 and infants under 2 (labels only).
 */

export type TravelerKind = 'adults' | 'children' | 'infants';
export type TravelerCounts = Record<TravelerKind, number>;

/** Most travellers in one search, infants included (the backend's passenger cap). */
export const MAX_TRAVELERS = 9;
export const MIN_ADULTS = 1;

export const TRAVELER_KINDS: readonly TravelerKind[] = [
  'adults',
  'children',
  'infants',
];

export const TRAVELER_LABELS: Record<
  TravelerKind,
  { one: string; many: string; title: string; age: string }
> = {
  adults: { one: 'adult', many: 'adults', title: 'Adults', age: '12+' },
  children: { one: 'child', many: 'children', title: 'Children', age: '2–11' },
  infants: { one: 'infant', many: 'infants', title: 'Infants', age: 'Under 2' },
};

export const DEFAULT_TRAVELERS: TravelerCounts = {
  adults: 1,
  children: 0,
  infants: 0,
};

/** Can one more traveller of this kind be added? */
export function canIncrement(
  kind: TravelerKind,
  counts: TravelerCounts,
): boolean {
  if (totalTravelers(counts) >= MAX_TRAVELERS) return false;
  return kind === 'infants' ? counts.infants < counts.adults : true;
}

/** Can one traveller of this kind be removed? */
export function canDecrement(
  kind: TravelerKind,
  counts: TravelerCounts,
): boolean {
  switch (kind) {
    case 'adults':
      return counts.adults > MIN_ADULTS && counts.adults - 1 >= counts.infants;
    case 'children':
      return counts.children > 0;
    case 'infants':
      return counts.infants > 0;
  }
}

function countLabel(kind: TravelerKind, n: number): string {
  const label = TRAVELER_LABELS[kind];
  return `${n} ${n === 1 ? label.one : label.many}`;
}

/** `2 adults, 1 child, 1 infant`; zero children or infants are left out. */
export function travelersLabel(counts: TravelerCounts): string {
  return TRAVELER_KINDS.filter((kind) => kind === 'adults' || counts[kind] > 0)
    .map((kind) => countLabel(kind, counts[kind]))
    .join(', ');
}

/** Everyone in the search, infants included. */
export function totalTravelers(counts: TravelerCounts): number {
  return counts.adults + counts.children + counts.infants;
}

/** `3 travellers` / `1 traveller` (the compact summary). */
export function travelersCountLabel(counts: TravelerCounts): string {
  const total = totalTravelers(counts);
  return `${total} ${total === 1 ? 'traveller' : 'travellers'}`;
}
