import { Skeleton } from '@/components/ui/skeleton';
import styles from '../dashboard.module.css';

export default function HotelProfileLoading() {
  return (
    <main id="main" className={styles.standalone} aria-busy="true">
      <h1 className="type-page-title">Hotel profile</h1>
      <p role="status">Loading hotel profile...</p>
      <div className={styles.section}>
        <Skeleton variant="text" />
        <Skeleton variant="card" />
      </div>
    </main>
  );
}
