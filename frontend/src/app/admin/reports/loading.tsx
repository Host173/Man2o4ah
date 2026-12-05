import { Skeleton } from '@/components/ui/skeleton';
import styles from '@/components/admin/reports.module.css';

export default function AdminReportsLoading() {
  return (
    <main id="main" className={styles.page} aria-busy="true">
      <div className={styles.header}>
        <h1 className="type-page-title">Reports</h1>
        <p className={`${styles.subtitle} type-body-sm`} role="status">
          Loading reports...
        </p>
      </div>
      <div className={styles.list}>
        <Skeleton variant="card" height={180} />
        <Skeleton variant="card" height={180} />
        <Skeleton variant="card" height={180} />
      </div>
    </main>
  );
}
