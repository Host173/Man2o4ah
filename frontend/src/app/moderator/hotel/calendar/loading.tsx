import { Skeleton } from '@/components/ui/skeleton';
import styles from '../dashboard.module.css';

export default function Loading() {
  return (
    <main id="main" className={styles.standalone} aria-busy="true">
      <h1 className="type-page-title">Room calendar</h1>
      <p role="status">Loading room calendar...</p>
      <div className={styles.section}>
        <Skeleton variant="text" width="40%" />
        <Skeleton variant="block" height={360} />
      </div>
    </main>
  );
}
