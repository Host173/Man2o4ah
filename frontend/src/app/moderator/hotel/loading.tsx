import { Skeleton } from '@/components/ui/skeleton';
import styles from './dashboard.module.css';

export default function Loading() {
  return (
    <main id="main" className={styles.standalone} aria-busy="true">
      <h1 className="type-page-title">Hotel dashboard</h1>
      <p role="status">Loading hotel dashboard...</p>
      <div className={styles.stats}>
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton key={index} variant="block" height={120} />
        ))}
      </div>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={styles.section}>
          <Skeleton variant="text" width="60%" />
          <Skeleton variant="text" lines={5} />
        </div>
      ))}
    </main>
  );
}
