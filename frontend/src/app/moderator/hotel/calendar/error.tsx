'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '../dashboard.module.css';

/** "Try again" re-renders the same URL, so the chosen dates and page are kept. */
export default function RoomCalendarError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.standalone}>
      <h1 className="type-page-title">Room calendar</h1>
      <div className={styles.section}>
        <ErrorBanner
          message="We couldn't load your room calendar. Please try again."
          onRetry={retry}
        />
      </div>
    </main>
  );
}
