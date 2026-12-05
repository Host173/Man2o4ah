'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '@/components/admin/new-provider.module.css';

export default function NewProviderError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">New provider</h1>
      <ErrorBanner
        message="We couldn't load the cities list. Please try again."
        onRetry={retry}
      />
    </main>
  );
}
