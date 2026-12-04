import { Hotel } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import styles from './dashboard.module.css';

export default function HotelNotFound() {
  return (
    <main id="main" className={styles.standalone}>
      <h1 className="type-page-title">Hotel unavailable</h1>
      <EmptyState
        icon={Hotel}
        title="We couldn't find your assigned hotel"
        description="Contact your administrator to check your hotel assignment."
        action={
          <Button href="/" variant="primary">
            Back to home
          </Button>
        }
      />
    </main>
  );
}
