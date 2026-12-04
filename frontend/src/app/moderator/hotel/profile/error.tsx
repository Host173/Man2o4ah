'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '../dashboard.module.css';

export default function HotelProfileError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.standalone}>
      <h1 className="type-page-title">Hotel profile</h1>
      <div className={styles.section}>
        <ErrorBanner
          message="We couldn't load your hotel profile. Please try again."
          onRetry={retry}
        />
      </div>
    </main>
  );
}
