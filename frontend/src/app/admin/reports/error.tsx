'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '@/components/admin/reports.module.css';

export default function AdminReportsError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Reports</h1>
      <ErrorBanner
        message="We couldn't load the reports. Please try again."
        onRetry={retry}
      />
    </main>
  );
}
