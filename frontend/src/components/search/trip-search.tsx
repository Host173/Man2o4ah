'use client';

import { useId, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs, tabPanelProps } from '@/components/ui/tabs';
import { TextLink } from '@/components/ui/text-link';
import { compareDates, formatShort, todayLocal } from './date-utils';
import {
  buildFlightSearchUrl,
  CABIN_LABELS,
  shortSearchLabel,
  type FlightSearch,
} from './flight-search';
import { FlightSearchForm } from './flight-search-form';
import {
  getRecentSearchesSnapshot,
  getServerRecentSearchesSnapshot,
  subscribeRecentSearches,
} from './recent-searches';
import { DEFAULT_TRAVELERS, travelersCountLabel } from './travelers';
import styles from './trip-search.module.css';

export type TripSearchTab = 'flights' | 'hotels';

export type TripSearchProps = {
  /** `hero` on Home, `compact` (summary + "Edit search") on results pages. */
  variant: 'hero' | 'compact';
  /** Prefill, usually `parseFlightSearch(await searchParams)`. */
  initialFlights?: Partial<FlightSearch>;
  /** The hotels search (FE-62b). Without it there is no tab list, only the flights form. */
  hotelsTab?: ReactNode;
  initialTab?: TripSearchTab;
};

const TABS = [
  { id: 'flights', label: 'Flights' },
  { id: 'hotels', label: 'Hotels' },
];

const MAX_RECENT_LINKS = 3;

/** `CAI → DXB · Tue 12 Jan – Tue 19 Jan · 3 travellers · Any cabin` */
export function flightSummary(s: Partial<FlightSearch>): string {
  if (!s.from || !s.to || !s.depart) return 'Flights: no search yet';
  const dates = s.return
    ? `${formatShort(s.depart)} – ${formatShort(s.return)}`
    : formatShort(s.depart);
  const travelers = travelersCountLabel({
    adults: s.adults ?? DEFAULT_TRAVELERS.adults,
    children: s.children ?? DEFAULT_TRAVELERS.children,
    infants: s.infants ?? DEFAULT_TRAVELERS.infants,
  });
  const cabin = s.cabin ? CABIN_LABELS[s.cabin] : 'Any cabin';
  return `${s.from} → ${s.to} · ${dates} · ${travelers} · ${cabin}`;
}

/**
 * Identifies a set of search criteria. The forms copy their criteria into state when they mount,
 * so they are keyed on this: new URL criteria (a new search on the results page, or Back) remount
 * them with the new search instead of keeping the old one (GEN-14).
 */
export function criteriaKey(s: Partial<FlightSearch>): string {
  return [
    s.from,
    s.to,
    s.depart,
    s.return,
    s.adults,
    s.children,
    s.infants,
    s.cabin,
  ]
    .map((value) => value ?? '')
    .join('|');
}

function RecentSearches() {
  const headingId = useId();
  const all = useSyncExternalStore(
    subscribeRecentSearches,
    getRecentSearchesSnapshot,
    getServerRecentSearchesSnapshot,
  );
  const today = todayLocal();
  const recent = all
    .filter((s) => compareDates(s.depart, today) >= 0)
    .slice(0, MAX_RECENT_LINKS);
  if (recent.length === 0) return null;
  return (
    <div className={styles.recent}>
      <p id={headingId} className={`${styles.recentTitle} type-caption`}>
        Recent searches
      </p>
      <ul aria-labelledby={headingId} className={styles.recentList}>
        {recent.map((s) => {
          const href = buildFlightSearchUrl(s);
          return (
            <li key={href}>
              <TextLink href={href} className="num">
                {shortSearchLabel(s)}
              </TextLink>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CompactFlights({ initial }: { initial: Partial<FlightSearch> }) {
  const panelId = useId();
  const complete = Boolean(initial.from && initial.to && initial.depart);
  const [expanded, setExpanded] = useState(!complete);
  return (
    <div className={styles.compact}>
      <div className={styles.summaryRow}>
        <p className={`${styles.summary} type-body-sm num`}>
          {flightSummary(initial)}
        </p>
        <Button
          variant="secondary"
          aria-expanded={expanded}
          aria-controls={panelId}
          onClick={() => setExpanded((open) => !open)}
        >
          Edit search
        </Button>
      </div>
      <div id={panelId} hidden={!expanded} className={styles.compactForm}>
        <FlightSearchForm variant="compact" initial={initial} />
      </div>
    </div>
  );
}

/**
 * The trip search bar: Home's hero search and the compact bar on results pages. Flights only
 * until FE-62b passes `hotelsTab`, which adds the Flights/Hotels tabs.
 */
export function TripSearch({
  variant,
  initialFlights = {},
  hotelsTab,
  initialTab = 'flights',
}: TripSearchProps) {
  const [tab, setTab] = useState<TripSearchTab>(
    hotelsTab ? initialTab : 'flights',
  );

  const flights =
    variant === 'hero' ? (
      <>
        <FlightSearchForm
          key={criteriaKey(initialFlights)}
          variant="hero"
          initial={initialFlights}
        />
        <RecentSearches />
      </>
    ) : (
      <CompactFlights
        key={criteriaKey(initialFlights)}
        initial={initialFlights}
      />
    );

  return (
    <div
      className={[
        styles.tripSearch,
        variant === 'hero' ? styles.hero : styles.compactVariant,
      ].join(' ')}
    >
      {hotelsTab ? (
        <>
          <Tabs
            aria-label="Search for"
            tabs={TABS}
            selectedId={tab}
            onSelect={(id) => setTab(id as TripSearchTab)}
            className={styles.tabs}
          />
          <div {...tabPanelProps(tab)} className={styles.panel}>
            {tab === 'flights' ? flights : hotelsTab}
          </div>
        </>
      ) : (
        flights
      )}
    </div>
  );
}
