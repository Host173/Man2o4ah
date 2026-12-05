import { Skeleton } from '@/components/ui/skeleton';
import styles from '@/components/admin/providers.module.css';

export default function Loading() {
  return (
    <main id="main" className={styles.page} aria-busy="true">
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">Providers</h1>
          <p role="status" className={`${styles.srStatus} type-body-sm`}>
            Loading providers...
          </p>
        </div>
      </div>
      <div className={styles.skeletonCard}>
        <Skeleton variant="text" width="40%" />
        <Skeleton variant="text" lines={6} />
      </div>
    </main>
  );
}
