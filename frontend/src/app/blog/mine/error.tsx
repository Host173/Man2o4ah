'use client';

import { ErrorBanner } from '@/components/ui/error-banner';
import styles from '@/components/blog/my-posts.module.css';

export default function MyPostsError({ retry }: { retry: () => void }) {
  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">My posts</h1>
      <ErrorBanner
        message="We couldn't load your posts. Please try again."
        onRetry={retry}
      />
    </main>
  );
}
