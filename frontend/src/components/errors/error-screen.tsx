'use client';

import { useTransition } from 'react';
import { CircleAlert, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import styles from './error-screen.module.css';

export type ErrorBoundaryProps = {
  error: unknown;
  retry: () => void;
};

/** FE-51 / GEN-16: shared boundary content deliberately accepts no error details. */
export function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  const [pending, startTransition] = useTransition();

  return (
    <main id="main" className={styles.page}>
      <title>Something went wrong | Voyara</title>
      <section
        aria-labelledby="error-title"
        className={styles.box}
        aria-busy={pending || undefined}
      >
        <span className={styles.icon}>
          <Icon icon={CircleAlert} size={32} />
        </span>
        <h1 id="error-title" className="type-box-title">
          Something went wrong
        </h1>
        <p className={`${styles.message} type-body`}>
          We couldn&apos;t load this page. Try again, or go back to home.
        </p>
        <div className={styles.actions}>
          <Button
            iconStart={RotateCw}
            loading={pending}
            onClick={() => startTransition(onRetry)}
          >
            Try again
          </Button>
          <Button href="/" variant="primary">
            Back to Home
          </Button>
        </div>
      </section>
    </main>
  );
}
