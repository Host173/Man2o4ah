'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '@/components/blog/post-editor.module.css';

export default function NewPostError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Write a post</h1>
      <ErrorBanner
        message="We couldn't load the post editor. Please try again."
        onRetry={retry}
      />
    </main>
  );
}
