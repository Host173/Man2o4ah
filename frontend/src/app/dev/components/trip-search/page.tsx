import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { parseFlightSearch } from '@/components/search/flight-search';
import { TripSearch } from '@/components/search/trip-search';
import { requireUser } from '@/lib/auth';
import { isComponentPreviewEnabled } from '../preview-enabled';
import styles from '../page.module.css';

export const metadata: Metadata = {
  title: 'Trip search preview',
  robots: { index: false, follow: false },
};

/**
 * Development preview of the trip search bar (FE-62a), used by the Playwright spec. Unlike
 * `/dev/components` it reads the session and `searchParams`, so it renders per request and the
 * preview flag is checked when it renders (Playwright starts the server with it).
 */
export default async function TripSearchPreviewPage({
  searchParams,
}: PageProps<'/dev/components/trip-search'>) {
  if (!isComponentPreviewEnabled()) notFound();
  await requireUser();
  const initialFlights = parseFlightSearch(await searchParams);

  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Trip search preview</h1>
      <p className={`${styles.intro} type-body`}>
        The hero search bar from Home and the compact bar from results pages.
        The compact bar is prefilled from this page&apos;s URL.
      </p>
      <section aria-labelledby="c-trip-search-hero" className={styles.section}>
        <h2 id="c-trip-search-hero" className="type-section-title">
          Hero
        </h2>
        <TripSearch variant="hero" />
      </section>
      <section
        aria-labelledby="c-trip-search-compact"
        className={styles.section}
      >
        <h2 id="c-trip-search-compact" className="type-section-title">
          Compact
        </h2>
        <TripSearch variant="compact" initialFlights={initialFlights} />
      </section>
    </main>
  );
}
