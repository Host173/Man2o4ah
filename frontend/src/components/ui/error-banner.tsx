import { CircleAlert } from 'lucide-react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Button } from './button';
import { Icon } from './icon';
import styles from './error-banner.module.css';

export type ErrorBannerProps = Omit<
  ComponentPropsWithRef<'div'>,
  'children'
> & {
  message: ReactNode;
  /** Shows an inline retry button. Pass it from a Client Component. */
  onRetry?: () => void;
  retryLabel?: string;
};

/** Inline error with retry (DESIGN.md section 15.1). Announced with `role="alert"`. */
export function ErrorBanner({
  message,
  onRetry,
  retryLabel = 'Try again',
  className,
  ...rest
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className={[styles.banner, className].filter(Boolean).join(' ')}
      {...rest}
    >
      <span className={styles.icon}>
        <Icon icon={CircleAlert} size={20} />
      </span>
      <p className={`${styles.message} type-body-sm`}>{message}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className={styles.retry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
