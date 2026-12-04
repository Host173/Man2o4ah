'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '@/components/blog/post-editor.module.css';

export default function EditPostError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Edit post</h1>
      <ErrorBanner
        message="We couldn't load this post. Please try again."
        onRetry={retry}
      />
    </main>
  );
}
