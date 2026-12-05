import { Skeleton } from '@/components/ui/skeleton';
import styles from '@/components/admin/new-provider.module.css';

export default function Loading() {
  return (
    <main id="main" className={styles.page} aria-busy="true">
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">New provider</h1>
          <p role="status" className={`${styles.srStatus} type-body-sm`}>
            Loading form...
          </p>
        </div>
      </div>
      <div className={styles.form}>
        <Skeleton variant="text" width="40%" />
        <Skeleton variant="text" lines={4} />
      </div>
    </main>
  );
}
