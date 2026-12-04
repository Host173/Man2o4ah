import { Skeleton } from '@/components/ui/skeleton';
import styles from '@/components/blog/my-posts.module.css';

export default function Loading() {
  return (
    <main id="main" className={styles.page} aria-busy="true">
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">My posts</h1>
          <p role="status" className={`${styles.srStatus} type-body-sm`}>
            Loading your posts...
          </p>
        </div>
      </div>
      <div className={styles.skeletonList}>
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className={styles.skeletonCard}>
            <Skeleton variant="text" width="55%" />
            <Skeleton variant="text" width="35%" />
          </div>
        ))}
      </div>
    </main>
  );
}
