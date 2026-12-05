'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '@/components/admin/providers.module.css';

export default function AdminProvidersError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Providers</h1>
      <ErrorBanner
        message="We couldn't load the providers list. Please try again."
        onRetry={retry}
      />
    </main>
  );
}
