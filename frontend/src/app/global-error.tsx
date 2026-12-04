'use client';

import {
  ErrorScreen,
  type ErrorBoundaryProps,
} from '@/components/errors/error-screen';
import styles from '@/components/errors/error-screen.module.css';
import '@/styles/tokens.css';
import './globals.css';

export default function GlobalError({ retry }: ErrorBoundaryProps) {
  return (
    <html lang="en" className={styles.document}>
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <ErrorScreen onRetry={retry} />
      </body>
    </html>
  );
}
