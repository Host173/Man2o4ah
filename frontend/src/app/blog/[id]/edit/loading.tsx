import { Skeleton } from '@/components/ui/skeleton';
import styles from '@/components/blog/post-editor.module.css';

export default function Loading() {
  return (
    <main id="main" className={styles.page} aria-busy="true">
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h1 className="type-page-title">Edit post</h1>
          <p role="status" className={`${styles.srStatus} type-body-sm`}>
            Loading post...
          </p>
        </div>
      </div>
      <div className={styles.form}>
        <Skeleton variant="text" width="45%" />
        <Skeleton variant="block" height={200} />
        <Skeleton variant="text" width="60%" />
      </div>
    </main>
  );
}
