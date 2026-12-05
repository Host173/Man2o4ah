import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Logo } from '@/components/ui/logo';
import { Skeleton } from '@/components/ui/skeleton';
import { LoginForm } from './login-form';
import styles from './login.module.css';

export const metadata: Metadata = {
  title: 'Log in | Voyara',
  description: 'Log in to book trips, plan itineraries and write posts.',
};

/** Shown until the client form reads `next` and `reason` from the URL. */
function LoginFormSkeleton() {
  return (
    <div aria-busy="true" className={styles.form}>
      <Skeleton variant="block" height={68} />
      <Skeleton variant="block" height={68} />
      <Skeleton variant="block" height={52} />
    </div>
  );
}

/**
 * P11 Log in (FE-11). A static shell: no cookies or searchParams are read on the server,
 * so the page is prerendered; the client form reads `?next` and `?reason` and sends a
 * logged-in user on (DESIGN.md section 16, "Auth & Account Settings").
 */
export default function LoginPage() {
  return (
    <main id="main" className={styles.page}>
      <Logo href="/" />
      <section aria-labelledby="login-title" className={styles.box}>
        <h1 id="login-title" className="type-box-title">
          Log in
        </h1>
        <Suspense fallback={<LoginFormSkeleton />}>
          <LoginForm />
        </Suspense>
      </section>
    </main>
  );
}
