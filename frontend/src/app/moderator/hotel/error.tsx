'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from './dashboard.module.css';

export default function HotelDashboardError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.standalone}>
      <h1 className="type-page-title">Hotel dashboard</h1>
      <div className={styles.section}>
        <ErrorBanner
          message="We couldn't load your hotel dashboard. Please try again."
          onRetry={retry}
        />
      </div>
    </main>
  );
}
